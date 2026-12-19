import { describe, expect, it } from 'vitest';
import { createSecretSantaPairs } from '@/lib/matching';

describe('createSecretSantaPairs', () => {
  it('throws when fewer than 2 participants are given', () => {
    expect(() => createSecretSantaPairs([])).toThrow();
    expect(() => createSecretSantaPairs([{ id: 'only-one' }])).toThrow();
  });

  it('throws on duplicate participant IDs', () => {
    expect(() =>
      createSecretSantaPairs([{ id: 'a' }, { id: 'a' }])
    ).toThrow();
  });

  it('swaps cleanly for 2 participants', () => {
    const pairs = createSecretSantaPairs([{ id: 'a' }, { id: 'b' }]);
    expect(pairs).toHaveLength(2);
    const map = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
    expect(map.get('a')).toBe('b');
    expect(map.get('b')).toBe('a');
  });

  it('guarantees a valid single-cycle derangement with no 2-loops for n >= 3', () => {
    for (let n = 3; n <= 30; n++) {
      const members = Array.from({ length: n }, (_, i) => ({ id: `user-${i}` }));
      for (let trial = 0; trial < 20; trial++) {
        const pairs = createSecretSantaPairs(members);
        expect(pairs).toHaveLength(n);

        const givers = new Set(pairs.map((p) => p.giverId));
        const receivers = new Set(pairs.map((p) => p.receiverId));
        expect(givers.size).toBe(n);
        expect(receivers.size).toBe(n);

        const nextMap = new Map<string, string>();
        for (const pair of pairs) {
          expect(pair.giverId).not.toBe(pair.receiverId);
          nextMap.set(pair.giverId, pair.receiverId);
        }

        // Verify no 2-person loops and full single cycle coverage
        let cursor = members[0].id;
        const visited = new Set<string>();
        for (let step = 0; step < n; step++) {
          expect(visited.has(cursor)).toBe(false);
          visited.add(cursor);
          const target = nextMap.get(cursor)!;
          expect(nextMap.get(target)).not.toBe(cursor);
          cursor = target;
        }
        expect(cursor).toBe(members[0].id);
        expect(visited.size).toBe(n);
      }
    }
  });
});
