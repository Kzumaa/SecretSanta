import { asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { participants, rooms } from '@/db/schema';
import { sha256 } from '@/lib/crypto';
import { executeRoomDraw } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

const updateRoomSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  budget: z.string().trim().max(60).optional(),
  eventDate: z.string().trim().max(60).optional(),
  drawAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Invalid draw date and time.',
    })
    .optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
});

async function getRoomByAdminToken(token: string) {
  const db = await getDb();
  const [room] = await db
    .select()
    .from(rooms)
    .where(eq(rooms.adminTokenHash, sha256(token.trim())));
  return { db, room };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    let { db, room } = await getRoomByAdminToken(token);
    if (!room) {
      return NextResponse.json(
        { error: 'Invalid organizer link.' },
        { status: 404 }
      );
    }

    if (room.status === 'OPEN' && room.drawAt.getTime() <= Date.now()) {
      await executeRoomDraw(room.id, getBaseUrl(req));
      const [refreshed] = await db
        .select()
        .from(rooms)
        .where(eq(rooms.id, room.id));
      if (refreshed) room = refreshed;
    }

    // Spoiler-free: never query or return the assignments table here.
    const list = await db
      .select({
        id: participants.id,
        name: participants.name,
        email: participants.email,
        wishlist: participants.wishlist,
        isVerified: participants.isVerified,
        emailSentAt: participants.emailSentAt,
        openedAt: participants.openedAt,
        createdAt: participants.createdAt,
      })
      .from(participants)
      .where(eq(participants.roomId, room.id))
      .orderBy(asc(participants.createdAt));

    const verifiedCount = list.filter((p) => p.isVerified).length;
    const unverifiedCount = list.length - verifiedCount;
    const emailsSentCount = list.filter((p) => p.isVerified && p.emailSentAt).length;
    const openedCount = list.filter((p) => p.isVerified && p.openedAt).length;

    const baseUrl = getBaseUrl(req);

    return NextResponse.json({
      room: {
        id: room.id,
        slug: room.slug,
        title: room.title,
        budget: room.budget,
        eventDate: room.eventDate,
        drawAt: room.drawAt.toISOString(),
        timezone: room.timezone,
        status: room.status,
        drawnAt: room.drawnAt ? room.drawnAt.toISOString() : null,
        joinUrl: `${baseUrl}/room/${room.slug}`,
      },
      participants: list.map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email,
        hasWishlist: p.wishlist.trim().length > 0,
        isVerified: p.isVerified,
        emailSentAt: p.emailSentAt ? p.emailSentAt.toISOString() : null,
        openedAt: p.openedAt ? p.openedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      })),
      stats: {
        totalCount: list.length,
        verifiedCount,
        unverifiedCount,
        emailsSentCount,
        openedCount,
      },
    });
  } catch (err) {
    console.error('[GET /api/admin/[token]]', err);
    return NextResponse.json(
      { error: 'Failed to load organizer dashboard.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const { db, room } = await getRoomByAdminToken(token);
    if (!room) {
      return NextResponse.json(
        { error: 'Invalid organizer link.' },
        { status: 404 }
      );
    }
    if (room.status !== 'OPEN') {
      return NextResponse.json(
        { error: 'Cannot edit room settings after the draw has run.' },
        { status: 409 }
      );
    }

    const body = await req.json();
    const parsed = updateRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input.' },
        { status: 400 }
      );
    }

    const updates: Partial<typeof rooms.$inferInsert> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.budget !== undefined) updates.budget = parsed.data.budget;
    if (parsed.data.eventDate !== undefined) updates.eventDate = parsed.data.eventDate;
    if (parsed.data.timezone !== undefined) updates.timezone = parsed.data.timezone;
    if (parsed.data.drawAt !== undefined) {
      const nextDraw = new Date(parsed.data.drawAt);
      if (nextDraw.getTime() <= Date.now() - 60_000) {
        return NextResponse.json(
          { error: 'New draw time must be in the future.' },
          { status: 400 }
        );
      }
      updates.drawAt = nextDraw;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ ok: true });
    }

    const [updated] = await db
      .update(rooms)
      .set(updates)
      .where(eq(rooms.id, room.id))
      .returning();

    return NextResponse.json({
      ok: true,
      room: {
        title: updated.title,
        budget: updated.budget,
        eventDate: updated.eventDate,
        drawAt: updated.drawAt.toISOString(),
        timezone: updated.timezone,
        status: updated.status,
      },
    });
  } catch (err) {
    console.error('[PATCH /api/admin/[token]]', err);
    return NextResponse.json(
      { error: 'Failed to update room settings.' },
      { status: 500 }
    );
  }
}
