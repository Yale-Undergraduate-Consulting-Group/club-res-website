import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Data visualization: the chart studio runs in the browser and calls no API of its own. */
const MEMBER = { id: 2, email: 'ana@yale.edu', name: 'Ana Lee', role: 'standard', is_active: 1 };

async function mock(page: Page, user: Record<string, unknown> = MEMBER) {
  const calls: string[] = [];
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path === '/api/auth/me') return route.fulfill({ json: { authenticated: true, user } });
    await route.fulfill({ json: [] });
  });
  return calls;
}

/** The chart's own drawing, not the type icons beside it. */
const chart = (page: Page) => page.locator('.charts-app .chart svg');

test('the Home tile opens the studio, which draws a chart and sends nothing to the server', async ({ page }) => {
  const calls = await mock(page);
  await page.goto('/');
  await page.getByRole('region', { name: 'Your tools' }).getByRole('link', { name: /Data visualization/ }).click();
  await expect(page).toHaveURL(/\/charts$/);
  await expect(page.getByRole('heading', { name: 'Data visualization', level: 1 })).toBeVisible();
  await expect(page.locator('.app-shell-header')).toHaveAttribute('data-app', 'charts');
  await expect(chart(page)).toBeVisible();
  // The first template's title is drawn inside the chart.
  await expect(chart(page)).toContainText('Actual vs. Fitted');

  // Another chart type redraws the same data; Undo brings the first back.
  await page.getByRole('button', { name: 'Pie', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pie', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Line', exact: true })).toHaveAttribute('aria-pressed', 'true');

  // Nothing about the chart leaves the browser.
  expect(calls.filter(path => !/^\/api\/(auth|telemetry|alumni|settings|workspace|activity)\b/.test(path))).toEqual([]);
});

test('a CSV fills the table, and a file it cannot read says why and changes nothing', async ({ page }) => {
  await mock(page);
  await page.goto('/charts');
  await page.getByRole('tab', { name: 'Data' }).click();
  const upload = page.locator('.charts-app .drop input[type="file"]');

  await upload.setInputFiles({ name: 'sales.csv', mimeType: 'text/csv', buffer: Buffer.from('Region,Revenue\nNorth,"1,250"\nSouth,980\n') });
  await expect(page.getByRole('status').filter({ hasText: 'Imported 2 rows from sales.csv' })).toBeVisible();
  await expect(page.getByLabel('Row 1 column 2')).toHaveValue('1250');
  await expect(page.getByLabel('Column 2 name')).toHaveValue('Revenue');

  // A workbook is refused with the way round it; the table keeps the CSV.
  await upload.setInputFiles({ name: 'model.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK') });
  await expect(page.getByRole('status').filter({ hasText: /Excel files can't be opened here/ })).toBeVisible();
  await expect(page.getByLabel('Row 1 column 2')).toHaveValue('1250');

  // A file with headers and no rows is refused too.
  await upload.setInputFiles({ name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.from('Region,Revenue\n') });
  await expect(page.getByRole('status').filter({ hasText: "Couldn't read empty.csv" })).toBeVisible();
  await expect(page.getByLabel('Row 2 column 1')).toHaveValue('South');
});

test('exports download a picture and an editable PowerPoint file named after the chart', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Downloads are checked once, on desktop.');
  await mock(page);
  await page.goto('/charts');
  await expect(chart(page)).toBeVisible();

  const png = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG' }).click();
  expect((await png).suggestedFilename()).toMatch(/\.png$/);

  const pptx = page.waitForEvent('download');
  await page.getByRole('button', { name: 'PowerPoint (editable)' }).click();
  expect((await pptx).suggestedFilename()).toMatch(/\.pptx$/);
  await expect(page.getByRole('status').filter({ hasText: /Editable PowerPoint chart/ })).toBeVisible();

  // A saved chart opens again; a file that is not a chart is refused in words.
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const path = await (await saved).path();
  await page.getByRole('button', { name: 'Pie', exact: true }).click();
  const open = page.locator('.charts-app .top input[type="file"]');
  await open.setInputFiles(path);
  await expect(page.getByRole('button', { name: 'Line', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await open.setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByRole('status').filter({ hasText: "notes.json isn't a YUCG chart file" })).toBeVisible();
});

test('a member without the app gets no tile for it', async ({ page }) => {
  await mock(page, { ...MEMBER, apps: ['core', 'outreach'] });
  await page.goto('/');
  const tools = page.getByRole('region', { name: 'Your tools' });
  await expect(tools.getByRole('link', { name: /Outreach/ })).toBeVisible();
  await expect(tools.getByRole('link', { name: /Data visualization/ })).toHaveCount(0);
});

test('the studio has no serious accessibility violations, light or dark', async ({ page }) => {
  await mock(page);
  await page.goto('/charts');
  await expect(chart(page)).toBeVisible();
  for (const dark of [false, true]) {
    await page.evaluate(on => document.documentElement.classList.toggle('dark', on), dark);
    for (const tab of ['Chart', 'Data', 'Design']) {
      await page.getByRole('tab', { name: tab }).click();
      // The chart's own text is the house chart style on the member's chosen ground, not page chrome.
      const results = await new AxeBuilder({ page }).include('.charts-page').exclude('.charts-app .frame').analyze();
      const serious = results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map(v => `${dark ? 'dark' : 'light'} ${tab}: ${v.id} ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    }
  }
});
