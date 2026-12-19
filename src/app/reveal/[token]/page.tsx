import { eq } from 'drizzle-orm';
import { Gift } from 'lucide-react';
import Link from 'next/link';
import { GiftUnwrapReveal } from '@/components/GiftUnwrapReveal';
import { getDb } from '@/db';
import { assignments, participants, rooms } from '@/db/schema';
import { sha256 } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export default async function RevealPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = await getDb();

  const [assignment] = await db
    .select()
    .from(assignments)
    .where(eq(assignments.revealTokenHash, sha256(token.trim())));

  if (!assignment) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-3xl bg-ivory-50 text-pine-900 p-8 shadow-2xl border border-ivory-200">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cranberry-100 text-cranberry-600">
            <Gift className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-semibold">
            This reveal link is no longer valid
          </h1>
          <p className="mt-2 text-sm text-pine-900/65">
            It may have a typo or been replaced because you requested a newer email. Check
            your latest Secret Santa email or ask the organizer to resend your link.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-pine-800 px-5 py-2.5 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const [[room], [giver], [receiver]] = await Promise.all([
    db.select().from(rooms).where(eq(rooms.id, assignment.roomId)),
    db
      .select({ name: participants.name, openedAt: participants.openedAt })
      .from(participants)
      .where(eq(participants.id, assignment.giverId)),
    db
      .select({ name: participants.name, wishlist: participants.wishlist })
      .from(participants)
      .where(eq(participants.id, assignment.receiverId)),
  ]);

  if (!room || !giver || !receiver) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-3xl bg-ivory-50 text-pine-900 p-8 shadow-2xl">
          <h1 className="font-display text-2xl font-semibold">Match unavailable</h1>
          <p className="mt-2 text-sm text-pine-900/65">
            Please reach out to your Secret Santa organizer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <GiftUnwrapReveal
      token={token}
      data={{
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
      }}
    />
  );
}
