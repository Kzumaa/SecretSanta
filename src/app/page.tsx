'use client';

import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Gift,
  Lock,
  Mail,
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
        setError('Pick a valid draw date and time.');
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
      setError('Network error. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <div className="text-center mb-7">
        <h1 className="font-display text-4xl font-semibold text-ivory-50">
          Secret Santa
        </h1>
        <p className="mt-2 text-sm text-ivory-100/75">
          Create a room, share the link, draw at midnight.
        </p>
      </div>

      {created ? (
        <div className="rounded-lg bg-ivory-50 text-pine-900 p-6 sm:p-7 shadow-xl border border-gold-400/50">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-pine-100 text-pine-800">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-pine-900 leading-tight">
                Room Created
              </h2>
              <p className="text-sm text-pine-900/65">{created.room.title}</p>
            </div>
          </div>

          <div className="rounded-md bg-ivory-100 border border-ivory-200 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-2">
              <Users className="h-3.5 w-3.5" />
              <span>Invite Link</span>
            </div>
            <div className="break-all rounded-md bg-white border border-ivory-200 px-3 py-2 text-xs sm:text-sm font-mono text-pine-900">
              {created.joinUrl}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyButton text={created.joinUrl} label="Copy Link" />
              <Link
                href={`/room/${created.slug}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-pine-800 px-3.5 py-2 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
              >
                <span>Open Lobby</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="mt-4 rounded-md bg-cranberry-100/75 border border-cranberry-600/25 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cranberry-700 mb-1">
              <Lock className="h-3.5 w-3.5" />
              <span>Organizer Link</span>
            </div>
            <p className="text-xs text-cranberry-700/85 mb-2">Keep private.</p>
            <div className="break-all rounded-md bg-white border border-cranberry-600/20 px-3 py-2 text-xs sm:text-sm font-mono text-pine-900">
              {created.adminUrl}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyButton text={created.adminUrl} label="Copy Link" />
              <Link
                href={`/admin/${created.adminToken}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-cranberry-600 px-3.5 py-2 text-sm font-semibold text-ivory-50 hover:bg-cranberry-700 transition"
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
            className="mt-5 w-full rounded-md py-2 text-xs font-semibold text-pine-900/60 hover:text-pine-900 transition cursor-pointer"
          >
            Create another room
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-lg bg-ivory-50 text-pine-900 p-6 sm:p-7 shadow-xl border border-ivory-200"
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-cranberry-600 text-ivory-50">
              <Gift className="h-5 w-5" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-pine-900 leading-tight">
              New Room
            </h2>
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
                placeholder="Friends 2026"
                className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="budget"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>Budget</span>
                </label>
                <input
                  id="budget"
                  type="text"
                  maxLength={60}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="$25"
                  className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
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
                  placeholder="Dec 24"
                  className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="drawLocal"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Draw Time *</span>
              </label>
              <input
                id="drawLocal"
                type="datetime-local"
                required
                value={drawLocal}
                onChange={(e) => setDrawLocal(e.target.value)}
                className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
              />
              <p className="mt-1 text-[11px] text-pine-900/55">
                Timezone: {timezone}
              </p>
            </div>

            <div>
              <label
                htmlFor="organizerEmail"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1.5"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Your Email (optional)</span>
              </label>
              <input
                id="organizerEmail"
                type="email"
                value={organizerEmail}
                onChange={(e) => setOrganizerEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-md border border-ivory-200 bg-white px-3.5 py-2.5 text-sm text-pine-900 placeholder:text-pine-900/35 focus:border-pine-800 focus:outline-none focus:ring-2 focus:ring-pine-800/15"
              />
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-md bg-cranberry-100 border border-cranberry-600/30 px-3.5 py-2.5 text-sm text-cranberry-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-md bg-cranberry-600 px-5 py-3 text-sm sm:text-base font-bold text-ivory-50 hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
          >
            <Gift className="h-4 w-4" />
            <span>{submitting ? 'Creating...' : 'Create Room'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
