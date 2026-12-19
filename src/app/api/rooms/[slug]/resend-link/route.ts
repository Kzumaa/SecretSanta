import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { participants, rooms } from '@/db/schema';
import { normalizeEmail } from '@/lib/crypto';
import { rotateAndResendRevealLink } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

const RESEND_COOLDOWN_MS = 60 * 1000;

const resendSchema = z.object({
  email: z.email('Please enter a valid email address.'),
});

const GENERIC_SUCCESS_MESSAGE =
  'If that email is verified in this room, we just sent a fresh reveal link. Please check your inbox and spam folder.';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid email.' },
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
    if (room.status !== 'DRAWN') {
      return NextResponse.json(
        { error: 'The draw has not happened yet.' },
        { status: 409 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const [participant] = await db
      .select()
      .from(participants)
      .where(
        and(
          eq(participants.roomId, room.id),
          eq(participants.email, email),
          eq(participants.isVerified, true)
        )
      );

    if (participant) {
      const canResend =
        !participant.emailSentAt ||
        Date.now() - participant.emailSentAt.getTime() >= RESEND_COOLDOWN_MS;
      if (canResend) {
        try {
          await rotateAndResendRevealLink(room.id, participant.id, getBaseUrl(req));
        } catch (err) {
          console.error('[resend-link] Failed to resend:', err);
        }
      }
    }

    return NextResponse.json({ ok: true, message: GENERIC_SUCCESS_MESSAGE });
  } catch (err) {
    console.error('[POST /api/rooms/[slug]/resend-link]', err);
    return NextResponse.json(
      { error: 'Could not process resend request.' },
      { status: 500 }
    );
  }
}
