import { and, asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { participants, rooms } from '@/db/schema';
import { executeRoomDraw } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const db = await getDb();

    let [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug.trim().toLowerCase()));

    if (!room) {
      return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
    }

    // Lazy due-draw trigger so visiting the page right after midnight draws automatically.
    if (room.status === 'OPEN' && room.drawAt.getTime() <= Date.now()) {
      await executeRoomDraw(room.id, getBaseUrl(req));
      const [refreshed] = await db
        .select()
        .from(rooms)
        .where(eq(rooms.id, room.id));
      if (refreshed) room = refreshed;
    }

    const verifiedParticipants = await db
      .select({
        id: participants.id,
        name: participants.name,
        createdAt: participants.createdAt,
      })
      .from(participants)
      .where(
        and(eq(participants.roomId, room.id), eq(participants.isVerified, true))
      )
      .orderBy(asc(participants.createdAt));

    return NextResponse.json({
      room: {
        slug: room.slug,
        title: room.title,
        budget: room.budget,
        eventDate: room.eventDate,
        drawAt: room.drawAt.toISOString(),
        timezone: room.timezone,
        status: room.status,
        drawnAt: room.drawnAt ? room.drawnAt.toISOString() : null,
      },
      participants: verifiedParticipants.map((p) => ({
        id: p.id,
        name: p.name,
      })),
      verifiedCount: verifiedParticipants.length,
    });
  } catch (err) {
    console.error('[GET /api/rooms/[slug]]', err);
    return NextResponse.json(
      { error: 'Failed to load room.' },
      { status: 500 }
    );
  }
}
