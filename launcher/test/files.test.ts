import { describe, expect, it } from 'vitest';
import { inParallel } from '../src/main/install/files';

const tick = () => new Promise((done) => setTimeout(done, 5));

describe('inParallel', () => {
  it('runs every item, never more than the limit at once', async () => {
    let active = 0;
    let most = 0;
    const seen: number[] = [];
    await inParallel([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      most = Math.max(most, ++active);
      await tick();
      active -= 1;
      seen.push(item);
    });
    expect([most, seen.sort()]).toEqual([3, [1, 2, 3, 4, 5, 6, 7]]);
  });

  it('waits for work in flight before passing on a failure, and starts nothing new', async () => {
    const done: number[] = [];
    const work = inParallel([1, 2, 3, 4], 2, async (item) => {
      if (item === 1) throw new Error('broken');
      await tick();
      done.push(item);
    });
    await expect(work).rejects.toThrow('broken');
    expect(done).toEqual([2]);
  });
});
