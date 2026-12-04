import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { ApiErrorHandler, createSuccessResponse } from '@/lib/errorHandler';
import { getLocationRegex, getSkillRegex } from '@/lib/fundiSearchMatching';

function getComparableRate(rate: unknown): number | null {
  if (typeof rate === 'number') return Number.isFinite(rate) ? rate : null;
  if (typeof rate !== 'string') return null;
  const normalized = rate.replace(/,/g, '');
  const amount = normalized.match(/\d+(?:\.\d+)?/);
  return amount ? Number(amount[0]) : null;
}

type FundiDocument = {
  _id: { toString(): string };
  name?: string;
  skill?: string;
  skills?: string[];
  location?: string;
  neighborhood?: string;
  city?: string;
  rating?: number;
  jobsCompleted?: number;
  hourlyRate?: string | number;
  photoURL?: string;
  isVerified?: boolean;
};

export async function GET(request: NextRequest) {
  return ApiErrorHandler.withErrorHandler(async () => {
    const { searchParams } = new URL(request.url);
    const skill = searchParams.get('skill')?.trim() || '';
    const location = searchParams.get('location')?.trim() || '';
    const minRatingParam = searchParams.get('minRating');
    const maxPriceParam = searchParams.get('maxPrice');
    const minRating = minRatingParam ? Number(minRatingParam) : 0;
    const maxPrice = maxPriceParam ? Number(maxPriceParam) : 0;

    if (skill.length > 100 || location.length > 100) {
      return NextResponse.json({ error: 'Search terms must be 100 characters or fewer' }, { status: 400 });
    }
    if (!Number.isFinite(minRating) || minRating < 0 || minRating > 5) {
      return NextResponse.json({ error: 'Minimum rating must be between 0 and 5' }, { status: 400 });
    }
    if (!Number.isFinite(maxPrice) || (maxPriceParam !== null && maxPrice <= 0)) {
      return NextResponse.json({ error: 'Maximum price must be a positive number' }, { status: 400 });
    }

    try {
      const usersCollection = await getCollection('users');
      const query: Record<string, unknown> = { role: 'fundi' };
      const andClauses: Record<string, unknown>[] = [];

      if (minRating > 0) {
        query.rating = { $gte: minRating };
      }

      if (skill) {
        const skillRegex = getSkillRegex(skill);
        andClauses.push({
          $or: [{ skill: skillRegex }, { skills: skillRegex }],
        });
      }

      if (location) {
        const locationRegex = getLocationRegex(location);
        andClauses.push({
          $or: [
            { location: locationRegex },
            { city: locationRegex },
            { neighborhood: locationRegex },
          ],
        });
      }

      if (andClauses.length) {
        query.$and = andClauses;
      }

      const fundis: FundiDocument[] = [];
      for await (const fundi of usersCollection.find<FundiDocument>(query)) {
        const rate = getComparableRate(fundi.hourlyRate);
        if (maxPrice > 0 && (rate === null || rate > maxPrice)) continue;
        fundis.push(fundi);
        if (fundis.length === 20) break;
      }

      const formattedFundis = fundis.map((fundi) => ({
        id: fundi._id.toString(),
        name: fundi.name,
        skill: fundi.skill,
        skills: fundi.skills || [],
        location: fundi.location,
        neighborhood: fundi.neighborhood,
        rating: fundi.rating || 0,
        jobsCompleted: fundi.jobsCompleted || 0,
        hourlyRate: fundi.hourlyRate,
        photoURL: fundi.photoURL,
        isVerified: fundi.isVerified || false,
      }));

      return createSuccessResponse('Fundis retrieved successfully', formattedFundis);
    } catch (error) {
      console.error('MongoDB search failed.', error);
      return NextResponse.json(
        { error: 'Search is temporarily unavailable. Please try again shortly.' },
        { status: 503 },
      );
    }
  }, 'GET /api/location/search');
}