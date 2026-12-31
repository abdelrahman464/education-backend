import { addedDurationSec } from './usage-duration';

describe('addedDurationSec', () => {
  const start = new Date('2026-12-27T10:00:00.000Z');

  it('counts elapsed seconds inside the heartbeat window', () => {
    const now = new Date(start.getTime() + 12_400);
    expect(addedDurationSec(start, now)).toBe(12);
  });

  it('ignores gaps longer than the allowed window', () => {
    const now = new Date(start.getTime() + 45_000);
    expect(addedDurationSec(start, now)).toBe(0);
  });

  it('ignores clock going backwards', () => {
    const now = new Date(start.getTime() - 1000);
    expect(addedDurationSec(start, now)).toBe(0);
  });
});
