'use client';

import {
  Calendar,
  CheckCircle2,
  Gift,
  KeyRound,
  Mail,
  RefreshCw,
  Send,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CountdownTimer } from '@/components/CountdownTimer';

type RoomData = {
  room: {
    slug: string;
    title: string;
    budget: string;
    eventDate: string;
    drawAt: string;
    timezone: string;
    status: 'OPEN' | 'DRAWING' | 'DRAWN';
    drawnAt: string | null;
  };
  participants: Array<{ id: string; name: string }>;
  verifiedCount: number;
};

export function RoomLobby({ slug }: { slug: string }) {
  const [data, setData] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Join / Verify state
  const [step, setStep] = useState<'form' | 'verify' | 'done'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [wishlist, setWishlist] = useState('');
  const [code, setCode] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Post-draw resend state
  const [resendEmail, setResendEmail] = useState('');
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [resendErr, setResendErr] = useState('');

  const fetchRoom = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setLoadError(json.error ?? 'Room not found.');
        return;
      }
      setData(json);
      setLoadError('');
    } catch {
      setLoadError('Could not load room details. Please refresh.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchRoom();
    const id = window.setInterval(fetchRoom, 20000);
    return () => window.clearInterval(id);
  }, [fetchRoom]);

  const handleCountdownExpire = useCallback(async () => {
    try {
      await fetch(`/api/rooms/${encodeURIComponent(slug)}/check-draw`, {
        method: 'POST',
      });
    } catch {
      // ignore transient error
    } finally {
      fetchRoom();
    }
  }, [slug, fetchRoom]);

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setActionError('');
    setActionNotice('');
    setActionBusy(true);

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, wishlist }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Could not send verification code.');
        return;
      }
      setEmail(json.email ?? email);
      setActionNotice(json.message ?? 'Check your email for the 6-digit code.');
      setStep('verify');
    } catch {
      setActionError('Network error. Please try again.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleVerifySubmit(e: React.FormEvent) {
    e.preventDefault();
    setActionError('');
    setActionNotice('');
    setActionBusy(true);

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Verification failed.');
        return;
      }
      setActionNotice(json.message ?? 'You are in!');
      setStep('done');
      fetchRoom();
    } catch {
      setActionError('Network error. Please try again.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleResendCode() {
    setActionError('');
    setActionNotice('');
    setActionBusy(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, wishlist }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Could not resend code.');
        return;
      }
      setActionNotice('Sent a fresh 6-digit code to your inbox.');
    } catch {
      setActionError('Network error. Please try again.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleResendReveal(e: React.FormEvent) {
    e.preventDefault();
    setResendErr('');
    setResendMsg('');
    setResendBusy(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}/resend-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resendEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResendErr(json.error ?? 'Could not send reveal link.');
        return;
      }
      setResendMsg(json.message);
      setResendEmail('');
    } catch {
      setResendErr('Network error. Please try again.');
    } finally {
      setResendBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-ivory-100/75">
        <Gift className="h-8 w-8 mx-auto mb-3 text-gold-400 animate-pulse" />
        <p className="text-sm">Loading Secret Santa room...</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-3xl bg-ivory-50 text-pine-900 p-8 shadow-2xl">
          <h1 className="font-display text-2xl font-semibold">Room not found</h1>
          <p className="mt-2 text-sm text-pine-900/65">
            {loadError || 'Double-check the join link from your friend.'}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-pine-800 px-5 py-2.5 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
          >
            Create a New Room
          </Link>
        </div>
      </div>
    );
  }

  const { room, participants, verifiedCount } = data;
  const isDrawn = room.status === 'DRAWN';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      {/* Header */}
      <div className="text-center mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/15 border border-gold-400/35 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-gold-400 mb-3 hover:bg-gold-400/25 transition"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Secret Santa Room</span>
        </Link>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-ivory-50 break-words">
          {room.title}
        </h1>
        {(room.budget || room.eventDate) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-ivory-100/85">
            {room.budget && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-900/70 border border-ivory-50/15 px-3.5 py-1.5">
                <Wallet className="h-4 w-4 text-gold-400" />
                Budget: <strong>{room.budget}</strong>
              </span>
            )}
            {room.eventDate && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-900/70 border border-ivory-50/15 px-3.5 py-1.5">
                <Calendar className="h-4 w-4 text-gold-400" />
                Exchange: <strong>{room.eventDate}</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Countdown or Drawn Banner */}
      <div className="mb-8">
        {isDrawn ? (
          <div className="rounded-3xl bg-gradient-to-br from-cranberry-600 to-cranberry-700 p-6 sm:p-8 text-center text-ivory-50 shadow-2xl border border-gold-400/35">
            <Gift className="h-10 w-10 mx-auto mb-3 text-gold-400" />
            <h2 className="font-display text-2xl sm:text-3xl font-semibold">
              Names have been drawn!
            </h2>
            <p className="mt-2 text-sm sm:text-base text-ivory-50/90 max-w-lg mx-auto">
              Every verified friend has been emailed a private magic link to unwrap their
              match. Check your inbox (and spam folder)!
            </p>
          </div>
        ) : (
          <CountdownTimer
            targetIso={room.drawAt}
            timezone={room.timezone}
            onExpire={handleCountdownExpire}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Join Form or Post-Draw Resend */}
        <div className="lg:col-span-7">
          {isDrawn ? (
            <div className="rounded-3xl bg-ivory-50 text-pine-900 p-6 sm:p-8 shadow-2xl border border-ivory-200">
              <div className="flex items-center gap-2.5 mb-3">
                <Mail className="h-5 w-5 text-cranberry-600" />
                <h2 className="font-display text-xl font-semibold">
                  Lost your reveal email?
                </h2>
              </div>
              <p className="text-sm text-pine-900/65 mb-5">
                Enter the email you joined with and we&rsquo;ll send you a fresh private
                link. Your match stays exactly the same (the old link will stop working).
              </p>

              <form onSubmit={handleResendReveal} className="space-y-3">
                <input
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="your-email@example.com"
                  className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                />
                {resendErr && (
                  <p className="text-sm text-cranberry-700 bg-cranberry-100 rounded-xl px-3 py-2">
                    {resendErr}
                  </p>
                )}
                {resendMsg && (
                  <p className="text-sm text-pine-800 bg-pine-100 rounded-xl px-3 py-2">
                    {resendMsg}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={resendBusy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-pine-800 px-4 py-3 text-sm font-bold text-ivory-50 hover:bg-pine-700 transition cursor-pointer disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span>{resendBusy ? 'Sending...' : 'Email Me a Fresh Link'}</span>
                </button>
              </form>
            </div>
          ) : step === 'done' ? (
            <div className="rounded-3xl bg-ivory-50 text-pine-900 p-7 sm:p-8 shadow-2xl border border-pine-800/20 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-pine-100 text-pine-800">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="font-display text-2xl font-semibold">
                You&rsquo;re in the hat, {name}!
              </h2>
              <p className="mt-2 text-sm text-pine-900/70 max-w-md mx-auto">
                Your email (<strong>{email}</strong>) is verified. When the countdown ends
                or the organizer starts the draw, we&rsquo;ll send your private unwrap
                link there.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setName('');
                  setEmail('');
                  setWishlist('');
                  setCode('');
                  setActionNotice('');
                  setActionError('');
                }}
                className="mt-6 text-xs font-semibold text-pine-800/70 underline hover:text-pine-900 cursor-pointer"
              >
                Register another friend on this device
              </button>
            </div>
          ) : step === 'verify' ? (
            <div className="rounded-3xl bg-ivory-50 text-pine-900 p-6 sm:p-8 shadow-2xl border border-ivory-200">
              <div className="flex items-center gap-2.5 mb-2">
                <KeyRound className="h-5 w-5 text-cranberry-600" />
                <h2 className="font-display text-2xl font-semibold">
                  Check your email
                </h2>
              </div>
              <p className="text-sm text-pine-900/65 mb-5">
                We sent a 6-digit verification code to <strong>{email}</strong>. Enter it
                below to confirm your spot.
              </p>

              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-ivory-200 bg-white px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.3em] text-pine-900 focus:border-cranberry-600 focus:outline-none focus:ring-2 focus:ring-cranberry-600/20"
                />

                {actionError && (
                  <div className="rounded-xl bg-cranberry-100 border border-cranberry-600/25 px-3.5 py-2.5 text-sm text-cranberry-700">
                    {actionError}
                  </div>
                )}
                {actionNotice && (
                  <div className="rounded-xl bg-pine-100 px-3.5 py-2.5 text-sm text-pine-800">
                    {actionNotice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={actionBusy || code.length !== 6}
                  className="w-full rounded-xl bg-cranberry-600 px-4 py-3 text-sm font-bold text-ivory-50 hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
                >
                  {actionBusy ? 'Verifying...' : 'Confirm & Join Draw'}
                </button>
              </form>

              <div className="mt-4 flex items-center justify-between text-xs text-pine-900/60">
                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setActionError('');
                    setActionNotice('');
                  }}
                  className="hover:text-pine-900 underline cursor-pointer"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleResendCode}
                  className="hover:text-pine-900 underline cursor-pointer disabled:opacity-50"
                >
                  Resend code
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleJoinSubmit}
              className="rounded-3xl bg-ivory-50 text-pine-900 p-6 sm:p-8 shadow-2xl border border-ivory-200"
            >
              <div className="flex items-center gap-2.5 mb-1">
                <Gift className="h-5 w-5 text-cranberry-600" />
                <h2 className="font-display text-2xl font-semibold">Join the Exchange</h2>
              </div>
              <p className="text-sm text-pine-900/65 mb-5">
                We&rsquo;ll send a quick 6-digit code to make sure your email works before
                draw night.
              </p>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="join-name"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Your Name / Nickname *
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    required
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Alex"
                    className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-email"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Your Email *
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-wishlist"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Wishlist &amp; Gift Hints (optional)
                  </label>
                  <textarea
                    id="join-wishlist"
                    rows={3}
                    maxLength={1000}
                    value={wishlist}
                    onChange={(e) => setWishlist(e.target.value)}
                    placeholder="Coffee beans, cozy socks, sci-fi books, no scented candles please..."
                    className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15 resize-y"
                  />
                  <p className="mt-1 text-[11px] text-pine-900/55">
                    Only your Secret Santa will see your wishlist after the draw.
                  </p>
                </div>
              </div>

              {actionError && (
                <div className="mt-4 rounded-xl bg-cranberry-100 border border-cranberry-600/25 px-3.5 py-2.5 text-sm text-cranberry-700">
                  {actionError}
                </div>
              )}

              <button
                type="submit"
                disabled={actionBusy}
                className="mt-6 w-full rounded-xl bg-cranberry-600 px-4 py-3 text-sm font-bold text-ivory-50 shadow-lg hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
              >
                {actionBusy ? 'Sending Code...' : 'Send 6-Digit Verification Code'}
              </button>
            </form>
          )}
        </div>

        {/* Right: Live Roster */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl bg-pine-900/80 border border-ivory-50/15 p-6 text-ivory-50 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-gold-400" />
                <h2 className="font-display text-xl font-semibold">
                  Friends In ({verifiedCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={fetchRoom}
                aria-label="Refresh friend list"
                className="rounded-lg p-1.5 text-ivory-100/65 hover:bg-pine-800 hover:text-ivory-50 transition cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            {participants.length === 0 ? (
              <p className="rounded-2xl bg-pine-800/50 border border-ivory-50/10 p-4 text-sm text-ivory-100/65 text-center">
                No verified friends yet — be the first to hop in!
              </p>
            ) : (
              <ul className="space-y-2">
                {participants.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-2.5 rounded-xl bg-pine-800/70 border border-ivory-50/10 px-3.5 py-2.5 text-sm"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-400/20 text-gold-400 text-xs font-bold uppercase">
                      {p.name.slice(0, 1)}
                    </span>
                    <span className="font-medium truncate">{p.name}</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 ml-auto shrink-0" />
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-4 text-xs text-ivory-100/55">
              Emails and wishlists stay private. Only verified friends are included when
              names are drawn.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
