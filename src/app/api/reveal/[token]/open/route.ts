import { and, eq, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { assignments, participants } from '@/db/schema';
import { sha256 } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export async function POST(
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
        { error: 'Invalid reveal link.' },
        { status: 404 }
      );
    }

    const now = new Date();
    await db
      .update(participants)
      .set({ openedAt: now })
      .where(
        and(eq(participants.id, assignment.giverId), isNull(participants.openedAt))
      );

    const [giver] = await db
      .select({ openedAt: participants.openedAt })
      .from(participants)
      .where(eq(participants.id, assignment.giverId));

    return NextResponse.json({
      ok: true,
      openedAt: giver?.openedAt ? giver.openedAt.toISOString() : now.toISOString(),
    });
  } catch (err) {
    console.error('[POST /api/reveal/[token]/open]', err);
    return NextResponse.json(
      { error: 'Failed to record reveal.' },
      { status: 500 }
    );
  }
}
