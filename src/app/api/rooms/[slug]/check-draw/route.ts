import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { rooms } from '@/db/schema';
import { executeRoomDraw } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const db = await getDb();

    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug.trim().toLowerCase()));

    if (!room) {
      return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
    }

    const result = await executeRoomDraw(room.id, getBaseUrl(req));
    return NextResponse.json({ result });
  } catch (err) {
    console.error('[POST /api/rooms/[slug]/check-draw]', err);
    return NextResponse.json(
      { error: 'Failed to check draw status.' },
      { status: 500 }
    );
  }
}
