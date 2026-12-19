import { and, eq, lte } from 'drizzle-orm';
import { getDb } from '@/db';
import { assignments, participants, rooms } from '@/db/schema';
import { generateToken, sha256 } from './crypto';
import { sendRevealEmail } from './email';
import { createSecretSantaPairs } from './matching';

export type DrawResult =
  | { status: 'not_found' }
  | { status: 'already_drawn' }
  | { status: 'in_progress' }
  | { status: 'already_claimed' }
  | { status: 'not_due' }
  | { status: 'insufficient_participants'; verifiedCount: number }
  | {
      status: 'drawn';
      matchedCount: number;
      emailsSent: number;
      emailsFailed: number;
    };

export async function executeRoomDraw(
  roomId: string,
  baseUrl: string,
  options?: { force?: boolean }
): Promise<DrawResult> {
  const db = await getDb();
  const force = Boolean(options?.force);

  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
  if (!room) return { status: 'not_found' };
  if (room.status === 'DRAWN') return { status: 'already_drawn' };
  if (room.status === 'DRAWING') return { status: 'in_progress' };

  if (!force && room.drawAt.getTime() > Date.now()) {
    return { status: 'not_due' };
  }

  const verifiedList = await db
    .select()
    .from(participants)
    .where(and(eq(participants.roomId, room.id), eq(participants.isVerified, true)));

  if (verifiedList.length < 2) {
    return {
      status: 'insufficient_participants',
      verifiedCount: verifiedList.length,
    };
  }

  // Atomically claim the room so concurrent midnight triggers cannot double-draw.
  const [claimed] = await db
    .update(rooms)
    .set({ status: 'DRAWING' })
    .where(and(eq(rooms.id, room.id), eq(rooms.status, 'OPEN')))
    .returning();

  if (!claimed) {
    return { status: 'already_claimed' };
  }

  const emailQueue: Array<{
    giverId: string;
    to: string;
    giverName: string;
    revealUrl: string;
  }> = [];

  try {
    // Re-read verified list after acquiring lock in case someone verified right before lock.
    const lockedVerified = await db
      .select()
      .from(participants)
      .where(and(eq(participants.roomId, room.id), eq(participants.isVerified, true)));

    if (lockedVerified.length < 2) {
      await db
        .update(rooms)
        .set({ status: 'OPEN' })
        .where(eq(rooms.id, room.id));
      return {
        status: 'insufficient_participants',
        verifiedCount: lockedVerified.length,
      };
    }

    const byId = new Map(lockedVerified.map((p) => [p.id, p]));
    const pairs = createSecretSantaPairs(lockedVerified);

    const assignmentValues = pairs.map((pair) => {
      const revealToken = generateToken(32);
      const giver = byId.get(pair.giverId)!;
      emailQueue.push({
        giverId: giver.id,
        to: giver.email,
        giverName: giver.name,
        revealUrl: `${baseUrl}/reveal/${revealToken}`,
      });
      return {
        roomId: room.id,
        giverId: pair.giverId,
        receiverId: pair.receiverId,
        revealTokenHash: sha256(revealToken),
      };
    });

    await db.transaction(async (tx) => {
      await tx.insert(assignments).values(assignmentValues);
      await tx
        .update(rooms)
        .set({ status: 'DRAWN', drawnAt: new Date() })
        .where(eq(rooms.id, room.id));
    });
  } catch (err) {
    // Only reset if the DB transaction failed before commit.
    await db
      .update(rooms)
      .set({ status: 'OPEN' })
      .where(and(eq(rooms.id, room.id), eq(rooms.status, 'DRAWING')));
    throw err;
  }

  // Send emails after commit so transient email issues never roll back assignments.
  const results = await Promise.allSettled(
    emailQueue.map(async (item) => {
      await sendRevealEmail({
        to: item.to,
        giverName: item.giverName,
        roomTitle: claimed.title,
        budget: claimed.budget,
        eventDate: claimed.eventDate,
        revealUrl: item.revealUrl,
      });
      await db
        .update(participants)
        .set({ emailSentAt: new Date() })
        .where(eq(participants.id, item.giverId));
    })
  );

  let emailsSent = 0;
  let emailsFailed = 0;
  for (const r of results) {
    if (r.status === 'fulfilled') {
      emailsSent++;
    } else {
      emailsFailed++;
      console.error('[draw-service] Failed to send reveal email:', r.reason);
    }
  }

  return {
    status: 'drawn',
    matchedCount: emailQueue.length,
    emailsSent,
    emailsFailed,
  };
}

export async function runDueDraws(baseUrl: string): Promise<{
  checked: number;
  results: Array<{ roomId: string; slug: string; result: DrawResult }>;
}> {
  const db = await getDb();
  const dueRooms = await db
    .select({ id: rooms.id, slug: rooms.slug })
    .from(rooms)
    .where(and(eq(rooms.status, 'OPEN'), lte(rooms.drawAt, new Date())));

  const results: Array<{ roomId: string; slug: string; result: DrawResult }> = [];
  for (const due of dueRooms) {
    const result = await executeRoomDraw(due.id, baseUrl);
    results.push({ roomId: due.id, slug: due.slug, result });
  }

  return {
    checked: dueRooms.length,
    results,
  };
}

export async function rotateAndResendRevealLink(
  roomId: string,
  participantId: string,
  baseUrl: string
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const db = await getDb();

  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
  if (!room) return { ok: false, error: 'Room not found.' };
  if (room.status !== 'DRAWN') {
    return { ok: false, error: 'Room has not been drawn yet.' };
  }

  const [giver] = await db
    .select()
    .from(participants)
    .where(and(eq(participants.id, participantId), eq(participants.roomId, room.id)));
  if (!giver) return { ok: false, error: 'Participant not found.' };

  const [existingAssignment] = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.roomId, room.id), eq(assignments.giverId, giver.id)));
  if (!existingAssignment) {
    return { ok: false, error: 'No assignment found for this participant.' };
  }

  const newToken = generateToken(32);
  const newTokenHash = sha256(newToken);
  const revealUrl = `${baseUrl}/reveal/${newToken}`;

  await db
    .update(assignments)
    .set({ revealTokenHash: newTokenHash })
    .where(eq(assignments.id, existingAssignment.id));

  await sendRevealEmail({
    to: giver.email,
    giverName: giver.name,
    roomTitle: room.title,
    budget: room.budget,
    eventDate: room.eventDate,
    revealUrl,
  });

  await db
    .update(participants)
    .set({ emailSentAt: new Date() })
    .where(eq(participants.id, giver.id));

  return { ok: true, email: giver.email };
}
