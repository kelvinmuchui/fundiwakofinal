import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { getCollection } from '@/lib/db';

const REVENUE_STATUSES = new Set(['completed', 'released', 'held']);

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as { role?: string } | undefined)?.role;
    if (!session || userRole !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [jobsCol, bookingsCol, transactionsCol, activitiesCol] = await Promise.all([
      getCollection('marketplace_jobs'),
      getCollection('bookings'),
      getCollection('transactions'),
      getCollection('activities'),
    ]);

    const [jobs, bookings, transactions, activities] = await Promise.all([
      jobsCol
        .find({}, { projection: { title: 1, serviceCategory: 1, location: 1, status: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray(),
      bookingsCol
        .find({}, { projection: { serviceType: 1, location: 1, status: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray(),
      transactionsCol
        .find({}, { projection: { transactionType: 1, amount: 1, status: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray(),
      activitiesCol
        .find({}, { projection: { type: 1, title: 1, description: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .limit(20)
        .toArray(),
    ]);

    const totalJobs = jobs.length;
    const totalBookings = bookings.length;
    const successfulBookings = bookings.filter(
      (b) => b.status === 'completed' || b.status === 'accepted'
    ).length;

    const totalRevenue = transactions.reduce((sum, tx) => {
      if (REVENUE_STATUSES.has(String(tx.status)) && typeof tx.amount === 'number') {
        return sum + tx.amount;
      }
      return sum;
    }, 0);

    return NextResponse.json(
      {
        summary: {
          totalJobs,
          totalBookings,
          successfulBookings,
          totalRevenue,
        },
        jobs: jobs.map((j) => ({
          _id: j._id.toString(),
          title: j.title,
          serviceCategory: j.serviceCategory,
          location: j.location,
          status: j.status,
          createdAt: j.createdAt,
        })),
        bookings: bookings.map((b) => ({
          _id: b._id.toString(),
          serviceType: b.serviceType,
          location: b.location,
          status: b.status,
          createdAt: b.createdAt,
        })),
        transactions: transactions.map((t) => ({
          _id: t._id.toString(),
          transactionType: t.transactionType,
          amount: t.amount,
          status: t.status,
          createdAt: t.createdAt,
        })),
        activities: activities.map((a) => ({
          _id: a._id.toString(),
          type: a.type,
          title: a.title,
          description: a.description,
          createdAt: a.createdAt,
        })),
      },
      {
        headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=120' },
      }
    );
  } catch (error) {
    console.error('Error fetching admin overview data:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
