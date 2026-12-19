import { expect, it } from 'vitest';
import { hardWins } from './matches';

it('hard clearly beats easy on seeds 6, 7, 8, 9, 10', { timeout: 300_000 }, () => {
  expect(hardWins([6, 7, 8, 9, 10])).toBeGreaterThanOrEqual(4);
});
