import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { participants, rooms } from '@/db/schema';
import { sha256 } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: Request,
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
    if (room.status !== 'OPEN') {
      return NextResponse.json(
        { error: 'Cannot remove participants after the draw is complete.' },
        { status: 409 }
      );
    }

    const deleted = await db
      .delete(participants)
      .where(
        and(eq(participants.id, participantId), eq(participants.roomId, room.id))
      )
      .returning({ id: participants.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: 'Participant not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/admin/[token]/participants/[participantId]]', err);
    return NextResponse.json(
      { error: 'Failed to remove participant.' },
      { status: 500 }
    );
  }
}
