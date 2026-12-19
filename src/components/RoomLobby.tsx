'use client';

import {
  Calendar,
  CheckCircle2,
  Gift,
  KeyRound,
  Mail,
  RefreshCw,
  Send,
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
      setLoadError('Could not load room.');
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
        setActionError(json.error ?? 'Could not send code.');
        return;
      }
      setEmail(json.email ?? email);
      setActionNotice(json.message ?? 'Code sent.');
      setStep('verify');
    } catch {
      setActionError('Network error. Try again.');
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
        setActionError(json.error ?? 'Invalid code.');
        return;
      }
      setActionNotice(json.message ?? "You're in.");
      setStep('done');
      fetchRoom();
    } catch {
      setActionError('Network error. Try again.');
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
      setActionNotice('Sent a new code.');
    } catch {
      setActionError('Network error. Try again.');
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
        setResendErr(json.error ?? 'Could not send link.');
        return;
      }
      setResendMsg(json.message);
      setResendEmail('');
    } catch {
      setResendErr('Network error. Try again.');
    } finally {
      setResendBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-ivory-100/75">
        <Gift className="h-7 w-7 mx-auto mb-2 text-gold-400 animate-pulse" />
        <p className="text-sm">Loading...</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-lg bg-ivory-50 text-pine-900 p-8 shadow-xl border border-ivory-200">
          <h1 className="font-display text-2xl font-semibold">Room not found</h1>
          <p className="mt-2 text-sm text-pine-900/65">
            {loadError || 'Check the link and try again.'}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center justify-center rounded-md bg-pine-800 px-5 py-2.5 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
          >
            New Room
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
          className="inline-block text-xs font-medium text-ivory-100/70 hover:text-gold-400 transition mb-3"
        >
          ← Secret Santa
        </Link>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-ivory-50 break-words">
          {room.title}
        </h1>
        {(room.budget || room.eventDate) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-sm text-ivory-100/85">
            {room.budget && (
              <span className="inline-flex items-center gap-1.5 rounded bg-pine-900/75 border border-ivory-50/15 px-3 py-1">
                <Wallet className="h-3.5 w-3.5 text-gold-400" />
                Budget: <strong>{room.budget}</strong>
              </span>
            )}
            {room.eventDate && (
              <span className="inline-flex items-center gap-1.5 rounded bg-pine-900/75 border border-ivory-50/15 px-3 py-1">
                <Calendar className="h-3.5 w-3.5 text-gold-400" />
                Exchange: <strong>{room.eventDate}</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Countdown or Drawn Banner */}
      <div className="mb-6">
        {isDrawn ? (
          <div className="rounded-lg bg-gradient-to-br from-cranberry-600 to-cranberry-700 p-6 text-center text-ivory-50 shadow-xl border border-gold-400/35">
            <Gift className="h-8 w-8 mx-auto mb-2 text-gold-400" />
            <h2 className="font-display text-2xl sm:text-3xl font-semibold">
              Names are drawn
            </h2>
            <p className="mt-1.5 text-sm text-ivory-50/90">
              Check your email for your reveal link.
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
            <div className="rounded-lg bg-ivory-50 text-pine-900 p-6 shadow-xl border border-ivory-200">
              <div className="flex items-center gap-2 mb-4">
                <Mail className="h-5 w-5 text-cranberry-600" />
                <h2 className="font-display text-xl font-semibold">
                  Resend reveal link
                </h2>
              </div>

              <form onSubmit={handleResendReveal} className="space-y-3">
                <input
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                />
                {resendErr && (
                  <p className="text-sm text-cranberry-700 bg-cranberry-100 rounded-md px-3 py-2">
                    {resendErr}
                  </p>
                )}
                {resendMsg && (
                  <p className="text-sm text-pine-800 bg-pine-100 rounded-md px-3 py-2">
                    {resendMsg}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={resendBusy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-pine-800 px-4 py-2.5 text-sm font-bold text-ivory-50 hover:bg-pine-700 transition cursor-pointer disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span>{resendBusy ? 'Sending...' : 'Send new link'}</span>
                </button>
              </form>
            </div>
          ) : step === 'done' ? (
            <div className="rounded-lg bg-ivory-50 text-pine-900 p-7 shadow-xl border border-ivory-200 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-pine-100 text-pine-800">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-semibold">
                You&rsquo;re in, {name}!
              </h2>
              <p className="mt-2 text-sm text-pine-900/70">
                We&rsquo;ll email your match to <strong>{email}</strong>.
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
                className="mt-5 text-xs font-semibold text-pine-800/70 underline hover:text-pine-900 cursor-pointer"
              >
                Add someone else
              </button>
            </div>
          ) : step === 'verify' ? (
            <div className="rounded-lg bg-ivory-50 text-pine-900 p-6 shadow-xl border border-ivory-200">
              <div className="flex items-center gap-2 mb-1">
                <KeyRound className="h-5 w-5 text-cranberry-600" />
                <h2 className="font-display text-2xl font-semibold">Enter Code</h2>
              </div>
              <p className="text-sm text-pine-900/65 mb-4">
                Sent to <strong>{email}</strong>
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
                  className="w-full rounded-md border border-ivory-200 bg-white px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.3em] text-pine-900 focus:border-cranberry-600 focus:outline-none focus:ring-2 focus:ring-cranberry-600/20"
                />

                {actionError && (
                  <div className="rounded-md bg-cranberry-100 border border-cranberry-600/25 px-3.5 py-2.5 text-sm text-cranberry-700">
                    {actionError}
                  </div>
                )}
                {actionNotice && (
                  <div className="rounded-md bg-pine-100 px-3.5 py-2.5 text-sm text-pine-800">
                    {actionNotice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={actionBusy || code.length !== 6}
                  className="w-full rounded-md bg-cranberry-600 px-4 py-2.5 text-sm font-bold text-ivory-50 hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
                >
                  {actionBusy ? 'Verifying...' : 'Verify'}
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
              className="rounded-lg bg-ivory-50 text-pine-900 p-6 shadow-xl border border-ivory-200"
            >
              <div className="flex items-center gap-2 mb-5">
                <Gift className="h-5 w-5 text-cranberry-600" />
                <h2 className="font-display text-2xl font-semibold">Join</h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="join-name"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Name *
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    required
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-email"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Email *
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-wishlist"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Wishlist (optional)
                  </label>
                  <textarea
                    id="join-wishlist"
                    rows={3}
                    maxLength={1000}
                    value={wishlist}
                    onChange={(e) => setWishlist(e.target.value)}
                    placeholder="Gift ideas or things to avoid"
                    className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15 resize-y"
                  />
                </div>
              </div>

              {actionError && (
                <div className="mt-4 rounded-md bg-cranberry-100 border border-cranberry-600/25 px-3.5 py-2.5 text-sm text-cranberry-700">
                  {actionError}
                </div>
              )}

              <button
                type="submit"
                disabled={actionBusy}
                className="mt-5 w-full rounded-md bg-cranberry-600 px-4 py-3 text-sm font-bold text-ivory-50 hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
              >
                {actionBusy ? 'Sending...' : 'Send Code'}
              </button>
            </form>
          )}
        </div>

        {/* Right: Live Roster */}
        <div className="lg:col-span-5">
          <div className="rounded-lg bg-pine-900/80 border border-ivory-50/15 p-5 text-ivory-50 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-gold-400" />
                <h2 className="font-display text-xl font-semibold">
                  Joined ({verifiedCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={fetchRoom}
                aria-label="Refresh friend list"
                className="rounded-md p-1.5 text-ivory-100/65 hover:bg-pine-800 hover:text-ivory-50 transition cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            {participants.length === 0 ? (
              <p className="rounded-md bg-pine-800/50 border border-ivory-50/10 p-4 text-sm text-ivory-100/65 text-center">
                No one yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {participants.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-2.5 rounded-md bg-pine-800/70 border border-ivory-50/10 px-3 py-2 text-sm"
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
          </div>
        </div>
      </div>
    </div>
  );
}
