import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { rooms } from '@/db/schema';
import { sha256 } from '@/lib/crypto';
import { executeRoomDraw } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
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

    const result = await executeRoomDraw(room.id, getBaseUrl(req), {
      force: true,
    });

    if (result.status === 'insufficient_participants') {
      return NextResponse.json(
        {
          error: `At least 2 verified friends are needed to draw (currently ${result.verifiedCount}).`,
          result,
        },
        { status: 400 }
      );
    }

    if (result.status === 'already_drawn' || result.status === 'already_claimed') {
      return NextResponse.json(
        { error: 'This room has already been drawn.', result },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    console.error('[POST /api/admin/[token]/draw]', err);
    return NextResponse.json(
      { error: 'Failed to execute draw.' },
      { status: 500 }
    );
  }
}
