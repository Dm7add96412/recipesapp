import { test, expect } from '@playwright/test';

test.describe('desktop filter bar', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('clicking another filter closes the open one and opens the clicked one', async ({ page }) => {
    await page.goto('/');
    const filter = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });
    await filter('Calories').click();
    await expect(page.getByLabel('kcal / serving max')).toBeVisible();
    await filter('Equipment').click();
    await expect(page.getByText('Oven')).toBeVisible();
    await expect(page.getByLabel('kcal / serving max')).toHaveCount(0);
    await filter('Ingredients').click();
    await expect(page.getByLabel('Exclude')).toBeVisible();
    await expect(page.getByText('Oven')).toHaveCount(0);
  });
});
