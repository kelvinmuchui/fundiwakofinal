import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { ObjectId } from 'mongodb';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { getRemainingBookingAmount } from '@/lib/bookingFunding';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const checkoutRequestID = searchParams.get('checkoutRequestID');
    const bookingId = searchParams.get('bookingId');

    if (!checkoutRequestID && !bookingId) {
      return NextResponse.json({ error: 'Either checkoutRequestID or bookingId is required' }, { status: 400 });
    }

    const transactionsCollection = await getCollection('transactions');
    let transaction = null;

    if (checkoutRequestID) {
      transaction = await transactionsCollection.findOne({ checkoutRequestID });
    } else if (bookingId) {
      try {
        // Get the latest transaction for the booking
        const query = { bookingId: new ObjectId(bookingId) };
        transaction = await transactionsCollection
          .find(query)
          .sort({ createdAt: -1 })
          .limit(1)
          .next();
      } catch {
        return NextResponse.json({ error: 'Invalid bookingId format' }, { status: 400 });
      }
    }

    if (!transaction) {
      return NextResponse.json({ status: 'not_found' });
    }

    const user = session.user as { id?: string };
    if (transaction.clientId !== user.id && transaction.fundiId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let bookingPaymentStatus: string | undefined;
    let remainingAmount: number | undefined;
    if (transaction.bookingId) {
      const booking = await (await getCollection('bookings')).findOne(
        { _id: new ObjectId(transaction.bookingId) },
        { projection: { quoteAmount: 1, paymentStatus: 1 } },
      );
      bookingPaymentStatus = booking?.paymentStatus;
      if (typeof booking?.quoteAmount === 'number') {
        const heldPayments = await transactionsCollection.find({
          bookingId: new ObjectId(transaction.bookingId),
          transactionType: 'booking_escrow',
          status: 'held',
        }).project<{ amount: number }>({ amount: 1 }).toArray();
        remainingAmount = getRemainingBookingAmount(
          booking.quoteAmount,
          heldPayments.map((payment) => payment.amount),
        );
      }
    }

    return NextResponse.json({
      status: transaction.status,
      bookingPaymentStatus,
      remainingAmount,
      amount: transaction.amount,
      checkoutRequestID: transaction.checkoutRequestID,
      mpesaReceiptNumber: transaction.mpesaReceiptNumber,
      disbursementStatus: transaction.disbursementStatus,
      disbursementReceiptNumber: transaction.disbursementReceiptNumber,
      updatedAt: transaction.updatedAt,
    });

  } catch (error: unknown) {
    console.error('Status Polling Route Error:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}
