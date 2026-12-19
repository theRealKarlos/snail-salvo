import { expect, test } from '@playwright/test';

test('a shot is followed by the bot reply', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?seed=1');
  await page.screenshot({ path: info.outputPath('title.png') });
  await page.getByRole('button', { name: 'Normal' }).click();
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-team', 'player');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.screenshot({ path: info.outputPath('aiming.png') });
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-team', 'bot', { timeout: 25_000 });
  await expect(body).toHaveAttribute('data-team', 'player', { timeout: 25_000 });
  await page.screenshot({ path: info.outputPath('after-reply.png') });
  expect(errors).toEqual([]);
});
