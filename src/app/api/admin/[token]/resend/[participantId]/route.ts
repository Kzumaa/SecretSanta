import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { rooms } from '@/db/schema';
import { sha256 } from '@/lib/crypto';
import { rotateAndResendRevealLink } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string; participantId: string }> }
) {
  try {
    const { token, participantId } = await context.params;
    const db = await getDb();

    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.adminTokenHash, sha256(token.trim())));

    if (!room) {
      return NextResponse.json(
        { error: 'Invalid organizer link.' },
        { status: 404 }
      );
    }

    const res = await rotateAndResendRevealLink(
      room.id,
      participantId,
      getBaseUrl(req)
    );

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      message: `Fresh reveal link sent to ${res.email}.`,
    });
  } catch (err) {
    console.error('[POST /api/admin/[token]/resend/[participantId]]', err);
    return NextResponse.json(
      { error: 'Failed to resend reveal link.' },
      { status: 500 }
    );
  }
}
