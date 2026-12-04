import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { ObjectId } from 'mongodb';
import { logActivity } from '@/lib/activityLogger';
import { acquireBookingFundingLock, getRemainingBookingAmount, releaseBookingFundingLock } from '@/lib/bookingFunding';
import clientPromise from '@/lib/mongodb';

/**
 * POST /api/wallet/pay
 * Deducts amount from user's wallet balance and moves funds into escrow for a booking.
 * No M-Pesa STK Push required — instant payment from pre-funded wallet.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string } | undefined;

    if (!user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { bookingId, amount } = body;

    if (!bookingId) {
      return NextResponse.json({ error: 'Booking ID is required' }, { status: 400 });
    }

    // 1. Fetch the booking
    const bookingsCollection = await getCollection('bookings');
    let booking;
    try {
      booking = await bookingsCollection.findOne({ _id: new ObjectId(bookingId) });
    } catch {
      return NextResponse.json({ error: 'Invalid Booking ID' }, { status: 400 });
    }

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (booking.clientId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (booking.status !== 'accepted') {
      return NextResponse.json({ error: 'Escrow can only be funded after the fundi accepts the booking' }, { status: 409 });
    }

    if (!booking.quoteAmount || booking.quoteAmount <= 0) {
      return NextResponse.json({ error: 'This booking does not have a confirmed quote yet' }, { status: 400 });
    }

    if (booking.paymentStatus === 'escrowed' || booking.paymentStatus === 'released') {
      return NextResponse.json({ error: 'This booking has already been paid' }, { status: 400 });
    }

    const lockId = await acquireBookingFundingLock(bookingsCollection, new ObjectId(bookingId));
    if (!lockId) {
      return NextResponse.json({ error: 'A payment is already being processed. Please try again shortly.' }, { status: 409 });
    }

    try {
    const transactionsCollection = await getCollection('transactions');
    const pendingPayment = await transactionsCollection.findOne({
      bookingId: new ObjectId(bookingId),
      status: 'pending',
    });
    if (pendingPayment) {
      return NextResponse.json({ error: 'A M-Pesa payment request is already in progress for this booking' }, { status: 409 });
    }

    const heldTransactions = await transactionsCollection.find({
      bookingId: new ObjectId(bookingId),
      transactionType: 'booking_escrow',
      status: 'held',
    }).project<{ amount: number }>({ amount: 1 }).toArray();
    const amountRemaining = getRemainingBookingAmount(
      booking.quoteAmount,
      heldTransactions.map((transaction) => transaction.amount),
    );
    if (amountRemaining <= 0) {
      return NextResponse.json({ error: 'This booking is already fully funded' }, { status: 409 });
    }

    // 2. Check wallet balance
    const walletsCollection = await getCollection('wallets');
    const wallet = await walletsCollection.findOne({ userId: user.id });

    if (!wallet) {
      return NextResponse.json({ error: 'Wallet not found. Please top up your wallet first.' }, { status: 400 });
    }

    const amountToUse = Number(amount);
    if (!Number.isInteger(amountToUse) || amountToUse <= 0 || amountToUse > amountRemaining) {
      return NextResponse.json({ error: 'Wallet payment amount is invalid' }, { status: 400 });
    }
    if (wallet.balance < amountToUse) {
      return NextResponse.json({
        error: `Insufficient wallet balance. You need KES ${amountToUse.toLocaleString()} but your balance is KES ${wallet.balance.toLocaleString()}.`,
        required: amountToUse,
        balance: wallet.balance,
      }, { status: 400 });
    }

    // 3. Deduct from wallet balance
    const totalHeld = amountToUse + heldTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);
    const amountStillDue = getRemainingBookingAmount(booking.quoteAmount, [totalHeld]);

    const mongoSession = (await clientPromise).startSession();
    let paymentCommitted = false;
    try {
      paymentCommitted = await mongoSession.withTransaction(async () => {
        const debitResult = await walletsCollection.updateOne(
          { userId: user.id, balance: { $gte: amountToUse } },
          {
            $inc: { balance: -amountToUse, totalWithdrawn: amountToUse },
            $set: { updatedAt: new Date() },
          },
          { session: mongoSession },
        );
        if (debitResult.modifiedCount !== 1) return false;

        await transactionsCollection.insertOne({
          transactionType: 'booking_escrow',
          bookingId: new ObjectId(bookingId),
          clientId: user.id,
          fundiId: booking.fundiId,
          amount: amountToUse,
          status: 'held',
          mpesaPhoneNumber: 'wallet',
          walletReference: `WALLET-${new ObjectId().toString()}`,
          paymentDate: new Date(),
          disbursementStatus: 'none',
          createdAt: new Date(),
          updatedAt: new Date(),
        }, { session: mongoSession });

        if (amountStillDue === 0) {
          const bookingUpdate = await bookingsCollection.updateOne(
            {
              _id: new ObjectId(bookingId),
              status: 'accepted',
              paymentStatus: { $ne: 'escrowed' },
              fundingLockId: lockId,
            },
            { $set: { paymentStatus: 'escrowed', updatedAt: new Date() } },
            { session: mongoSession },
          );
          if (bookingUpdate.modifiedCount !== 1) {
            throw new Error('Booking changed before wallet payment could be confirmed');
          }
        }
        return true;
      }) ?? false;
    }
    finally {
      await mongoSession.endSession();
    }

    if (!paymentCommitted) {
      return NextResponse.json({ error: 'Wallet balance changed. Please refresh and try again.' }, { status: 409 });
    }

    // 6. Log activities
    try {
      await logActivity(
        user.id,
        'payment_success',
        amountStillDue === 0 ? 'Escrow Funded from Wallet' : 'Partial Escrow Funded from Wallet',
        amountStillDue === 0
          ? `Paid KES ${amountToUse} from wallet to escrow for booking`
          : `Applied KES ${amountToUse} from wallet. KES ${amountStillDue} remains due.`,
        {
          relatedUserId: booking.fundiId,
          metadata: { bookingId, amount: amountToUse },
        }
      );
      if (amountStillDue === 0) {
        await logActivity(
          booking.fundiId,
          'job_activated',
          'Job Funded — Escrow Ready',
          `Client funded KES ${amountToUse} from their wallet. You can start the work.`,
          {
            relatedUserId: user.id,
            metadata: { bookingId, amount: amountToUse },
          }
        );
      }
    } catch (logError) {
      console.error('Failed to log wallet payment activities:', logError);
    }

    return NextResponse.json({
      success: true,
      message: amountStillDue === 0
        ? `KES ${amountToUse.toLocaleString()} deducted from wallet and held in escrow.`
        : `KES ${amountToUse.toLocaleString()} applied from your wallet. KES ${amountStillDue.toLocaleString()} remains to fund.`,
      newBalance: wallet.balance - amountToUse,
      amountApplied: amountToUse,
      remainingAmount: amountStillDue,
    });
    } finally {
      await releaseBookingFundingLock(bookingsCollection, new ObjectId(bookingId), lockId);
    }
  } catch (error) {
    console.error('Wallet Pay Error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}
