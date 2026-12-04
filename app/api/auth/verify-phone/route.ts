import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { getCollection } from '@/lib/db';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import crypto from 'node:crypto';

type PhoneOtp = {
  phone: string;
  otpHash: string;
  expiresAt: Date;
  resendAvailableAt: Date;
  attempts: number;
  createdAt: Date;
};

async function sendSms(phone: string, message: string) {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  if (process.env.AFRICAS_TALKING_USERNAME && process.env.AFRICAS_TALKING_API_KEY) {
    const response = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: {
        apiKey: process.env.AFRICAS_TALKING_API_KEY,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        username: process.env.AFRICAS_TALKING_USERNAME,
        to: phone,
        message,
      }),
    });
    if (!response.ok) {
      throw new Error('SMS provider rejected the OTP delivery');
    }
    return;
  }

  if (process.env.SMS_WEBHOOK_URL) {
    const response = await fetch(process.env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, message }),
    });
    if (!response.ok) {
      throw new Error('SMS provider rejected the OTP delivery');
    }
    return;
  }

  throw new Error('A production SMS provider is not configured');
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action, phone, otp } = body;

    if (action === 'send') {
      if (!phone) return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
      const now = new Date();
      const otpCollection = await getCollection<PhoneOtp>('phone_otps');
      const existing = await otpCollection.findOne({ phone });
      if (existing?.resendAvailableAt && existing.resendAvailableAt > now) {
        return NextResponse.json(
          { error: 'Please wait before requesting another OTP' },
          { status: 429 },
        );
      }

      const generatedOtp = crypto.randomInt(100000, 1000000).toString();
      const otpHash = crypto.createHash('sha256').update(generatedOtp).digest('hex');
      await otpCollection.updateOne(
        { phone },
        {
          $set: {
            otpHash,
            expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
            resendAvailableAt: new Date(now.getTime() + 60 * 1000),
            attempts: 0,
            createdAt: now,
          },
        },
        { upsert: true },
      );

      await sendSms(phone, `Your FundiWako verification code is ${generatedOtp}. It expires in 5 minutes.`);
      return NextResponse.json({ message: 'OTP sent successfully' });
    }

    if (action === 'verify') {
      if (!phone || !otp) return NextResponse.json({ error: 'Phone and OTP are required' }, { status: 400 });

      const otpCollection = await getCollection<PhoneOtp>('phone_otps');
      const stored = await otpCollection.findOne({ phone });
      if (!stored || stored.expiresAt < new Date()) {
        return NextResponse.json({ error: 'OTP expired or not found' }, { status: 400 });
      }
      if (stored.attempts >= 5) {
        await otpCollection.deleteOne({ phone });
        return NextResponse.json({ error: 'Too many invalid attempts' }, { status: 429 });
      }

      const otpHash = crypto.createHash('sha256').update(String(otp)).digest('hex');
      if (!crypto.timingSafeEqual(Buffer.from(stored.otpHash, 'hex'), Buffer.from(otpHash, 'hex'))) {
        await otpCollection.updateOne({ phone }, { $inc: { attempts: 1 } });
        return NextResponse.json({ error: 'Invalid OTP' }, { status: 400 });
      }
      await otpCollection.deleteOne({ phone });

      // Update user in DB
      const usersCollection = await getCollection('users');
      await usersCollection.updateOne(
        { email: session.user.email },
        { 
          $set: { 
            phoneVerified: true, 
            phoneVerifiedAt: new Date(),
            phone: phone // Ensure phone is updated if it was different
          } 
        }
      );

      return NextResponse.json({ message: 'Phone verified successfully' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('OTP Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
