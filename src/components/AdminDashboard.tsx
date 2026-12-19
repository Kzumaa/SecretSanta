'use client';

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Eye,
  Gift,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CopyButton } from '@/components/CopyButton';
import { CountdownTimer } from '@/components/CountdownTimer';

type AdminData = {
  room: {
    id: string;
    slug: string;
    title: string;
    budget: string;
    eventDate: string;
    drawAt: string;
    timezone: string;
    status: 'OPEN' | 'DRAWING' | 'DRAWN';
    drawnAt: string | null;
    joinUrl: string;
  };
  participants: Array<{
    id: string;
    name: string;
    email: string;
    hasWishlist: boolean;
    isVerified: boolean;
    emailSentAt: string | null;
    openedAt: string | null;
    createdAt: string;
  }>;
  stats: {
    totalCount: number;
    verifiedCount: number;
    unverifiedCount: number;
    emailsSentCount: number;
    openedCount: number;
  };
};

function isoToDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminDashboard({ token }: { token: string }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drawBusy, setDrawBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Deadline edit state
  const [newDrawLocal, setNewDrawLocal] = useState('');
  const [savingDeadline, setSavingDeadline] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Invalid organizer link.');
        return;
      }
      setData(json);
      setNewDrawLocal((prev) => prev || isoToDatetimeLocal(json.room.drawAt));
      setError('');
    } catch {
      setError('Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  async function handleSaveDeadline(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    setError('');
    setSavingDeadline(true);
    try {
      const parsed = new Date(newDrawLocal);
      if (Number.isNaN(parsed.getTime())) {
        setError('Please pick a valid date and time.');
        return;
      }
      const res = await fetch(`/api/admin/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ drawAt: parsed.toISOString() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Failed to update deadline.');
        return;
      }
      setNotice('Draw deadline updated!');
      setNewDrawLocal(isoToDatetimeLocal(json.room.drawAt));
      fetchDashboard();
    } catch {
      setError('Network error.');
    } finally {
      setSavingDeadline(false);
    }
  }

  async function handleRemove(participantId: string, name: string) {
    if (!window.confirm(`Remove ${name} from this Secret Santa room?`)) return;
    setBusyId(participantId);
    setNotice('');
    setError('');
    try {
      const res = await fetch(
        `/api/admin/${encodeURIComponent(token)}/participants/${encodeURIComponent(
          participantId
        )}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Could not remove participant.');
        return;
      }
      setNotice(`Removed ${name}.`);
      fetchDashboard();
    } catch {
      setError('Network error.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleResend(participantId: string, name: string) {
    setBusyId(participantId);
    setNotice('');
    setError('');
    try {
      const res = await fetch(
        `/api/admin/${encodeURIComponent(token)}/resend/${encodeURIComponent(
          participantId
        )}`,
        { method: 'POST' }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Could not resend email.');
        return;
      }
      setNotice(json.message ?? `Resent reveal link to ${name}.`);
      fetchDashboard();
    } catch {
      setError('Network error.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDrawNow() {
    setDrawBusy(true);
    setConfirmOpen(false);
    setNotice('');
    setError('');
    try {
      const res = await fetch(`/api/admin/${encodeURIComponent(token)}/draw`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Could not run draw.');
        return;
      }
      const sent = json.result?.emailsSent ?? 0;
      const failed = json.result?.emailsFailed ?? 0;
      setNotice(
        failed > 0
          ? `Draw complete! ${sent} email(s) sent, ${failed} failed — use Resend below.`
          : `Draw complete! All ${sent} Secret Santa reveal email(s) have been sent.`
      );
      fetchDashboard();
    } catch {
      setError('Network error.');
    } finally {
      setDrawBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center text-ivory-100/75">
        <Lock className="h-7 w-7 mx-auto mb-3 text-gold-400 animate-pulse" />
        <p className="text-sm">Loading spoiler-free organizer dashboard...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-3xl bg-ivory-50 text-pine-900 p-8 shadow-2xl">
          <h1 className="font-display text-2xl font-semibold">Invalid organizer link</h1>
          <p className="mt-2 text-sm text-pine-900/65">
            {error || 'Check that you copied the full private organizer URL.'}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-pine-800 px-5 py-2.5 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const { room, participants, stats } = data;
  const isDrawn = room.status === 'DRAWN';
  const openPercent =
    stats.verifiedCount > 0
      ? Math.round((stats.openedCount / stats.verifiedCount) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/15 border border-gold-400/35 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-gold-400 mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Organizer Dashboard • Spoiler-Free</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ivory-50">
            {room.title}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-ivory-100/70">
            Pairings are never shown here, so you can safely participate in your own
            exchange.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider ${
              isDrawn
                ? 'bg-cranberry-600 text-ivory-50'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
            }`}
          >
            {room.status}
          </span>
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pine-800 border border-ivory-50/15 px-3 py-1.5 text-xs font-semibold text-ivory-50 hover:bg-pine-700 transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Notices */}
      {error && (
        <div className="mb-5 rounded-2xl bg-cranberry-100 border border-cranberry-600/30 px-4 py-3 text-sm text-cranberry-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-5 rounded-2xl bg-pine-100 border border-pine-800/25 px-4 py-3 text-sm font-medium text-pine-900">
          {notice}
        </div>
      )}

      {/* Share Join Link */}
      <div className="mb-6 rounded-2xl bg-ivory-50 text-pine-900 p-5 shadow-xl border border-ivory-200 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-pine-800 mb-1">
            Friend Join Link
          </div>
          <div className="truncate font-mono text-xs sm:text-sm text-pine-900/80">
            {room.joinUrl}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <CopyButton text={room.joinUrl} label="Copy Join Link" />
          <Link
            href={`/room/${room.slug}`}
            className="inline-flex items-center justify-center rounded-xl bg-pine-800 px-3.5 py-2 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition"
          >
            View Lobby
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="rounded-2xl bg-pine-900/80 border border-ivory-50/15 p-4">
          <Users className="h-4 w-4 text-gold-400 mb-1.5" />
          <div className="font-display text-2xl font-semibold text-ivory-50">
            {stats.verifiedCount}
          </div>
          <div className="text-xs text-ivory-100/65">Verified Friends</div>
        </div>
        <div className="rounded-2xl bg-pine-900/80 border border-ivory-50/15 p-4">
          <AlertTriangle className="h-4 w-4 text-amber-400 mb-1.5" />
          <div className="font-display text-2xl font-semibold text-ivory-50">
            {stats.unverifiedCount}
          </div>
          <div className="text-xs text-ivory-100/65">Pending OTP</div>
        </div>
        <div className="rounded-2xl bg-pine-900/80 border border-ivory-50/15 p-4">
          <Mail className="h-4 w-4 text-gold-400 mb-1.5" />
          <div className="font-display text-2xl font-semibold text-ivory-50">
            {stats.emailsSentCount}
          </div>
          <div className="text-xs text-ivory-100/65">Emails Sent</div>
        </div>
        <div className="rounded-2xl bg-pine-900/80 border border-ivory-50/15 p-4">
          <Eye className="h-4 w-4 text-emerald-400 mb-1.5" />
          <div className="font-display text-2xl font-semibold text-ivory-50">
            {stats.openedCount}/{stats.verifiedCount}
          </div>
          <div className="text-xs text-ivory-100/65">Matches Unwrapped</div>
        </div>
      </div>

      {/* Controls: Pre-draw vs Post-draw */}
      {isDrawn ? (
        <div className="mb-6 rounded-2xl bg-pine-900/85 border border-gold-400/30 p-5">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-semibold text-ivory-50">Unwrap progress</span>
            <span className="font-bold text-gold-400">{openPercent}%</span>
          </div>
          <div className="h-3 w-full rounded-full bg-pine-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-400 transition-all duration-500"
              style={{ width: `${openPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-ivory-100/65">
            {stats.openedCount} of {stats.verifiedCount} friends have opened their magic
            reveal link. Use &ldquo;Resend&rdquo; below if anyone missed the email.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
          <div className="lg:col-span-6 space-y-4">
            <CountdownTimer
              targetIso={room.drawAt}
              timezone={room.timezone}
              onExpire={fetchDashboard}
            />
            <form
              onSubmit={handleSaveDeadline}
              className="rounded-2xl bg-ivory-50 text-pine-900 p-4 border border-ivory-200 flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <div className="flex-1">
                <label
                  htmlFor="deadline"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pine-800 mb-1"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  <span>Change Draw Time</span>
                </label>
                <input
                  id="deadline"
                  type="datetime-local"
                  value={newDrawLocal}
                  onChange={(e) => setNewDrawLocal(e.target.value)}
                  className="w-full rounded-xl border border-ivory-200 bg-white px-3 py-2 text-sm text-pine-900 focus:border-pine-800 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingDeadline}
                className="rounded-xl bg-pine-800 px-4 py-2 text-sm font-semibold text-ivory-50 hover:bg-pine-700 transition cursor-pointer disabled:opacity-60"
              >
                {savingDeadline ? 'Saving...' : 'Update'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-ivory-50 text-pine-900 p-6 shadow-xl border border-ivory-200 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-pine-900">
                Ready to draw early?
              </h2>
              <p className="mt-2 text-sm text-pine-900/70">
                Lock the room right now, match all{' '}
                <strong>{stats.verifiedCount} verified</strong> friend(s) in a single
                fair cycle, and email everyone their private reveal link.
              </p>
              {stats.unverifiedCount > 0 && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-gold-100 border border-gold-500/40 px-3.5 py-2.5 text-xs text-pine-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-gold-500 mt-0.5" />
                  <span>
                    <strong>{stats.unverifiedCount} friend(s)</strong> haven&rsquo;t
                    verified their 6-digit email code yet and will be excluded if you draw
                    now.
                  </span>
                </div>
              )}
            </div>

            {confirmOpen ? (
              <div className="mt-5 rounded-2xl bg-cranberry-100 border border-cranberry-600/30 p-4">
                <p className="text-sm font-semibold text-cranberry-700 mb-3">
                  Lock &amp; email {stats.verifiedCount} friends now? This cannot be
                  undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={drawBusy}
                    onClick={handleDrawNow}
                    className="flex-1 rounded-xl bg-cranberry-600 px-4 py-2.5 text-sm font-bold text-ivory-50 hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-60"
                  >
                    {drawBusy ? 'Drawing...' : 'Yes, Lock & Draw'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    className="rounded-xl bg-white border border-ivory-200 px-4 py-2.5 text-sm font-semibold text-pine-900 hover:bg-ivory-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={stats.verifiedCount < 2 || drawBusy}
                onClick={() => setConfirmOpen(true)}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-cranberry-600 px-4 py-3.5 text-sm font-bold text-ivory-50 shadow-lg hover:bg-cranberry-700 transition cursor-pointer disabled:opacity-50"
              >
                <Gift className="h-4 w-4" />
                <span>
                  {stats.verifiedCount < 2
                    ? `Need at least 2 verified friends (${stats.verifiedCount}/2)`
                    : 'Lock & Draw Now'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Participants Table */}
      <div className="rounded-3xl bg-ivory-50 text-pine-900 shadow-xl border border-ivory-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-ivory-200 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">
            Participants ({participants.length})
          </h2>
          <span className="text-xs text-pine-900/55">
            {isDrawn ? 'Status tracker only' : 'Manage duplicates before draw'}
          </span>
        </div>

        {participants.length === 0 ? (
          <div className="p-10 text-center text-sm text-pine-900/60">
            No one has joined yet. Share your Join Link above to get started!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-ivory-100/80 text-xs uppercase tracking-wider text-pine-800/75">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Verified</th>
                  {isDrawn && (
                    <>
                      <th className="px-4 py-3">Email Sent</th>
                      <th className="px-4 py-3">Unwrapped</th>
                    </>
                  )}
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200/80">
                {participants.map((p) => (
                  <tr key={p.id} className="hover:bg-ivory-100/40">
                    <td className="px-6 py-3.5 font-semibold whitespace-nowrap">
                      {p.name}
                    </td>
                    <td className="px-4 py-3.5 text-pine-900/75 font-mono text-xs sm:text-sm">
                      {p.email}
                    </td>
                    <td className="px-4 py-3.5">
                      {p.isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-pine-100 px-2.5 py-0.5 text-xs font-semibold text-pine-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Pending OTP
                        </span>
                      )}
                    </td>
                    {isDrawn && (
                      <>
                        <td className="px-4 py-3.5 text-xs">
                          {p.isVerified ? (
                            p.emailSentAt ? (
                              <span className="font-semibold text-pine-800">Sent</span>
                            ) : (
                              <span className="font-semibold text-cranberry-600">
                                Failed
                              </span>
                            )
                          ) : (
                            <span className="text-pine-900/40">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {p.isVerified ? (
                            p.openedAt ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                <Eye className="h-3.5 w-3.5" />
                                Opened
                              </span>
                            ) : (
                              <span className="text-pine-900/50">Waiting</span>
                            )
                          ) : (
                            <span className="text-pine-900/40">—</span>
                          )}
                        </td>
                      </>
                    )}
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {!isDrawn ? (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => handleRemove(p.id, p.name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cranberry-600/25 px-2.5 py-1.5 text-xs font-semibold text-cranberry-700 hover:bg-cranberry-100 transition cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      ) : p.isVerified ? (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => handleResend(p.id, p.name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-pine-800/25 px-2.5 py-1.5 text-xs font-semibold text-pine-800 hover:bg-pine-100 transition cursor-pointer disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {busyId === p.id ? 'Sending...' : 'Resend'}
                        </button>
                      ) : (
                        <span className="text-xs text-pine-900/40">Excluded</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
