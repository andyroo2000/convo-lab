import { test, expect, type Locator, type Page } from '@playwright/test';

import { expectMatchingChatType } from './fixtures/chatTypography';
import { checks, nara, openLesson, toieba, workbook } from './fixtures/learnChat';

test.use({ serviceWorkers: 'block' });

const nav = (page: Page) => page.getByRole('navigation', { name: 'Lesson navigation' });
const field = (page: Page) => page.getByRole('textbox', { name: 'Your reply' });
const action = (page: Page, name: string) => nav(page).getByRole('button', { name, exact: true });
const current = (page: Page) => page.locator('#learn-current-step');
const heading = (page: Page, index: number) =>
  page.getByRole('heading', { name: checks[index].teaching.title, exact: true });

async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled' });
}

async function checkLayout(page: Page) {
  const header = nav(page);
  await expect(header).toBeInViewport({ ratio: 1 });
  await expect(header.getByRole('link', { name: 'Back to chapter' })).toBeInViewport({ ratio: 1 });
  await expect(header.getByLabel('Lesson options')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.learn-sidebar, .learn-mobile-contents')).toHaveCount(0);
  await expect(page.getByTestId('mobile-learning-dock')).toBeHidden();
  await expect(field(page)).toBeInViewport({ ratio: 1 });
  const { width, height } = page.viewportSize()!;
  const bar = (await page.locator('.journal-topbar').boundingBox())!;
  const pinned = (await header.boundingBox())!;
  expect(pinned.y).toBeCloseTo(bar.y + bar.height, 0);
  const composer = (await page.locator('.practice-composer').boundingBox())!;
  expect(composer.width).toBe(width);
  expect(composer.y + composer.height).toBeCloseTo(height, 0);
  expect((await field(page).boundingBox())!.width).toBeLessThan(931);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  return pinned;
}

async function checkConversation(page: Page) {
  const header = nav(page);
  await expect(header).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const origin = await checkLayout(page);
  await page.evaluate(() => window.scrollTo({ top: 180, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  expect(await header.boundingBox()).toEqual(origin);
  const jump = page.getByRole('button', { name: 'Latest message' });
  await expect(jump).toBeInViewport({ ratio: 1 });
  await jump.click();
  await expect(jump).toBeHidden();
  await expect(field(page)).toHaveValue('');
  const question = 'Can I use a longer phrase?';
  await field(page).fill(question);
  await field(page).press('Enter');
  await expect(page.getByRole('article').getByText(question, { exact: true })).toBeVisible();
  const last = page.getByText('Yes, you can also use a longer noun phrase.');
  await expect(field(page)).toHaveValue('');
  await expect(action(page, 'Next explanation')).toBeEnabled();
  await checkAboveDock(page, last);
  await expectMatchingChatType(page, last);
  expect(await checkLayout(page)).toEqual(origin);
  await capture(page, 'conversation');
}

const answers = [
  '郵便局に行きます',
  '頭が痛いなら、少し休んだ',
  'めがね',
  'グエンさんなら、食堂にいた',
  'コンビニなら、ありますよ。',
  '日曜日なら、行ける',
  'ケーキなら、駅前のお店がおすすめだよ。',
];

async function checkAboveDock(page: Page, response: Locator) {
  await expect(response).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const text = (await response.boundingBox())!;
      const dock = (await page.locator('.practice-dock').boundingBox())!;
      return text.y + text.height <= dock.y;
    })
    .toBe(true);
}

async function checkPromptPosition(page: Page, prompt: Locator) {
  const header = (await nav(page).boundingBox())!;
  await expect
    .poll(async () => (await prompt.boundingBox())!.y)
    .toBeGreaterThanOrEqual(header.y + header.height);
}

async function checkNotes(page: Page, index: number) {
  const bubble = page.locator('.practice-row--tutor .practice-bubble').filter({
    has: heading(page, index),
  });
  await expect(bubble).toHaveCSS('background-color', 'rgb(229, 239, 252)');
  await expect(bubble).toContainText(checks[index].teaching.explanation);
  await expect(bubble.locator('.practice-example')).toContainText(
    checks[index].teaching.example.english
  );
}

async function checkHandoff(page: Page) {
  const next = action(page, 'Next explanation');
  const bridge = page.getByText('Nice, let’s take a look at the next point.', { exact: true });
  await next.click();
  await checkAboveDock(page, page.locator('[data-practice-dots]'));
  await expect(bridge).toHaveCount(0);
  await expect(next).toBeDisabled();
  await expect(page.getByText(/That sounds natural/)).toBeVisible();
  await expect(bridge).toBeVisible();
  await checkAboveDock(page, current(page).locator('[data-practice-dots]'));
  await expect(heading(page, 1)).toHaveCount(0);
  await expect(heading(page, 1)).toBeVisible();
  await checkNotes(page, 1);
  await expect(
    current(page)
      .locator('[data-practice-incoming]')
      .filter({ has: heading(page, 1) })
  ).toHaveCount(0);
  await checkAboveDock(page, heading(page, 1));
  await checkPromptPosition(page, heading(page, 1));
  await capture(page, 'next-point');
  await expect(next).toBeEnabled();
  await expect(current(page)).toContainText(checks[1].prompt);
  await checkPromptPosition(page, heading(page, 1));
  await checkNotes(page, 0);
  await expect(bridge).toHaveCount(1);
  await expect(page.getByText('札幌といえば、家族旅行を思い出す。')).toBeVisible();
  await expect(page.getByText(/That sounds natural/)).toBeVisible();
}

async function checkOptions(page: Page) {
  const options = nav(page).getByLabel('Lesson options');
  await options.click();
  const reference = page.getByRole('button', { name: 'Quick reference' });
  await expect(reference).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Go to workbook' })).toBeHidden();
  await capture(page, 'options');
  await reference.click();
  const dialog = page.getByRole('dialog', { name: 'Quick reference' });
  await expect(dialog).toContainText(toieba.reference);
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await capture(page, 'reference');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(options).toBeFocused();
}

async function answerWorkbook(page: Page, index: number) {
  await expect(page.getByText(workbook[index].source, { exact: true })).toBeVisible();
  const next = action(page, index === workbook.length - 1 ? 'Finish set' : 'Next question');
  await expect(next).toBeDisabled();
  await checkPromptPosition(page, current(page).locator('.practice-bubble'));
  await field(page).fill(answers[index]);
  const send = page.getByRole('button', { name: 'Send', exact: true });
  await expect(send).toBeInViewport({ ratio: 1 });
  if (!index) await capture(page, 'workbook');
  await send.click();
  await expect(page.locator('.learn-transcript').getByLabel('Your annotated answer')).toBeVisible();
  await expect(field(page)).toHaveValue('');
  await expect(next).toBeEnabled();
  if (index === 0) {
    await expect(page.getByRole('status').filter({ hasText: 'Correct' })).toHaveCount(0);
    await checkAboveDock(
      page,
      page.getByText('You have the right idea. Try changing the verb ending.')
    );
    await expect(page.getByRole('button', { name: 'Latest message' })).toBeHidden();
    await capture(page, 'feedback');
    await page.getByRole('button', { name: 'Correction: 郵便局に行きます' }).hover();
    const note = page.getByRole('dialog', { name: 'Correction' });
    await expect(note).toContainText('Use the plain form before なら.');
    await expect(note).toBeInViewport({ ratio: 1 });
    await capture(page, 'correction');
    await page.keyboard.press('Escape');
  }
  await next.click();
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test.describe('Learn chat at ' + viewport.width + 'px', () => {
    test.use({ viewport });

    test('keeps the current explanation and composer reachable through a long conversation', async ({
      page,
    }) => {
      await openLesson(page, toieba, true);
      await checkConversation(page);
    });

    test('keeps earlier exchanges through both typing pauses and the next tutor explanation', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' });
      await openLesson(page, toieba, true);
      await checkNotes(page, 0);
      await checkHandoff(page);
    });

    test('steps through all four explanations and finishes without a workbook', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openLesson(page, toieba);
      await checkLayout(page);
      await expect(page.getByText(checks[0].prompt, { exact: true })).toBeVisible();
      await capture(page, 'explanation');
      await checkOptions(page);
      for (const [index, step] of checks.entries()) {
        await expect(page.getByRole('heading', { name: step.teaching.title })).toBeVisible();
        await expect(nav(page).getByRole('heading')).toContainText(
          index + 1 + ' / ' + checks.length
        );
        await action(
          page,
          index === checks.length - 1 ? 'Finish lesson' : 'Next explanation'
        ).click();
      }
      await expect(
        page.getByRole('heading', { name: 'You’ve finished this lesson.' })
      ).toBeVisible();
      for (const [index] of checks.entries()) await expect(heading(page, index)).toBeVisible();
      await expect(page.locator('[data-practice-dots]')).toHaveCount(0);
      await page.getByRole('button', { name: 'Review explanations' }).click();
      await expect(current(page)).toContainText(checks[0].teaching.title);
      await nav(page).getByRole('link', { name: 'Back to chapter' }).click();
      await expect(page).toHaveURL(/\/app\/learn$/);
    });

    test('resumes at the workbook and requires an answer to advance or finish', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openLesson(page, nara);
      await action(page, 'Start workbook').click();
      for (const index of workbook.keys()) await answerWorkbook(page, index);
      await expect(page.getByRole('heading', { name: 'You’ve finished this set.' })).toBeVisible();
      await expect(page.getByLabel('Your annotated answer')).toHaveCount(workbook.length);
      await expect(
        page.getByRole('button', { name: 'Correction: 郵便局に行きます' })
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Review explanations' })).toBeInViewport({
        ratio: 1,
      });
      await capture(page, 'complete');
    });
  });
}

test('leaves the reader in control when they scroll back during a point change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openLesson(page, toieba, true);
  const next = action(page, 'Next explanation');
  await next.click();
  await checkAboveDock(page, page.locator('[data-practice-dots]'));
  await page.keyboard.press('Home');
  await expect(heading(page, 0)).toBeInViewport();
  await expect(next).toBeEnabled({ timeout: 12000 });
  await expect(heading(page, 0)).toBeInViewport();
  await expect(heading(page, 1)).not.toBeInViewport();
  await page.getByRole('button', { name: 'Latest message' }).click();
  await checkAboveDock(page, current(page).getByText(checks[1].prompt, { exact: true }));
});

test('keeps lesson options above the dock in landscape and preserves a reply for retry', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await openLesson(page, toieba, true);
  const reply = field(page);
  const text = '京都といえば、何を思い出しますか。';
  await reply.fill(text);
  await nav(page).getByLabel('Lesson options').click();
  await capture(page, 'landscape-menu');
  await page.getByRole('button', { name: 'Start this lesson over' }).click();
  await page.getByRole('button', { name: 'Keep my progress' }).click();
  await expect(reply).toHaveValue(text);
  await page.route(
    '**/api/learn/sessions/*/turn',
    (route) => route.fulfill({ status: 503, json: { message: 'Please try again.' } }),
    { times: 1 }
  );
  await reply.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Please try again.');
  await expect(reply).toHaveValue(text);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('article').getByText(text, { exact: true })).toHaveCount(1);
  await expect(reply).toHaveValue('');
  await expect(page.getByRole('alert')).toBeHidden();
});

async function delayChatFont(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  let release!: () => void;
  const delay = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/fonts/Inter-Variable.woff2?delayed', async (route) => {
    await delay;
    await route.continue();
  });
  // A wider local face makes the final tutor reply wrap after the jump.
  await page.addStyleTag({
    content: `
    @font-face { font-family: LateChat; src: url(/fonts/Inter-Variable.woff2?delayed); font-display: swap; size-adjust: 155%; }
    .learn-lesson .practice-transcript .practice-row--tutor .practice-bubble .practice-speech {
      font-family: LateChat, sans-serif;
    }
  `,
  });
  await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loading');
  return release;
}

for (const manual of [false, true]) {
  test(
    'a late font keeps the latest reply visible unless the learner scrolls away (manual=' +
      manual +
      ')',
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openLesson(page, toieba, true);
      const jump = page.getByRole('button', { name: 'Latest message' });
      await expect(jump).toBeVisible();
      const release = await delayChatFont(page);
      try {
        await jump.click();
        await expect(jump).toBeHidden();
        if (manual) {
          await page.keyboard.press('Home');
          await expect(jump).toBeVisible();
        }
      } finally {
        release();
      }
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      if (manual) await expect(jump).toBeVisible();
      else await checkAboveDock(page, page.getByText(/That sounds natural/));
    }
  );
}

test('applies saved Journal typography to both sides of the lesson', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'convolab:journal:typography:v1',
      JSON.stringify({ font: 'sans', size: 18 })
    )
  );
  await openLesson(page, toieba, true);
  const tutor = page.getByText('Yes, try pairing Sapporo with something it makes you think of.');
  const notes = current(page)
    .locator('.practice-row--tutor .practice-bubble')
    .filter({
      has: heading(page, 0),
    });
  const learner = page.locator('.practice-row--learner .practice-answer').last();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expectMatchingChatType(page, tutor);
    await expect(learner).toHaveCSS('font-family', /^system-ui/);
    await expect(tutor).toHaveCSS('font-family', /^"Crimson Pro", system-ui/);
    await expect(tutor).toHaveCSS('font-size', '18px');
    await expect(notes.locator('.practice-speech')).toHaveCSS('font-size', '18px');
    await expect(notes.locator('.practice-japanese')).toHaveCSS('font-size', '18px');
    await expect(notes.locator('.practice-translation')).toHaveCSS('font-size', '18px');
  }
});

test('asks before leaving an unsent workbook follow-up and keeps it if saving fails', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLesson(page, nara);
  await action(page, 'Start workbook').click();
  await field(page).fill(answers[0]);
  await field(page).press('Enter');
  const next = action(page, 'Next question');
  await expect(next).toBeEnabled();
  await expect(page.locator('.learn-transcript[aria-live="polite"]')).toContainText(
    'You have the right idea.'
  );
  const draft = 'Why use the plain form?';
  await field(page).fill(draft);
  await next.click();
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue(draft);
  await page.route(
    '**/api/learn/sessions/*/turn',
    (route) => route.fulfill({ status: 503, json: { message: 'Could not save.' } }),
    { times: 1 }
  );
  await next.click();
  const discard = page.getByRole('button', { name: 'Discard reply' });
  await discard.click();
  await expect(page.getByRole('alert')).toContainText('Could not save.');
  await expect(field(page)).toHaveValue(draft);
  await next.click();
  await discard.click();
  await expect(page.getByText('Workbook question 2 of 7')).toBeVisible();
  await expect(field(page)).toHaveValue('');
});
