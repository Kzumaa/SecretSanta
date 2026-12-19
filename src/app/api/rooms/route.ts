import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { rooms } from '@/db/schema';
import { generateSlug, generateToken, normalizeEmail, sha256 } from '@/lib/crypto';
import { getBaseUrl, sendOrganizerWelcomeEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const createRoomSchema = z.object({
  title: z.string().trim().min(2, 'Group name must be at least 2 characters.').max(80),
  budget: z.string().trim().max(60).optional().default(''),
  eventDate: z.string().trim().max(60).optional().default(''),
  drawAt: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Please choose a valid draw date and time.',
  }),
  timezone: z.string().trim().min(1).max(80).optional().default('UTC'),
  organizerEmail: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => val === '' || z.email().safeParse(val).success, {
      message: 'Please enter a valid organizer email or leave it blank.',
    }),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input.' },
        { status: 400 }
      );
    }

    const drawAtDate = new Date(parsed.data.drawAt);
    if (drawAtDate.getTime() <= Date.now() - 60_000) {
      return NextResponse.json(
        { error: 'Draw date and time must be in the future.' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const adminToken = generateToken(32);
    const adminTokenHash = sha256(adminToken);

    let createdRoom = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = generateSlug(8);
      try {
        const [row] = await db
          .insert(rooms)
          .values({
            slug,
            title: parsed.data.title,
            budget: parsed.data.budget,
            eventDate: parsed.data.eventDate,
            drawAt: drawAtDate,
            timezone: parsed.data.timezone,
            status: 'OPEN',
            adminTokenHash,
          })
          .returning();
        createdRoom = row;
        break;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes('unique') && !msg.includes('duplicate')) {
          throw err;
        }
      }
    }

    if (!createdRoom) {
      return NextResponse.json(
        { error: 'Could not generate a unique room code. Please try again.' },
        { status: 500 }
      );
    }

    const baseUrl = getBaseUrl(req);
    const joinUrl = `${baseUrl}/room/${createdRoom.slug}`;
    const adminUrl = `${baseUrl}/admin/${adminToken}`;

    if (parsed.data.organizerEmail) {
      const formattedDrawAt = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: safeTimeZone(parsed.data.timezone),
      }).format(drawAtDate);

      try {
        await sendOrganizerWelcomeEmail({
          to: normalizeEmail(parsed.data.organizerEmail),
          roomTitle: createdRoom.title,
          joinUrl,
          adminUrl,
          drawAtDisplay: `${formattedDrawAt} (${parsed.data.timezone})`,
        });
      } catch (emailErr) {
        console.error('[rooms] Organizer welcome email failed:', emailErr);
      }
    }

    return NextResponse.json(
      {
        slug: createdRoom.slug,
        joinUrl,
        adminToken,
        adminUrl,
        room: {
          id: createdRoom.id,
          slug: createdRoom.slug,
          title: createdRoom.title,
          budget: createdRoom.budget,
          eventDate: createdRoom.eventDate,
          drawAt: createdRoom.drawAt.toISOString(),
          timezone: createdRoom.timezone,
          status: createdRoom.status,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/rooms]', err);
    return NextResponse.json(
      { error: 'Failed to create room.' },
      { status: 500 }
    );
  }
}

function safeTimeZone(tz: string): string {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}
