import { test, expect, type Locator } from '@playwright/test';
import { entry, journalKeyboardFixture } from './fixtures/journalKeyboard';
import type { PracticeSession } from '../client/src/features/journal-practice/types';

const practiceId = '01arz3ndektsv4rrffq69g5fax';
function initial(): PracticeSession {
  return {
    id: practiceId,
    entryId: entry.id,
    analysisId: '01arz3ndektsv4rrffq69g5faw',
    replyRevision: 0,
    version: 1,
    busy: false,
    error: null,
    pendingText: null,
    state: {
      phase: 'topics',
      topicsReady: true,
      topicIndex: 0,
      topicIds: [],
      turns: [],
      topics: [
        {
          id: 'point-1',
          kind: 'correction',
          title: 'Past descriptions',
          reason: 'Describe how something was.',
        },
        {
          id: 'point-2',
          kind: 'optional',
          title: 'Natural phrasing',
          reason: 'An optional way to express the idea.',
        },
      ],
      lesson: {
        teaching: {
          title: 'Talking about the past',
          explanation:
            'For an い-adjective, replace the final い with かった. Add です for a polite sentence.',
          examples: [
            {
              speaker: '',
              text: 'きのうは寒[さむ]かったです。',
              translation: 'It was cold yesterday.',
            },
          ],
        },
        exercise: {
          format: 'dialogue',
          instruction: 'Tell your friend that the movie was interesting.',
          blocks: [
            {
              speaker: 'A',
              text: '映画[えいが]はどうでしたか。',
              translation: 'How was the movie?',
            },
          ],
        },
      },
    },
  };
}
function advance(session: PracticeSession, action: string, text: string) {
  session.version++;
  if (action === 'select') session.state.phase = 'explanation';
  if (action === 'ready') {
    session.state.phase = 'exercise';
    session.state.turns = [
      {
        id: 'question',
        role: 'tutor',
        kind: 'question',
        text: session.state.lesson!.exercise.instruction,
        blocks: session.state.lesson!.exercise.blocks,
        segments: [],
      },
    ];
  }
  if (action === 'answer') {
    session.state.phase = 'feedback';
    session.state.turns.push({
      id: 'answer',
      role: 'learner',
      kind: 'answer',
      text,
      blocks: [],
      segments: [
        {
          text: 'おもしろ',
          reading: 'おもしろ',
          kind: 'plain',
          suggestion: null,
          explanation: null,
          suggestionReading: null,
          explanationReading: null,
        },
        {
          text: 'いでした',
          reading: 'いでした',
          kind: 'correction',
          suggestion: 'かったです',
          suggestionReading: 'かったです',
          explanation: null,
          explanationReading: null,
        },
      ],
    });
    session.state.turns.push({
      id: 'feedback',
      role: 'tutor',
      kind: 'feedback',
      text: 'Use おもしろかったです to describe how the movie was.',
      blocks: [
        {
          speaker: '',
          text: '映画[えいが]はおもしろかったです。',
          translation: 'The movie was interesting.',
        },
      ],
      segments: [],
    });
  }
  if (action === 'next') session.state.phase = 'complete';
}

async function expectOutline(bubble: Locator, learner = false) {
  const color = learner ? 'rgb(173, 202, 158)' : 'rgb(182, 205, 229)';
  await expect(bubble).toHaveCSS('border-top-color', color);
  await expect(bubble).toHaveCSS('border-top-width', '1px');
  const tail = await bubble.evaluate((element, right) => {
    const style = getComputedStyle(element, '::before');
    return right ? style.borderRight : style.borderLeft;
  }, learner);
  expect(tail).toBe(`1px solid ${color}`);
}

test('Draft and Final use the same outlined practice invitation', async ({ page }) => {
  await journalKeyboardFixture(page);
  await page.goto(`/app/journal/${entry.id}`);
  for (const name of ['Draft', 'Final']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expectOutline(page.locator('.practice-invitation .practice-bubble'));
  }
});

for (const width of [1280, 320]) {
  test(`correct answers keep the reaction on the bubble and the next question in view at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await journalKeyboardFixture(page);
    await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
    const session = initial();
    advance(session, 'ready', '');
    const note = 'かった marks the past tense.';
    const next = 'Say that the weather was cold.';
    await page.route('**/api/journal/practice/**', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.action === 'answer') {
        session.version++;
        session.state.turns.push(
          {
            id: 'reply',
            role: 'learner',
            kind: 'answer',
            text: body.text,
            blocks: [],
            segments: [],
          },
          {
            id: 'receipt',
            role: 'tutor',
            kind: 'correct',
            text: 'いいですね！',
            reinforcement: note,
            blocks: [],
            segments: [],
          },
          { id: 'next', role: 'tutor', kind: 'question', text: next, blocks: [], segments: [] }
        );
      }
      await route.fulfill({ json: { data: session } });
    });
    await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
    const answer = page.getByRole('textbox', { name: 'Your answer' });
    await answer.fill('映画はおもしろかったです。');
    await answer.press('Enter');
    const typing = page.locator('[data-practice-dots]');
    await expect(typing).toBeVisible();
    const tutor = await page.locator('[data-practice-incoming] .practice-avatar').elementHandle();
    const chip = page.locator('#receipt');
    await expect(chip).toBeInViewport({ ratio: 1 });
    await expect(chip).toContainText('Correct');
    const followUp = page.locator('.practice-bubble').filter({ hasText: next });
    await expectOutline(followUp);
    await expect(followUp.getByText(`That’s right, ${note}`)).toBeInViewport({ ratio: 1 });
    await expect(followUp.getByText('Now try this one.')).toBeVisible();
    await expect(page.getByText(next)).toBeInViewport({ ratio: 1 });
    await expect(answer).toHaveValue('');
    await expect(page.locator('[data-practice-incoming]')).toHaveCount(0);
    expect(await tutor!.evaluate((image) => image.isConnected)).toBe(true);
    const bubble = page.locator('.practice-bubble').filter({ has: chip });
    await expectOutline(bubble, true);
    const bounds = (await bubble.boundingBox())!;
    const { x, y, height } = (await chip.boundingBox())!;
    expect(x - bounds.x).toBe(10);
    expect(height).toBe(41);
    expect(Math.abs(y + height / 2 - bounds.y - bounds.height)).toBeLessThan(1);
    expect((await followUp.boundingBox())!.y - y - height).toBeGreaterThanOrEqual(20);
    const before = await chip.textContent();
    await page.reload();
    await expect(chip).toHaveText(before!);
    await expect(followUp).toContainText(note);
    await expect(typing).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const top = (await page.locator('.journal-topbar').boundingBox())!;
    expect((await bubble.boundingBox())!.y).toBeGreaterThanOrEqual(top.y + top.height);
    await page.screenshot({
      path: `/tmp/journal-practice-reaction-${width}.png`,
      animations: 'disabled',
    });
  });
}

for (const width of [1280, 390]) {
  test(`journal practice completes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    if (width === 390) await page.emulateMedia({ reducedMotion: 'reduce' });
    await journalKeyboardFixture(page);
    await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
    const session = initial();
    await page.route(
      /\/api\/journal\/(?:entries\/[^/]+\/practice|practice\/.*)$/,
      async (route) => {
        const body = route.request().postDataJSON();
        if (body?.action) advance(session, body.action, body.text ?? '');
        await route.fulfill({ json: { data: session } });
      }
    );
    await page.goto(`/app/journal/${entry.id}`);
    await page.getByRole('button', { name: 'Choose practice topics' }).click();
    await expect(page.getByText('Optional improvement')).toBeVisible();
    await page.getByRole('checkbox', { name: /Past descriptions/ }).check();
    await page.getByRole('button', { name: 'Start practice' }).click();
    await expect(page.getByText('Talking about the past')).toBeVisible();
    await page.getByRole('button', { name: 'I understand' }).click();
    const answer = page.getByRole('textbox', { name: 'Your answer' });
    await answer.fill('おもしろいでした');
    const single = await answer.boundingBox();
    await answer.fill('一行\n二行\n三行');
    expect((await answer.boundingBox())!.height).toBeGreaterThan(single!.height);
    await answer.fill('おもしろいでした');
    await answer.press('Enter');
    await expect(page.locator('mark')).toHaveText('いでした');
    await expect(
      page.getByText('Use おもしろかったです to describe how the movie was.')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Say something else' }).click();
    await expect(page.getByRole('textbox', { name: 'Your message' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `/tmp/journal-practice-web-feedback-${width}.png`,
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Let’s move on' }).click();
    await expect(page.getByRole('heading', { name: 'Practice finished' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to Journal', exact: true }).last().click();
    await expect(page).toHaveURL(new RegExp(`/app/journal/${entry.id}$`));
  });
}
