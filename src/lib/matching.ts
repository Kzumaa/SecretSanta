import crypto from 'node:crypto';

export interface SecretSantaPair {
  giverId: string;
  receiverId: string;
}

/**
 * Generates a valid Secret Santa derangement using a cryptographically random
 * Fisher-Yates shuffle connected as a single cycle:
 *   shuffled[0] -> shuffled[1] -> ... -> shuffled[n-1] -> shuffled[0]
 *
 * Guarantees:
 * - No one draws themselves.
 * - Every participant gives exactly once and receives exactly once.
 * - No 2-person loops (A <-> B) when there are 3 or more participants.
 */
export function createSecretSantaPairs<T extends { id: string }>(
  participants: readonly T[]
): SecretSantaPair[] {
  if (participants.length < 2) {
    throw new Error('At least 2 verified participants are required to draw names.');
  }

  const ids = participants.map((p) => p.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error('Duplicate participant IDs detected.');
  }

  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const pairs: SecretSantaPair[] = [];
  for (let i = 0; i < shuffled.length; i++) {
    pairs.push({
      giverId: shuffled[i],
      receiverId: shuffled[(i + 1) % shuffled.length],
    });
  }

  return pairs;
}
