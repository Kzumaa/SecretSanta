'use client';

import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

function splitRemaining(targetMs: number) {
  const diff = Math.max(0, targetMs - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { diff, days, hours, minutes, seconds };
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function CountdownTimer({
  targetIso,
  timezone,
  onExpire,
}: {
  targetIso: string;
  timezone?: string;
  onExpire?: () => void;
}) {
  const targetMs = new Date(targetIso).getTime();
  const [remaining, setRemaining] = useState<{
    diff: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);
  const [localLabel, setLocalLabel] = useState<string>('');
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
    const update = () => {
      const next = splitRemaining(targetMs);
      setRemaining(next);
      if (next.diff === 0 && !firedRef.current) {
        firedRef.current = true;
        onExpire?.();
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetMs, onExpire]);

  useEffect(() => {
    try {
      const fmt = new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      setLocalLabel(fmt.format(new Date(targetIso)));
    } catch {
      setLocalLabel(new Date(targetIso).toUTCString());
    }
  }, [targetIso]);

  const segments = remaining
    ? [
        { label: 'Days', value: pad(remaining.days) },
        { label: 'Hours', value: pad(remaining.hours) },
        { label: 'Mins', value: pad(remaining.minutes) },
        { label: 'Secs', value: pad(remaining.seconds) },
      ]
    : [
        { label: 'Days', value: '--' },
        { label: 'Hours', value: '--' },
        { label: 'Mins', value: '--' },
        { label: 'Secs', value: '--' },
      ];

  const isDue = remaining !== null && remaining.diff === 0;

  return (
    <div className="rounded-2xl bg-pine-900/95 border border-gold-400/25 p-4 text-ivory-50">
      <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-400 mb-3">
        <Clock className="h-3.5 w-3.5" />
        <span>{isDue ? 'Draw time has arrived!' : 'Automatic draw countdown'}</span>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {segments.map((seg) => (
          <div
            key={seg.label}
            className="rounded-xl bg-pine-800/80 border border-ivory-50/10 py-2.5 text-center"
          >
            <div className="font-display text-2xl sm:text-3xl font-semibold tabular-nums text-ivory-50 leading-none">
              {seg.value}
            </div>
            <div className="mt-1 text-[10px] sm:text-[11px] uppercase tracking-wider text-ivory-100/65">
              {seg.label}
            </div>
          </div>
        ))}
      </div>
      {localLabel && (
        <p className="mt-3 text-center text-xs text-ivory-100/70">
          Scheduled for <strong className="text-ivory-50">{localLabel}</strong>
          {timezone ? <span className="opacity-70"> ({timezone})</span> : null}
        </p>
      )}
    </div>
  );
}
