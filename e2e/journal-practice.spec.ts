import { test, expect, type Locator, type Page } from '@playwright/test';

import type { PracticeSession } from '../client/src/features/journal-practice/types';

import { analysis, entry, journalKeyboardFixture } from './fixtures/journalKeyboard';

import { expectMatchingChatType } from './fixtures/chatTypography';

const practiceId = '01arz3ndektsv4rrffq69g5fax';
test.use({ serviceWorkers: 'block' });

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
  if (action === 'select') {
    session.state.topicIds = ['point-1'];
    session.state.phase = 'explanation';
  }
  if (action === 'ready') {
    if (!session.state.topicIds.length) session.state.topicIds = ['point-1'];
    session.state.phase = 'exercise';
    session.state.turns = [
      {
        id: 'question-0',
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
  if (action === 'finish') session.state.phase = 'complete';
  if (action === 'restart') Object.assign(session, initial(), { version: session.version });
}

async function askTutor(page: Page) {
  await page.getByLabel('Practice options').click();
  await page.getByRole('button', { name: 'Ask your tutor' }).click();
}

async function checkExerciseBar(page: Page) {
  const answer = page.getByRole('textbox', { name: 'Your answer' });
  await expect(answer).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.practice-dock .practice-actions')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Say something else' })).toBeHidden();
  await expect(page.locator('.practice-bubble textarea')).toHaveCount(0);
  await expect(page.getByText('Submit answer', { exact: true })).toHaveCount(0);
  const dock = page.locator('.practice-dock');
  await expect(dock).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const rect = (await dock.boundingBox())!;
      return Math.abs(page.viewportSize()!.height - rect.y - rect.height);
    })
    .toBeLessThan(2);
  return answer;
}

async function checkFollowUpDraft(page: Page) {
  const ask = page.getByLabel('Practice options');
  const next = page.getByRole('button', { name: 'Finish practice' });
  const close = page.getByRole('button', { name: 'Cancel message' });
  const field = page.getByRole('textbox', { name: 'Message your tutor' });
  await expect(next).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toBeEditable();
  await askTutor(page);
  await expect(field).toBeFocused();
  await expect(ask).toBeHidden();
  await expect(next).toBeDisabled();
  await field.fill('どうしてですか？');
  await close.click();
  await expect(field).toBeHidden();
  await askTutor(page);
  await expect(field).toHaveValue('どうしてですか？');
  await close.click();
  await expect(next).toBeVisible();
}

async function checkKeyboardInset(page: Page) {
  // Mobile browsers can shrink just the visual viewport when the keyboard opens.
  const height = page.viewportSize()!.height - 260;
  await page.evaluate((value) => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { configurable: true, value });
    viewport.dispatchEvent(new Event('resize'));
  }, height);
  const dock = page.locator('.practice-dock');
  const translation = page.getByText('The movie was interesting.', { exact: true });
  await expect
    .poll(async () => {
      const bar = (await dock.boundingBox())!;
      const text = (await translation.boundingBox())!;
      return Math.round(bar.y + bar.height) === height && text.y + text.height <= bar.y;
    })
    .toBe(true);
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Reflect.deleteProperty(viewport, 'height');
    viewport.dispatchEvent(new Event('resize'));
  });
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
  await page.route(`**/api/journal/entries/${entry.id}/practice`, (route) =>
    route.fulfill({ json: { data: initial() } })
  );
  await page.goto(`/app/journal/${entry.id}`);
  for (const name of ['Draft', 'Final']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expectOutline(page.locator('.practice-invitation .practice-bubble'));
  }
});

async function checkPendingMessage(page: Page, reply: Locator) {
  await expect(page.locator('[data-practice-dots]')).toBeInViewport();
  await expect(reply).toHaveCount(1);
  await expect(page.getByLabel('Practice options')).toBeHidden();
  await expect(page.getByRole('textbox')).toBeFocused();
  await expect(page.getByRole('textbox')).not.toBeEditable();
}

test('a follow-up stays visible once while waiting and returns to the answer field', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 640 });
  await journalKeyboardFixture(page);
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  const session = initial();
  advance(session, 'ready', '');
  advance(session, 'answer', 'おもしろいでした');
  const message = 'どうしてですか？';
  const explanation = 'かった replaces the final い.';
  const calls: string[] = [];
  let resume!: () => void;
  const ready = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route('**/api/journal/practice/**', async (route) => {
    const request = route.request();
    if (request.method() === 'POST') {
      const body = request.postDataJSON();
      calls.push(body.action);
      session.version++;
      session.busy = true;
      session.pendingText = body.text;
    }
    if (request.url().includes('/events?')) {
      await ready;
      session.version++;
      session.busy = false;
      session.pendingText = null;
      session.state.turns.push(
        {
          id: 'message',
          role: 'learner',
          kind: 'message',
          text: message,
          blocks: [],
          segments: [],
        },
        { id: 'info', role: 'tutor', kind: 'feedback', text: explanation, blocks: [], segments: [] }
      );
      await route.fulfill({ contentType: 'text/event-stream', body: 'data: changed\n\n' });
      return;
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
  await askTutor(page);
  await page.getByRole('textbox', { name: 'Message your tutor' }).fill(message);
  await checkKeyboardInset(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  const reply = page.locator('.practice-row--learner').filter({ hasText: message });
  try {
    await checkPendingMessage(page, reply);
  } finally {
    resume();
  }
  await expect(page.getByText(explanation)).toBeInViewport();
  await expect(reply).toHaveCount(1);
  const answer = page.getByRole('textbox', { name: 'Your answer' });
  await expect(answer).toBeEditable();
  await expect(answer).toBeFocused();
  await expect(page.locator('[data-practice-dots]')).toHaveCount(0);
  expect(calls).toEqual(['message']);
  await askTutor(page);
  await expect(page.getByRole('textbox', { name: 'Message your tutor' })).toHaveValue('');
});

test('Japanese conversion in the answer bar confirms a candidate before Enter sends', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 640 });
  await journalKeyboardFixture(page);
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'built-in'));
  const session = initial();
  advance(session, 'ready', '');
  const submissions: string[] = [];
  await page.route('**/api/journal/practice/**', async (route) => {
    const body = route.request().postDataJSON();
    if (body?.action === 'answer') {
      submissions.push(body.text);
      advance(session, 'answer', body.text);
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
  const field = await checkExerciseBar(page);
  await expect(field).toBeEditable({ timeout: 60000 });
  await field.pressSequentially('amegafuru.', { delay: 40 });
  await expect(field).toHaveValue('あめがふる。');
  const choices = page.locator('.journal-kanji-candidates:visible');
  await expect(choices.getByRole('button', { name: '雨が降る。', exact: true })).toBeInViewport({
    timeout: 20000,
  });
  await field.press('Space');
  await expect(page.locator('.composition-section.current')).toBeVisible();
  await field.press('Enter');
  await expect(field).not.toHaveClass(/composing/);
  await expect(field).toHaveValue('雨が降る。');
  expect(submissions).toEqual([]);
  await field.press('Enter');
  await expect.poll(() => submissions).toEqual(['雨が降る。']);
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
    session.state.topicIds = ['point-1', 'point-2'];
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
    const answer = await checkExerciseBar(page);
    const advancePoint = page.getByRole('button', { name: 'Next point' });
    await expect(advancePoint).toBeDisabled();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `/tmp/journal-practice-start-${width}.png` });
    if (width === 320) {
      const section = (await page.locator('.workspace-single').boundingBox())!;
      const contents = (await page
        .getByRole('button', { name: 'Contents', exact: true })
        .boundingBox())!;
      const account = (await page
        .getByRole('button', { name: 'Account menu', exact: true })
        .boundingBox())!;
      expect(contents.x - section.x - section.width).toBeGreaterThanOrEqual(4);
      expect(contents.x + contents.width).toBeLessThanOrEqual(account.x);
    }
    const send = page.getByRole('button', { name: 'Send answer' });
    await expect(send).toBeHidden();
    await answer.fill('　 ');
    await expect(send).toBeHidden();
    await answer.fill('映画はおもしろかったです。');
    await expect(send).toBeInViewport({ ratio: 1 });
    await answer.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
    await expect(answer).toHaveValue('映画はおもしろかったです。');
    const originalField = await answer.elementHandle();
    await send.click();
    const typing = page.locator('[data-practice-dots]');
    await expect(typing).toBeVisible();
    await expect(answer).toBeFocused();
    await expect(answer).not.toBeEditable();
    const tutor = await page.locator('[data-practice-incoming] .practice-avatar').elementHandle();
    const chip = page.locator('#receipt');
    await expect(chip).toBeInViewport({ ratio: 1 });
    await expect(chip).toContainText('Correct');
    await expect(advancePoint).toBeDisabled();
    const followUp = page.locator('.practice-bubble').filter({ hasText: next });
    await expectOutline(followUp);
    await expect(followUp.getByText(`That’s right, ${note}`)).toBeInViewport({ ratio: 1 });
    await expect(followUp.getByText('Now try this one.')).toBeVisible();
    await expect(page.getByText(next)).toBeInViewport({ ratio: 1 });
    await expectMatchingChatType(page, page.getByText(next));
    await expectMatchingChatType(page, followUp.getByText(`That’s right, ${note}`));
    await expect(answer).toHaveValue('');
    await checkExerciseBar(page);
    await expect(send).toBeHidden();
    await expect(advancePoint).toBeEnabled();
    await expect(answer).toBeEditable();
    await expect(answer).toBeFocused();
    expect(await originalField!.evaluate((node) => node === document.activeElement)).toBe(true);
    await page.keyboard.type('Next reply');
    await expect(answer).toHaveValue('Next reply');
    await answer.fill('');
    await expect(page.locator('[data-practice-incoming]')).toHaveCount(0);
    expect(await tutor!.evaluate((image) => image.isConnected)).toBe(true);
    const bubble = page.locator('.practice-bubble').filter({ has: chip });
    await expectOutline(bubble, true);
    const bounds = (await bubble.boundingBox())!;
    const column = (await page.locator('.practice-transcript').boundingBox())!;
    const tutorBounds = (await followUp.boundingBox())!;
    expect(bounds.x - column.x).toBeGreaterThan(column.width * 0.05);
    expect(column.x + column.width - tutorBounds.x - tutorBounds.width).toBeGreaterThan(
      column.width * 0.05
    );
    if (width === 1280) expect(bounds.width).toBeLessThan(column.width * 0.65);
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
    const top = (await page.locator('.practice-navigation').boundingBox())!;
    expect((await bubble.boundingBox())!.y).toBeGreaterThanOrEqual(top.y + top.height);
    await page.screenshot({
      path: `/tmp/journal-practice-reaction-${width}.png`,
      animations: 'disabled',
    });
  });
}

async function checkIntroduction(page: Page, width: number) {
  const question = page.getByText('Does that make sense so far?');
  const start = page.getByRole('button', { name: 'Start exercise' });
  const dots = page.locator('[data-practice-dots]');
  if (width === 1280) {
    await expect(dots).toBeVisible();
    await expect(question).toBeHidden();
    await expect(start).toBeHidden();
  }
  await expect(question).toBeVisible();
  await expect(start).toBeVisible();
  await expect(dots).toHaveCount(0);
  await expect(page.locator('.practice-actions button')).toHaveCount(1);
  const questionBox = (await question.boundingBox())!;
  expect((await start.boundingBox())!.y).toBeGreaterThan(questionBox.y + questionBox.height);
  const bubbles = page.locator('.practice-row--tutor .practice-bubble');
  const notes = bubbles.filter({ has: page.getByRole('region', { name: 'Explanation' }) });
  await expect(notes).toContainText('Talking about the past');
  await expect(notes).toContainText('It was cold yesterday.');
  await expect(notes).toHaveCSS('background-color', 'rgb(229, 239, 252)');
  const size = await question.evaluate((el) => getComputedStyle(el).fontSize);
  await expect(notes.locator('.practice-speech')).toHaveCSS('font-family', /^"Crimson Pro"/);
  await expect(notes.locator('.practice-japanese')).toHaveCSS('font-size', size);
  await expect(notes.locator('.practice-translation')).toHaveCSS('font-size', size);
  if (width === 1280) {
    const bubble = (await bubbles.filter({ has: question }).boundingBox())!;
    expect(bubble.width).toBeLessThan((await notes.boundingBox())!.width * 0.6);
  }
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
    await checkIntroduction(page, width);
    await page.getByRole('button', { name: 'Start exercise' }).click();
    const answer = await checkExerciseBar(page);
    await answer.fill('おもしろいでした');
    const single = await answer.boundingBox();
    await answer.press('Shift+Enter');
    await expect(answer).toHaveValue('おもしろいでした\n');
    await answer.fill('一行\n二行\n三行');
    expect((await answer.boundingBox())!.height).toBeGreaterThan(single!.height);
    await answer.fill('おもしろいでした');
    await answer.press('Enter');
    await expect(page.locator('mark')).toHaveText('いでした');
    await expect(
      page.getByText('Use おもしろかったです to describe how the movie was.')
    ).toBeVisible();
    await checkFollowUpDraft(page);
    await expect(page.getByText('The movie was interesting.', { exact: true })).toBeInViewport();
    await page.screenshot({
      path: `/tmp/journal-practice-web-feedback-${width}.png`,
    });
    await page.getByRole('button', { name: 'Finish practice' }).click();
    await expect(page.getByRole('heading', { name: 'Practice finished' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Back to Journal/ })).toHaveCount(1);
    await page.getByRole('link', { name: 'Back to Journal', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/app/journal/${entry.id}$`));
  });
}

test('prepares the selected second point once and opens saved explanations without retyping', async ({
  page,
}) => {
  await journalKeyboardFixture(page);
  const session = initial();
  const lesson = session.state.lesson!;
  session.state.lesson = null;
  const submitted: string[][] = [];
  let release!: () => void;
  const prepared = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/journal/practice/**', async (route) => {
    const request = route.request();
    if (request.method() === 'POST') {
      const { topicIds } = request.postDataJSON();
      submitted.push(topicIds);
      session.state.topicIds = topicIds;
      session.busy = true;
      session.version++;
    }
    if (request.url().includes('/events?')) {
      await prepared;
      session.version++;
      session.busy = false;
      session.state.phase = 'explanation';
      session.state.lesson = lesson;
      await route.fulfill({ contentType: 'text/event-stream', body: 'data: changed\n\n' });
      return;
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
  await page.getByRole('checkbox', { name: /Natural phrasing/ }).check();
  const start = page.getByRole('button', { name: 'Start practice' });
  await start.click();
  try {
    await expect(page.getByRole('status')).toContainText('Your tutor is preparing your practice');
    await expect(start).toHaveCount(0);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.locator('.practice-dock')).toHaveCount(0);
    await expect.poll(() => submitted).toEqual([['point-2']]);
  } finally {
    release();
  }
  await expect(page.getByText(lesson.teaching.title)).toBeVisible();
  await checkIntroduction(page, 1280);
  await expect(page.getByRole('heading', { name: /1 \/ 1 Natural phrasing/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText(lesson.teaching.title)).toBeVisible();
  await expect(page.locator('[data-practice-incoming]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start exercise' })).toBeVisible();
  expect(submitted).toEqual([['point-2']]);
});

async function checkNextLesson(page: Page) {
  await expect(page.getByText('The next lesson')).toBeInViewport();
  const start = page.getByRole('button', { name: 'Start exercise' });
  await expect(start).toBeEnabled({ timeout: 8000 });
  await expect(start).toBeInViewport({ ratio: 1 });
  const notes = page.locator('[data-point-notes]');
  await expect(notes).toHaveCount(2);
  const header = (await page.locator('.practice-navigation').boundingBox())!;
  expect((await notes.last().boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
  await page.screenshot({ path: test.info().outputPath('next-lesson.png') });
}

test('a slow next point keeps the conversation and extends the second typing pause', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 904 });
  await journalKeyboardFixture(page);
  const session = initial();
  advance(session, 'ready', '');
  advance(session, 'answer', 'おもしろいでした');
  session.state.topicIds = ['point-1', 'point-2'];
  const calls: string[] = [];
  const lesson = session.state.lesson!;
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/journal/practice/**', async (route) => {
    if (route.request().url().includes('/events?')) {
      await ready;
      session.version++;
      session.busy = false;
      session.state.phase = 'explanation';
      session.state.lesson = lesson;
      lesson.teaching.title = 'The next lesson';
      await route.fulfill({ contentType: 'text/event-stream', body: 'data: changed\n\n' });
      return;
    }
    if (route.request().method() === 'POST') {
      calls.push(route.request().postDataJSON().action);
      session.version++;
      session.busy = true;
      session.state.topicIndex++;
      session.state.lesson = null;
      session.state.turns = [];
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
  await page.getByRole('button', { name: 'Next point' }).click();
  const dots = page.locator('[data-practice-dots]');
  const bridge = page.getByText('Nice, let’s take a look at the next point.');
  const original = page.getByRole('heading', { name: 'Talking about the past' });
  try {
    await expect(dots).toBeInViewport();
    await expect(bridge).toHaveCount(0);
    await expect(original).toBeVisible();
    await expect(bridge).toBeInViewport();
    await expect(dots).toHaveCount(0);
    await expect(dots).toBeInViewport();
    await expect(page.locator('.practice-dock button, .practice-dock textarea')).toHaveCount(0);
    await expect(page.locator('mark')).toHaveText('いでした');
    await expect(page.getByText('The next lesson')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('next-typing.png') });
  } finally {
    release();
  }
  await checkNextLesson(page);
  await expect(original).toBeVisible();
  await expect(bridge).toHaveCount(1);
  expect(calls).toEqual(['next']);
});

test('a cached picker opens at the first point even from the bottom of a long entry', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await journalKeyboardFixture(page);
  const session = initial();
  session.state.topics = Array.from({ length: 4 }, (_, index) => ({
    ...session.state.topics[0],
    id: `point-${index}`,
    title: `Practice point ${index + 1}`,
  }));
  const longEntry = { ...entry, body: '雨が降る。'.repeat(80) };
  const segment = { ...analysis.result.segments[0], text: longEntry.body, reading: longEntry.body };
  const data = { ...analysis, result: { ...analysis.result, segments: [segment] } };
  await page.route(`**/api/journal/entries/${entry.id}`, (route) =>
    route.fulfill({ json: { data: longEntry } })
  );
  await page.route(`**/api/journal/entries/${entry.id}/analysis`, (route) =>
    route.fulfill({ json: { data, entry: longEntry } })
  );
  await page.route(/\/api\/journal\/(?:entries\/[^/]+\/practice|practice\/.*)$/, (route) =>
    route.fulfill({ json: { data: session } })
  );
  await page.goto(`/app/journal/${entry.id}`);
  const choose = page.getByRole('button', { name: 'Choose practice topics' });
  await choose.click();
  await page.getByRole('link', { name: /Back to Journal/ }).click();
  await choose.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await choose.click();
  await expect(page.getByRole('checkbox', { name: /Practice point 1/ })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

function longExercise() {
  const session = initial();
  advance(session, 'ready', '');
  session.state.topicIds = ['point-1', 'point-2'];
  const turns = session.state.turns;
  const base = { role: 'tutor' as const, blocks: [], segments: [] };
  const examples = [
    ['映画はおもしろかったです。', 'Say that the weather was cold.'],
    ['昨日は寒かったです。', 'Say that the lunch was delicious.'],
    ['昼ご飯はおいしかったです。', 'Tell your friend that your trip was fun.'],
  ];
  for (const [index, [answer, question]] of examples.entries()) {
    turns.push(
      { ...base, role: 'learner', kind: 'answer', id: `answer-${index}`, text: answer },
      {
        ...base,
        kind: 'correct',
        id: `receipt-${index}`,
        text: '正解！',
        reinforcement: 'かった marks the past tense.',
      },
      { ...base, kind: 'question', id: `question-${index + 1}`, text: question }
    );
  }
  return session;
}

async function checkPinnedNavigation(page: Page, width: number) {
  await page.setViewportSize({ width, height: 740 });
  const header = page.locator('.practice-navigation');
  const nav = page.locator('.journal-topbar');
  const jump = page.getByRole('button', { name: 'Latest message' });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(header).toHaveCSS('box-shadow', 'none');
  const bar = (await nav.boundingBox())!;
  const first = (await header.boundingBox())!;
  expect(first.y).toBe(bar.y + bar.height);
  expect(first.width).toBe(width);
  await expect(page.getByRole('button', { name: 'Next point' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel('Practice options')).toBeInViewport({ ratio: 1 });
  const composer = (await page.locator('.practice-composer').boundingBox())!;
  expect(composer.width).toBe(width);
  expect((await page.getByRole('textbox').boundingBox())!.width).toBeLessThan(931);
  await page.evaluate(() => window.scrollTo(0, 140));
  await expect(header).not.toHaveCSS('box-shadow', 'none');
  expect(await header.boundingBox()).toEqual(first);
  await expect(jump).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('heading', { name: /1 \/ 2 Past descriptions/ })).toBeVisible();
  await page.screenshot({ path: `/tmp/journal-practice-navigation-${width}.png` });
  await jump.click();
  await expect(jump).toBeHidden();
  await expect(page.locator('[data-practice-space]')).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByText('Tell your friend that your trip was fun.')).toBeInViewport({
    ratio: 1,
  });
}

test('pinned lesson navigation follows the selected points and preserves a draft on return', async ({
  page,
}) => {
  await journalKeyboardFixture(page);
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  const session = longExercise();
  await page.route(`**/api/journal/entries/${entry.id}/practice`, (route) =>
    route.fulfill({ json: { data: session } })
  );
  const actions: string[] = [];
  await page.route('**/api/journal/practice/**', async (route) => {
    if (route.request().method() === 'POST') {
      const { action } = route.request().postDataJSON();
      actions.push(action);
      session.version++;
      session.state.topicIndex = 1;
      session.state.phase = action === 'finish' ? 'complete' : 'explanation';
      session.state.turns = [];
    }
    await route.fulfill({ json: { data: session } });
  });
  const path = `/app/journal/${entry.id}/practice/${practiceId}`;
  await page.goto(path);
  const field = await checkExerciseBar(page);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1280, 768, 390, 320]) {
    await checkPinnedNavigation(page, width);
  }
  await field.fill('旅行は');
  await page.getByRole('link', { name: 'Back to entry' }).click();
  await expect(page).toHaveURL(new RegExp(`/app/journal/${entry.id}$`));
  await page.getByRole('button', { name: 'Choose practice topics' }).click();
  await expect(field).toHaveValue('旅行は');
  expect(actions).toEqual([]);
  await field.clear();
  await page.getByRole('button', { name: 'Next point' }).click();
  await expect(page.getByRole('heading', { name: /2 \/ 2 Natural phrasing/ })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Finish practice' })).toBeEnabled({
    timeout: 10000,
  });
  await page.screenshot({ path: '/tmp/journal-practice-next-point-320.png' });
  await page.getByRole('button', { name: 'Finish practice' }).click();
  await expect(page.getByRole('heading', { name: 'Practice finished' })).toBeVisible();
  expect(actions).toEqual(['next', 'finish']);
});

test('a long selected title leaves next point and early finish reachable on narrow screens', async ({
  page,
}) => {
  await journalKeyboardFixture(page);
  const session = initial();
  advance(session, 'ready', '');
  session.state.topicIds = ['point-2', 'point-1', 'point-3'];
  session.state.topics[1].title =
    'Making the final assignment at university clear in casual speech';
  session.state.topics.push({ ...session.state.topics[0], title: 'Greetings', id: 'point-3' });
  const submitted: string[] = [];
  await page.route('**/api/journal/practice/**', async (route) => {
    const body = route.request().postDataJSON();
    if (body?.action) {
      submitted.push(body.action);
      advance(session, body.action, '');
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
  const nav = page.getByRole('navigation', { name: 'Lesson navigation' });
  await expect(
    nav.getByRole('heading', { name: /1 \/ 3 Making the final assignment/ })
  ).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Next point' })).toBeDisabled();
  await expect(nav.locator('[aria-hidden="true"] > span')).toHaveCount(3);
  for (const width of [768, 611, 390, 320]) {
    await page.setViewportSize({ width, height: 640 });
    await expect(page.getByLabel('Practice options')).toBeInViewport({ ratio: 1 });
    await expect(nav.getByRole('link', { name: 'Back to entry' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.getByLabel('Practice options').click();
  await page.getByRole('button', { name: 'Finish for now' }).click();
  await expect(page.getByRole('heading', { name: 'Practice finished' })).toBeVisible();
  expect(submitted).toEqual(['finish']);
});

for (const label of ['Next point', 'Finish practice', 'Finish for now']) {
  test(`${label} asks before discarding an unsent answer`, async ({ page }) => {
    await journalKeyboardFixture(page);
    await page.setViewportSize({ width: 390, height: 740 });
    await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
    const session = longExercise();
    if (label === 'Finish practice') session.state.topicIndex = 1;
    const actions: string[] = [];
    await page.route('**/api/journal/practice/**', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.action) {
        actions.push(body.action);
        session.version++;
        session.state.topicIndex = 1;
        session.state.phase = body.action === 'finish' ? 'complete' : 'explanation';
        session.state.turns = [];
      }
      await route.fulfill({ json: { data: session } });
    });
    await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
    const field = await checkExerciseBar(page);
    await field.fill('旅行は');
    const leave = async () => {
      if (label === 'Finish for now') await page.getByLabel('Practice options').click();
      await page.getByRole('button', { name: label }).click();
      await expect(page.getByRole('dialog', { name: 'Discard this answer?' })).toBeVisible();
    };
    await leave();
    if (label === 'Next point')
      await page.screenshot({ path: '/tmp/journal-practice-discard-390.png' });
    await page.getByRole('button', { name: 'Keep writing' }).click();
    await expect(field).toHaveValue('旅行は');
    await expect(field).toBeFocused();
    expect(actions).toEqual([]);
    await leave();
    await page.getByRole('button', { name: 'Discard answer' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(field).toBeHidden();
    expect(actions).toEqual([label === 'Next point' ? 'next' : 'finish']);
  });
}

test('a restarted lesson never restores a discarded answer after retrying a lost finish response', async ({
  page,
}) => {
  await journalKeyboardFixture(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  const session = initial();
  advance(session, 'ready', '');
  const finishes: unknown[] = [];
  await page.route('**/api/journal/practice/**', async (route) => {
    const body = route.request().postDataJSON();
    if (body?.action === 'finish') {
      finishes.push(body);
      if (finishes.length === 1) {
        advance(session, 'finish', '');
        await route.abort();
        return;
      }
    } else if (body?.action) {
      advance(session, body.action, '');
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto(`/app/journal/${entry.id}/practice/${practiceId}`);
  const field = await checkExerciseBar(page);
  await field.fill('旅行は');
  await page.getByRole('button', { name: 'Finish practice' }).click();
  await page.getByRole('button', { name: 'Discard answer' }).click();
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.getByRole('button', { name: 'Practice again' }).click();
  expect(finishes).toHaveLength(2);
  expect(finishes[1]).toEqual(finishes[0]);
  expect(finishes[0]).not.toHaveProperty('text');
  await page.getByRole('checkbox', { name: /Past descriptions/ }).check();
  await page.getByRole('button', { name: 'Start practice' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await expect(field).toHaveValue('');
});
