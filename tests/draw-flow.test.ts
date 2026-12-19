import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb, resetDbForTests } from '@/db';
import { assignments, participants, rooms } from '@/db/schema';
import { generateOtpCode, generateToken, sha256 } from '@/lib/crypto';
import { executeRoomDraw, rotateAndResendRevealLink } from '@/lib/draw-service';

describe('Secret Santa end-to-end draw flow', () => {
  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];

  beforeEach(async () => {
    sentEmails.length = 0;
    await resetDbForTests();
    vi.restoreAllMocks();
    vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      const raw = args.map((a) => String(a)).join(' ');
      if (raw.includes('[EMAIL -> CONSOLE]')) {
        const toMatch = raw.match(/To:\s*(.+)/);
        const subjectMatch = raw.match(/Subject:\s*(.+)/);
        const parts = raw.split('-'.repeat(60));
        sentEmails.push({
          to: toMatch?.[1]?.trim() ?? '',
          subject: subjectMatch?.[1]?.trim() ?? '',
          text: parts[1]?.trim() ?? '',
        });
      }
    });
  });

  async function seedRoomWithParticipants() {
    const db = await getDb();
    const adminToken = generateToken(32);
    const [room] = await db
      .insert(rooms)
      .values({
        slug: 'testroom',
        title: 'Test Crew 2026',
        budget: '$25',
        eventDate: 'Dec 24',
        drawAt: new Date(Date.now() - 1000), // due now
        timezone: 'UTC',
        status: 'OPEN',
        adminTokenHash: sha256(adminToken),
      })
      .returning();

    const code = generateOtpCode();
    const [alice, bob, carol, unverified] = await db
      .insert(participants)
      .values([
        {
          roomId: room.id,
          name: 'Alice',
          email: 'alice@example.com',
          wishlist: 'Coffee beans',
          isVerified: true,
        },
        {
          roomId: room.id,
          name: 'Bob',
          email: 'bob@example.com',
          wishlist: 'Warm socks',
          isVerified: true,
        },
        {
          roomId: room.id,
          name: 'Carol',
          email: 'carol@example.com',
          wishlist: 'Sci-fi books',
          isVerified: true,
        },
        {
          roomId: room.id,
          name: 'Dave',
          email: 'dave@example.com',
          wishlist: 'Never verified',
          isVerified: false,
          otpCodeHash: sha256(code),
          otpExpiresAt: new Date(Date.now() + 600_000),
        },
      ])
      .returning();

    return { db, room, alice, bob, carol, unverified };
  }

  it('prevents duplicate emails in the same room via unique constraint', async () => {
    const { db, room } = await seedRoomWithParticipants();
    await expect(
      db.insert(participants).values({
        roomId: room.id,
        name: 'Alice Clone',
        email: 'alice@example.com',
        isVerified: false,
      })
    ).rejects.toThrow();
  });

  it('draws only verified users, prevents concurrent double-draws, and keeps emails spoiler-free', async () => {
    const { db, room, alice, bob, carol, unverified } =
      await seedRoomWithParticipants();

    const [res1, res2] = await Promise.all([
      executeRoomDraw(room.id, 'http://localhost:3000'),
      executeRoomDraw(room.id, 'http://localhost:3000'),
    ]);

    const outcomes = [res1.status, res2.status];
    expect(outcomes.filter((s) => s === 'drawn')).toHaveLength(1);
    expect(
      outcomes.filter((s) =>
        ['already_drawn', 'already_claimed', 'in_progress'].includes(s)
      )
    ).toHaveLength(1);

    const savedAssignments = await db
      .select()
      .from(assignments)
      .where(eq(assignments.roomId, room.id));
    expect(savedAssignments).toHaveLength(3);

    // Unverified participant must be excluded
    expect(
      savedAssignments.some(
        (a) => a.giverId === unverified.id || a.receiverId === unverified.id
      )
    ).toBe(false);

    // Valid derangement across verified participants
    for (const a of savedAssignments) {
      expect(a.giverId).not.toBe(a.receiverId);
    }

    // Spoiler-free email check: receiver names are NOT in the email text/subject
    expect(sentEmails).toHaveLength(3);
    const verifiedById = new Map([
      [alice.id, alice],
      [bob.id, bob],
      [carol.id, carol],
    ]);
    for (const a of savedAssignments) {
      const giver = verifiedById.get(a.giverId)!;
      const receiver = verifiedById.get(a.receiverId)!;
      const mail = sentEmails.find((m) => m.to === giver.email)!;
      expect(mail).toBeDefined();
      expect(mail.subject).not.toContain(receiver.name);
      expect(mail.text).not.toContain(receiver.name);
      expect(mail.text).toContain('http://localhost:3000/reveal/');
    }
  });

  it('rotates reveal token on resend while preserving the same receiver', async () => {
    const { db, room, alice } = await seedRoomWithParticipants();
    const drawRes = await executeRoomDraw(room.id, 'http://localhost:3000');
    expect(drawRes.status).toBe('drawn');

    const [before] = await db
      .select()
      .from(assignments)
      .where(
        and(eq(assignments.roomId, room.id), eq(assignments.giverId, alice.id))
      );

    sentEmails.length = 0;
    const resendRes = await rotateAndResendRevealLink(
      room.id,
      alice.id,
      'http://localhost:3000'
    );
    expect(resendRes.ok).toBe(true);

    const [after] = await db
      .select()
      .from(assignments)
      .where(
        and(eq(assignments.roomId, room.id), eq(assignments.giverId, alice.id))
      );

    expect(after.receiverId).toBe(before.receiverId);
    expect(after.revealTokenHash).not.toBe(before.revealTokenHash);
    expect(sentEmails).toHaveLength(1);
    const tokenMatch = sentEmails[0].text.match(/\/reveal\/([a-f0-9]+)/);
    expect(tokenMatch).not.toBeNull();
    expect(sha256(tokenMatch![1])).toBe(after.revealTokenHash);
  });

  it('keeps room OPEN if fewer than 2 verified friends exist at draw time', async () => {
    const db = await getDb();
    const [soloRoom] = await db
      .insert(rooms)
      .values({
        slug: 'soloroom',
        title: 'Solo Room',
        drawAt: new Date(Date.now() - 1000),
        status: 'OPEN',
        adminTokenHash: sha256(generateToken(32)),
      })
      .returning();

    await db.insert(participants).values({
      roomId: soloRoom.id,
      name: 'Lonely Elf',
      email: 'elf@example.com',
      isVerified: true,
    });

    const result = await executeRoomDraw(soloRoom.id, 'http://localhost:3000');
    expect(result).toEqual({
      status: 'insufficient_participants',
      verifiedCount: 1,
    });

    const [stillOpen] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, soloRoom.id));
    expect(stillOpen.status).toBe('OPEN');
  });
});
