import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { participants, rooms } from '@/db/schema';
import { normalizeEmail, safeEqualHash } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS = 5;

const verifySchema = z.object({
  email: z.email('Please enter a valid email address.'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input.' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug.trim().toLowerCase()));

    if (!room) {
      return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
    }
    if (room.status !== 'OPEN') {
      return NextResponse.json(
        { error: 'This room has already drawn names.' },
        { status: 409 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const [participant] = await db
      .select()
      .from(participants)
      .where(and(eq(participants.roomId, room.id), eq(participants.email, email)));

    if (!participant) {
      return NextResponse.json(
        { error: 'No pending signup found for that email.' },
        { status: 404 }
      );
    }

    if (participant.isVerified) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }

    if (!participant.otpCodeHash || !participant.otpExpiresAt) {
      return NextResponse.json(
        { error: 'Please request a new verification code.' },
        { status: 400 }
      );
    }

    if (participant.otpAttempts >= MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: 'Too many wrong attempts. Please request a new code.' },
        { status: 429 }
      );
    }

    if (participant.otpExpiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'This code has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    const isValid = safeEqualHash(parsed.data.code, participant.otpCodeHash);
    if (!isValid) {
      const nextAttempts = participant.otpAttempts + 1;
      await db
        .update(participants)
        .set({ otpAttempts: nextAttempts })
        .where(eq(participants.id, participant.id));
      const remaining = Math.max(0, MAX_ATTEMPTS - nextAttempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect code. ${remaining} attempt(s) left.`
              : 'Too many wrong attempts. Please request a new code.',
        },
        { status: 400 }
      );
    }

    await db
      .update(participants)
      .set({
        isVerified: true,
        otpCodeHash: null,
        otpExpiresAt: null,
        otpAttempts: 0,
      })
      .where(eq(participants.id, participant.id));

    return NextResponse.json({
      ok: true,
      name: participant.name,
      message: 'Email verified! You are officially in the draw.',
    });
  } catch (err) {
    console.error('[POST /api/rooms/[slug]/verify]', err);
    return NextResponse.json(
      { error: 'Failed to verify code.' },
      { status: 500 }
    );
  }
}
