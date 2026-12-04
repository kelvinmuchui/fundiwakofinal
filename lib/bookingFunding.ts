import { randomUUID } from 'node:crypto';
import { ObjectId, type Collection, type Document } from 'mongodb';

export function getRemainingBookingAmount(
  quoteAmount: number,
  heldAmounts: number[],
): number {
  return Math.max(0, quoteAmount - heldAmounts.reduce((total, amount) => total + amount, 0));
}

export async function acquireBookingFundingLock(
  bookings: Collection<Document>,
  bookingId: ObjectId,
): Promise<string | null> {
  const lockId = randomUUID();
  const now = new Date();
  const result = await bookings.updateOne(
    {
      _id: bookingId,
      status: 'accepted',
      paymentStatus: { $ne: 'escrowed' },
      $or: [
        { fundingLockExpiresAt: { $exists: false } },
        { fundingLockExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        fundingLockId: lockId,
        fundingLockExpiresAt: new Date(now.getTime() + 2 * 60 * 1000),
      },
    },
  );
  return result.modifiedCount === 1 ? lockId : null;
}

export async function releaseBookingFundingLock(
  bookings: Collection<Document>,
  bookingId: ObjectId,
  lockId: string,
): Promise<void> {
  await bookings.updateOne(
    { _id: bookingId, fundingLockId: lockId },
    { $unset: { fundingLockId: '', fundingLockExpiresAt: '' } },
  );
}
