const globalForScheduler = globalThis as unknown as {
  __secretSantaSchedulerStarted?: boolean;
};

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const enabled =
    Boolean(process.env.RAILWAY_ENVIRONMENT_ID) ||
    process.env.ENABLE_INTERNAL_SCHEDULER === 'true';

  if (!enabled || globalForScheduler.__secretSantaSchedulerStarted) {
    return;
  }

  globalForScheduler.__secretSantaSchedulerStarted = true;

  const rawSeconds = Number(process.env.DRAW_CHECK_INTERVAL_SECONDS ?? '300');
  const intervalSeconds =
    Number.isFinite(rawSeconds) && rawSeconds >= 15 ? Math.floor(rawSeconds) : 300;
  const intervalMs = intervalSeconds * 1000;

  let isRunning = false;

  const tick = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      const [{ runDueDraws }, { getBaseUrl }] = await Promise.all([
        import('@/lib/draw-service'),
        import('@/lib/email'),
      ]);
      const summary = await runDueDraws(getBaseUrl());
      if (summary.checked > 0) {
        console.log(
          `[scheduler] checked=${summary.checked}`,
          JSON.stringify(summary.results)
        );
      }
    } catch (err) {
      console.error('[scheduler] due-draw check failed:', err);
    } finally {
      isRunning = false;
    }
  };

  console.log(`[scheduler] auto-draw check enabled (every ${intervalSeconds}s)`);

  // One-time boot catch-up check in case a draw time passed during a restart.
  const startupTimer = setTimeout(() => {
    void tick();
  }, 10_000);
  startupTimer.unref?.();

  const intervalTimer = setInterval(() => {
    void tick();
  }, intervalMs);
  intervalTimer.unref?.();
}
