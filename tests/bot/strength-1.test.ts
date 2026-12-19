import { expect, it } from 'vitest';
import { hardWins } from './matches';

it('hard clearly beats easy on seeds 1, 2, 3, 4, 5', { timeout: 300_000 }, () => {
  expect(hardWins([1, 2, 3, 4, 5])).toBeGreaterThanOrEqual(4);
});
