import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { participants, rooms } from '@/db/schema';
import { generateOtpCode, normalizeEmail, sha256 } from '@/lib/crypto';
import { sendOtpEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const joinSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(60),
  email: z.email('Please enter a valid email address.').max(160),
  wishlist: z.string().trim().max(1000).optional().default(''),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = joinSchema.safeParse(body);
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
        { error: 'This room has already drawn names and is closed to new signups.' },
        { status: 409 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const [existing] = await db
      .select()
      .from(participants)
      .where(and(eq(participants.roomId, room.id), eq(participants.email, email)));

    if (existing?.isVerified) {
      return NextResponse.json(
        { error: 'This email is already verified in this room.' },
        { status: 409 }
      );
    }

    const now = new Date();
    if (
      existing?.otpLastSentAt &&
      now.getTime() - existing.otpLastSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      const waitSeconds = Math.ceil(
        (RESEND_COOLDOWN_MS - (now.getTime() - existing.otpLastSentAt.getTime())) / 1000
      );
      return NextResponse.json(
        { error: `Please wait ${waitSeconds}s before requesting another code.` },
        { status: 429 }
      );
    }

    const code = generateOtpCode();
    const otpCodeHash = sha256(code);
    const otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);

    if (existing) {
      await db
        .update(participants)
        .set({
          name: parsed.data.name,
          wishlist: parsed.data.wishlist,
          otpCodeHash,
          otpExpiresAt,
          otpAttempts: 0,
          otpLastSentAt: now,
        })
        .where(eq(participants.id, existing.id));
    } else {
      await db.insert(participants).values({
        roomId: room.id,
        name: parsed.data.name,
        email,
        wishlist: parsed.data.wishlist,
        isVerified: false,
        otpCodeHash,
        otpExpiresAt,
        otpAttempts: 0,
        otpLastSentAt: now,
      });
    }

    await sendOtpEmail({
      to: email,
      name: parsed.data.name,
      roomTitle: room.title,
      code,
    });

    return NextResponse.json({
      ok: true,
      email,
      message: 'Verification code sent! Check your inbox (and spam folder).',
    });
  } catch (err) {
    console.error('[POST /api/rooms/[slug]/join]', err);
    return NextResponse.json(
      { error: 'Could not send verification code. Please check email settings.' },
      { status: 500 }
    );
  }
}
