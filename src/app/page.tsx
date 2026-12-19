'use client';

import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Gift,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CopyButton } from '@/components/CopyButton';

type CreatedRoomResponse = {
  slug: string;
  joinUrl: string;
  adminToken: string;
  adminUrl: string;
  room: {
    title: string;
    budget: string;
    eventDate: string;
    drawAt: string;
    timezone: string;
  };
};

function getTomorrowMidnightLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  // If tomorrow 00:00 is already in the past (impossible) or within 1 hour, bump to next day
  if (d.getTime() <= Date.now()) {
    d.setDate(d.getDate() + 1);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function HomePage() {
  const [title, setTitle] = useState('');
  const [budget, setBudget] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [drawLocal, setDrawLocal] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [organizerEmail, setOrganizerEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<CreatedRoomResponse | null>(null);

  useEffect(() => {
    setDrawLocal(getTomorrowMidnightLocal());
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setTimezone(tz);
    } catch {
      // keep UTC
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const parsedDraw = new Date(drawLocal);
      if (Number.isNaN(parsedDraw.getTime())) {
        setError('Please pick a valid draw date and time.');
        setSubmitting(false);
        return;
      }

      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          budget,
          eventDate,
          drawAt: parsedDraw.toISOString(),
          timezone,
          organizerEmail,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Could not create room.');
        setSubmitting(false);
        return;
      }

      setCreated(json);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Hero Copy */}
        <div className="lg:col-span-6 lg:pt-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-gold-400/15 border border-gold-400/35 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Secret Santa Exchange</span>
          </div>

          <h1 className="mt-5 font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight text-ivory-50 leading-[1.08]">
            Shake the hat at midnight,{' '}
            <span className="text-gold-400">no spoilers</span> allowed.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-ivory-100/78 leading-relaxed max-w-xl">
            Create a room in 20 seconds, share one link in your group chat, and let
            everyone verify their email. When the countdown hits zero, each friend gets a
            private magic link to unwrap their match.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-pine-900/65 border border-ivory-50/10 p-4">
              <Users className="h-5 w-5 text-gold-400 mb-2" />
              <div className="text-sm font-semibold text-ivory-50">Email Verified</div>
              <p className="mt-1 text-xs text-ivory-100/65">
                6-digit code prevents typos and duplicate entries.
              </p>
            </div>
            <div className="rounded-2xl bg-pine-900/65 border border-ivory-50/10 p-4">
              <Clock className="h-5 w-5 text-gold-400 mb-2" />
              <div className="text-sm font-semibold text-ivory-50">Midnight Draw</div>
              <p className="mt-1 text-xs text-ivory-100/65">
                Auto-draws everyone together in a single fair cycle.
              </p>
            </div>
            <div className="rounded-2xl bg-pine-900/65 border border-ivory-50/10 p-4">
              <ShieldCheck className="h-5 w-5 text-gold-400 mb-2" />
              <div className="text-sm font-semibold text-ivory-50">Spoiler-Free</div>
              <p className="mt-1 text-xs text-ivory-100/65">
                Even the organizer can play without seeing pairings.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Create Form or Created Links */}
        <div className="lg:col-span-6">
          {created ? (
            <div className="rounded-3xl bg-ivory-50 text-pine-900 p-7 sm:p-8 shadow-2xl border border-gold-400/50">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pine-100 text-pine-800">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-pine-900">
                    Your room is ready!
                  </h2>
                  <p className="text-sm text-pine-900/65">{created.room.title}</p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl bg-ivory-100 border border-ivory-200 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-2">
                  <Users className="h-3.5 w-3.5" />
                  <span>1. Share this Join Link with friends</span>
                </div>
                <div className="break-all rounded-xl bg-white border border-ivory-200 px-3 py-2 text-xs sm:text-sm font-mono text-pine-900">
                  {created.joinUrl}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={created.joinUrl} label="Copy Join Link" />
                  <Link
                    href={`/room/${created.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-pine-800 px-3.5 py-2 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
                  >
                    <span>Open Lobby</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-cranberry-100/75 border border-cranberry-600/25 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cranberry-700 mb-2">
                  <Lock className="h-3.5 w-3.5" />
                  <span>2. Bookmark your private Organizer Link</span>
                </div>
                <p className="text-xs text-cranberry-700/85 mb-2">
                  Do NOT share this link. Use it to see who joined, extend the deadline,
                  or trigger an early draw — spoiler-free.
                </p>
                <div className="break-all rounded-xl bg-white border border-cranberry-600/20 px-3 py-2 text-xs sm:text-sm font-mono text-pine-900">
                  {created.adminUrl}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={created.adminUrl} label="Copy Organizer Link" />
                  <Link
                    href={`/admin/${created.adminToken}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cranberry-600 px-3.5 py-2 text-sm font-semibold text-ivory-50 hover:bg-cranberry-700 transition"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCreated(null);
                  setTitle('');
                  setBudget('');
                  setEventDate('');
                  setOrganizerEmail('');
                }}
                className="mt-5 w-full rounded-xl py-2 text-xs font-semibold text-pine-900/60 hover:text-pine-900 transition cursor-pointer"
              >
                Create another room
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl bg-ivory-50 text-pine-900 p-6 sm:p-8 shadow-2xl border border-ivory-200"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cranberry-600 text-ivory-50 shadow-md">
                  <Gift className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-pine-900 leading-tight">
                    Create a Secret Santa Room
                  </h2>
                  <p className="text-xs sm:text-sm text-pine-900/60">
                    No sign-up needed — get your links instantly.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="title"
                    className="block text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    Group Name *
                  </label>
                  <input
                    id="title"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., College Crew Christmas 2026"
                    className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="budget"
                      className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>Gift Budget</span>
                    </label>
                    <input
                      id="budget"
                      type="text"
                      maxLength={60}
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="e.g., $20–$30"
                      className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="eventDate"
                      className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Exchange Date</span>
                    </label>
                    <input
                      id="eventDate"
                      type="text"
                      maxLength={60}
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      placeholder="e.g., Dec 24 dinner"
                      className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="drawLocal"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Auto-Draw Date &amp; Time *</span>
                  </label>
                  <input
                    id="drawLocal"
                    type="datetime-local"
                    required
                    value={drawLocal}
                    onChange={(e) => setDrawLocal(e.target.value)}
                    className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                  <p className="mt-1 text-[11px] text-pine-900/55">
                    Defaults to tomorrow at midnight ({timezone}). You can also extend it
                    or draw early anytime.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="organizerEmail"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Organizer Email (optional backup)</span>
                  </label>
                  <input
                    id="organizerEmail"
                    type="email"
                    value={organizerEmail}
                    onChange={(e) => setOrganizerEmail(e.target.value)}
                    placeholder="you@example.com — emails your private link"
                    className="w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                  />
                </div>
              </div>

              {error && (
                <div className="mt-4 rounded-xl bg-cranberry-100 border border-cranberry-600/30 px-3.5 py-2.5 text-sm text-cranberry-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-cranberry-600 px-5 py-3.5 text-sm sm:text-base font-bold text-ivory-50 shadow-lg hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
              >
                <Gift className="h-4 w-4" />
                <span>{submitting ? 'Creating Room...' : 'Create Secret Santa Room'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
