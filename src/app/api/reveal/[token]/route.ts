import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { assignments, participants, rooms } from '@/db/schema';
import { sha256 } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const db = await getDb();

    const [assignment] = await db
      .select()
      .from(assignments)
      .where(eq(assignments.revealTokenHash, sha256(token.trim())));

    if (!assignment) {
      return NextResponse.json(
        { error: 'This reveal link is invalid or has been replaced by a newer email.' },
        { status: 404 }
      );
    }

    const [[room], [giver], [receiver]] = await Promise.all([
      db.select().from(rooms).where(eq(rooms.id, assignment.roomId)),
      db
        .select({
          name: participants.name,
          openedAt: participants.openedAt,
        })
        .from(participants)
        .where(eq(participants.id, assignment.giverId)),
      db
        .select({
          name: participants.name,
          wishlist: participants.wishlist,
        })
        .from(participants)
        .where(eq(participants.id, assignment.receiverId)),
    ]);

    if (!room || !giver || !receiver) {
      return NextResponse.json({ error: 'Reveal data unavailable.' }, { status: 404 });
    }

    return NextResponse.json({
      room: {
        title: room.title,
        budget: room.budget,
        eventDate: room.eventDate,
        slug: room.slug,
      },
      giverName: giver.name,
      receiver: {
        name: receiver.name,
        wishlist: receiver.wishlist,
      },
      openedAt: giver.openedAt ? giver.openedAt.toISOString() : null,
    });
  } catch (err) {
    console.error('[GET /api/reveal/[token]]', err);
    return NextResponse.json(
      { error: 'Failed to load Secret Santa match.' },
      { status: 500 }
    );
  }
}
