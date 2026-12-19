import { handleSchedule } from '@vercel/schedules';
import { runDueDraws } from '@/lib/draw-service';
import { getBaseUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

export const POST = handleSchedule(async (metadata) => {
  const summary = await runDueDraws(getBaseUrl());
  console.log(
    `[schedule:${metadata.name}] execution=${metadata.executionId} checked=${summary.checked}`,
    JSON.stringify(summary.results)
  );
});
