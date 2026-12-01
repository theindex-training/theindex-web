import { expect, test, type Page } from '@playwright/test';
import { APP_URL, EMPTY_STORAGE } from '../playwright.config';
import { t } from './support/i18n';

/**
 * The holidays: from Dec 1 it snows (with a footer switch to stop it) and members are pointed to
 * the app's Advent calendar. The server decides from the Sofia date, so these journeys pick the
 * day with `?holidayDate=` (a preview, which stores nothing).
 */
const stored = (page: Page) =>
  page.evaluate(() => localStorage.getItem('holidays'));
const effects = (page: Page) =>
  page
    .getByRole('contentinfo')
    .getByRole('switch', { name: t('holidays.effects') });

test.describe('holidays', () => {
  // The holidays' own journeys start with nothing stored (see holidayStorage() in the config).
  test.use({ storageState: EMPTY_STORAGE });
  test(
    'in December it snows, members are pointed to the Advent calendar, and the snow can be stopped',
    { tag: ['@desktop', '@mobile'] },
    async ({ page }) => {
      await page.goto('/?holidayDate=2026-12-12');

      const teaser = page.getByRole('complementary', {
        name: t('holidays.advent.label'),
      });
      await expect(teaser).toContainText(t('holidays.advent.text'));
      await expect(
        teaser.getByRole('link', { name: t('holidays.advent.open') }),
      ).toHaveAttribute('href', APP_URL);

      await expect(page.getByTestId('holiday-snow')).toBeVisible();
      // A snowdrift lies on the footer.
      await expect(page.getByTestId('holiday-snowdrift')).toBeVisible();
      await expect(effects(page)).toBeChecked();
      await effects(page).uncheck();
      await expect(page.getByTestId('holiday-snow')).toBeHidden();
      await expect(page.getByTestId('holiday-snowdrift')).toBeHidden();
      // A preview stores nothing.
      expect(await stored(page)).toBeNull();
    },
  );

  test(
    'outside December nothing shows, and a preview leaves the holidays’ storage alone',
    { tag: '@desktop' },
    async ({ page }) => {
      await page.addInitScript(() => {
        if (!sessionStorage.getItem('seeded')) {
          localStorage.setItem(
            'holidays',
            JSON.stringify({ season: 2026, effects: false }),
          );
          sessionStorage.setItem('seeded', '1');
        }
      });
      await page.goto('/?holidayDate=2027-01-11');

      await expect(
        page.getByRole('heading', { level: 1, name: t('home.heading') }),
      ).toBeVisible();
      await expect(page.getByTestId('advent-teaser')).toHaveCount(0);
      await expect(page.getByTestId('holiday-snow')).toHaveCount(0);
      await expect(page.getByTestId('holiday-snowdrift')).toHaveCount(0);
      await expect(page.getByTestId('santa-sleigh')).toHaveCount(0);
      await expect(effects(page)).toHaveCount(0);
      // A preview never deletes the visitor's choice (the cleanup itself is unit-tested).
      expect(await stored(page)).toBe(
        JSON.stringify({ season: 2026, effects: false }),
      );
    },
  );

  test(
    'over Christmas the logo wears a hat and lights hang along the header, until the effects are off',
    { tag: ['@desktop', '@mobile'] },
    async ({ page }) => {
      await page.goto('/?holidayDate=2026-12-22');

      const banner = page.getByRole('banner');
      await expect(banner.getByTestId('brand-santa-hat')).toBeVisible();
      await expect(banner.getByTestId('holiday-lights')).toBeVisible();

      await effects(page).uncheck();
      await expect(banner.getByTestId('brand-santa-hat')).toBeHidden();
      await expect(banner.getByTestId('holiday-lights')).toBeHidden();
    },
  );

  test(
    'before Christmas there is no hat',
    { tag: '@desktop' },
    async ({ page }) => {
      await page.goto('/?holidayDate=2026-12-19');
      await expect(page.getByTestId('holiday-snow')).toBeVisible();
      await expect(page.getByTestId('brand-santa-hat')).toHaveCount(0);
    },
  );

  test(
    'at New Year the logo sparkles, and from Jan 1 the сурвачка greets with its wish',
    { tag: ['@desktop', '@mobile'] },
    async ({ page }) => {
      await page.goto('/?holidayDate=2026-12-31');
      await expect(
        page.getByRole('banner').getByTestId('brand-sparkle').first(),
      ).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await page.goto('/?holidayDate=2027-01-01');
      const wish = page.getByRole('dialog', {
        name: t('holidays.newYear.title'),
      });
      await expect(wish).toBeVisible();
      await expect(wish).toContainText('Сурва, сурва година,');
      await wish
        .getByRole('button', { name: t('holidays.newYear.thanks') })
        .click();
      await expect(wish).toBeHidden();

      await page
        .getByRole('banner')
        .getByRole('button', { name: t('holidays.newYear.open') })
        .click();
      await expect(wish).toBeVisible();
    },
  );

  test(
    'over Christmas Santa’s sleigh flies across the top',
    { tag: '@desktop' },
    async ({ page }) => {
      await page.goto('/?holidayDate=2026-12-22');
      await expect(page.getByTestId('santa-sleigh')).toBeVisible({
        timeout: 8000,
      });
      // Not before Christmas.
      await page.goto('/?holidayDate=2026-12-19');
      await page.waitForTimeout(3500);
      await expect(page.getByTestId('santa-sleigh')).toHaveCount(0);
    },
  );
});
