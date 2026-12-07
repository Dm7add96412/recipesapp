import { test, expect } from '@playwright/test';

const ADMIN = { email: 'admin@example.com', password: 'correct-horse-battery' };

test.describe.configure({ mode: 'serial' });

test('admin creates a recipe and a visitor finds it with filters', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/recipes/new');
  await page.getByLabel('Title (EN)').fill('Berry quark');
  await page.getByLabel('Title (FI)').fill('Marjarahka');
  await page.getByLabel('Servings').fill('1');
  await page.getByLabel('Total time (min)').fill('5');
  await page.getByRole('checkbox', { name: 'Sweet', exact: true }).click();
  await page.getByRole('button', { name: 'Add ingredient' }).click();
  await page.getByPlaceholder('Search ingredients').fill('musti');
  await page.getByRole('button', { name: /blueberry|mustikka/i }).first().click();
  await page.getByLabel('Amount').fill('100');
  await page.getByRole('checkbox', { name: 'g', exact: true }).click();
  await page.getByRole('button', { name: 'Add step' }).click();
  await page.getByLabel('Steps (EN)').fill('Mix everything.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/recipes\/berry-quark$/);
  await expect(page.getByText('Berry quark').first()).toBeVisible();

  await page.getByRole('button', { name: /sign out/i }).click();
  await expect(page.getByRole('button', { name: /sign out/i })).toHaveCount(0);
  await page.goto('/?noCooking=1&kcalMax=300');
  await expect(page.getByText('Berry quark')).toBeVisible();
  await page.goto('/?kcalMin=1000');
  await expect(page.getByText('No recipes match these filters.')).toBeVisible();
  await page.goto('/?noCooking=1&kcalMax=300');
  await page.getByRole('radio', { name: 'FI' }).click();
  await expect(page.getByText('Marjarahka')).toBeVisible();
});

test('a viewed recipe opens offline', async ({ page, context }) => {
  await page.goto('/recipes/berry-quark');
  await expect(page.getByText(/Berry quark|Marjarahka/).first()).toBeVisible();
  // First visit installs the service worker; reload once so it controls the page and caches the recipe.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect(page.getByText(/Berry quark|Marjarahka/).first()).toBeVisible();
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Berry quark|Marjarahka/).first()).toBeVisible();
  await expect(page.getByText(/blueberry|mustikka/i).first()).toBeVisible();
  await page.getByRole('tab', { name: /steps|työvaiheet/i }).click();
  await expect(page.getByText('Mix everything.')).toBeVisible();
});
