'use client';

import confetti from 'canvas-confetti';
import { Calendar, Gift, RotateCcw, Sparkles, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

type RevealPayload = {
  room: {
    title: string;
    budget: string;
    eventDate: string;
    slug: string;
  };
  giverName: string;
  receiver: {
    name: string;
    wishlist: string;
  };
  openedAt: string | null;
};

function fireFestiveConfetti() {
  const colors = ['#c83e3b', '#e9c46a', '#1b4332', '#fffdf8', '#d99b26'];
  confetti({
    particleCount: 95,
    spread: 75,
    origin: { y: 0.56 },
    colors,
  });
  setTimeout(() => {
    confetti({
      particleCount: 45,
      angle: 60,
      spread: 55,
      origin: { x: 0.15, y: 0.65 },
      colors,
    });
    confetti({
      particleCount: 45,
      angle: 120,
      spread: 55,
      origin: { x: 0.85, y: 0.65 },
      colors,
    });
  }, 180);
}

export function GiftUnwrapReveal({
  token,
  data,
}: {
  token: string;
  data: RevealPayload;
}) {
  const [phase, setPhase] = useState<'wrapped' | 'opening' | 'revealed'>(
    data.openedAt ? 'revealed' : 'wrapped'
  );
  const [hasRecorded, setHasRecorded] = useState(Boolean(data.openedAt));

  function handleOpen() {
    if (phase !== 'wrapped') return;
    setPhase('opening');

    if (!hasRecorded) {
      setHasRecorded(true);
      fetch(`/api/reveal/${encodeURIComponent(token)}/open`, {
        method: 'POST',
      }).catch(() => {
        // Non-fatal analytics/status update
      });
    }

    setTimeout(() => {
      fireFestiveConfetti();
    }, 260);

    setTimeout(() => {
      setPhase('revealed');
    }, 700);
  }

  function handleReplay() {
    setPhase('wrapped');
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:py-16">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/15 border border-gold-400/35 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-gold-400 mb-3">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{data.room.title}</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ivory-50">
          Hi {data.giverName}!
        </h1>
        <p className="mt-2 text-sm sm:text-base text-ivory-100/75">
          {phase === 'revealed'
            ? 'You are Secret Santa for the friend below. Shhh — keep it a surprise!'
            : 'Your Secret Santa match is inside. Tap the gift to unwrap it!'}
        </p>
      </div>

      {phase !== 'revealed' ? (
        <div className="rounded-3xl bg-ivory-50 text-pine-900 p-8 sm:p-10 shadow-2xl border border-ivory-200 text-center">
          <button
            type="button"
            onClick={handleOpen}
            disabled={phase === 'opening'}
            aria-label="Tap to unwrap your Secret Santa gift"
            className={`group relative mx-auto block h-52 w-52 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-gold-400 rounded-2xl ${
              phase === 'opening' ? 'gift-wiggle' : 'gift-hover'
            }`}
          >
            {/* Box shadow glow */}
            <div className="absolute inset-x-4 bottom-2 h-8 rounded-full bg-pine-900/20 blur-md" />

            {/* Gift Lid */}
            <div
              className={`absolute left-1/2 top-8 z-20 -translate-x-1/2 w-44 ${
                phase === 'opening' ? 'lid-pop' : ''
              }`}
            >
              {/* Bow */}
              <div className="relative mx-auto flex justify-center -mb-2">
                <div className="h-7 w-9 -rotate-18 rounded-full border-[5px] border-gold-500 bg-gold-400/25 -mr-1.5" />
                <div className="h-7 w-9 rotate-18 rounded-full border-[5px] border-gold-500 bg-gold-400/25 -ml-1.5" />
                <div className="absolute top-2 h-4 w-4 rounded-full bg-gold-500 shadow" />
              </div>
              <div className="relative h-11 rounded-xl bg-cranberry-600 shadow-md border-b-4 border-cranberry-700">
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-7 bg-gold-400" />
              </div>
            </div>

            {/* Gift Base */}
            <div className="absolute left-1/2 top-[76px] z-10 -translate-x-1/2 h-28 w-40 rounded-b-2xl rounded-t-sm bg-cranberry-600 shadow-xl overflow-hidden border-t border-cranberry-700/40">
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-7 bg-gold-400" />
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-6 bg-gold-400/90" />
              <div className="absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/15" />
            </div>
          </button>

          <button
            type="button"
            onClick={handleOpen}
            disabled={phase === 'opening'}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-cranberry-600 px-6 py-3 text-sm font-bold text-ivory-50 shadow-lg hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-70"
          >
            <Gift className="h-4 w-4" />
            <span>{phase === 'opening' ? 'Unwrapping...' : 'Tap to Unwrap Your Match'}</span>
          </button>
          <p className="mt-3 text-xs text-pine-900/55">
            Only you received this link. You can reopen it anytime to check their wishlist.
          </p>
        </div>
      ) : (
        <div className="reveal-card-in rounded-3xl bg-ivory-50 text-pine-900 p-7 sm:p-9 shadow-2xl border border-gold-400/50">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-cranberry-100 text-cranberry-600">
              <Gift className="h-6 w-6" />
            </div>
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-cranberry-600">
              You&rsquo;re buying a gift for
            </div>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-pine-900 break-words">
              {data.receiver.name}
            </h2>
          </div>

          <div className="mt-6 rounded-2xl bg-ivory-100 border border-ivory-200 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-pine-800/75 mb-2">
              Wishlist &amp; Gift Hints
            </div>
            {data.receiver.wishlist.trim() ? (
              <p className="whitespace-pre-wrap text-sm sm:text-base leading-relaxed text-pine-900">
                {data.receiver.wishlist}
              </p>
            ) : (
              <p className="text-sm italic text-pine-900/55">
                {data.receiver.name} didn&rsquo;t leave specific hints — surprise them with something thoughtful!
              </p>
            )}
          </div>

          {(data.room.budget || data.room.eventDate) && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.room.budget && (
                <div className="flex items-center gap-2.5 rounded-xl bg-pine-100/65 px-4 py-3 text-sm text-pine-900">
                  <Wallet className="h-4 w-4 shrink-0 text-pine-800" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-pine-800/70">
                      Budget
                    </div>
                    <div className="font-semibold">{data.room.budget}</div>
                  </div>
                </div>
              )}
              {data.room.eventDate && (
                <div className="flex items-center gap-2.5 rounded-xl bg-gold-100/80 px-4 py-3 text-sm text-pine-900">
                  <Calendar className="h-4 w-4 shrink-0 text-gold-500" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-pine-800/70">
                      Exchange Date
                    </div>
                    <div className="font-semibold">{data.room.eventDate}</div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 rounded-full bg-ivory-100 border border-ivory-200 px-4 py-2 text-xs font-semibold text-pine-900 hover:bg-ivory-200 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay Unwrap
            </button>
            <Link
              href={`/room/${data.room.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-pine-800 px-4 py-2 text-xs font-semibold text-ivory-50 hover:bg-pine-700 transition"
            >
              Back to Room
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
