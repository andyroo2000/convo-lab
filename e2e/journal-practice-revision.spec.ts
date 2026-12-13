import { expect, test, type Page } from '@playwright/test';

import type { PracticeSession, PracticeTurn } from '../client/src/features/journal-practice/types';

import { analysis, entry, journalKeyboardFixture } from './fixtures/journalKeyboard';

test.use({ serviceWorkers: 'block' });

const prompt = 'Order a cookie at the café.';
const example = 'クッキーをください。';
const next = 'Now order a coffee.';
const first = 'クッキー';
const revised = 'クッキーをください';

function turn(id: string, kind: string, text: string): PracticeTurn {
  return {
    id,
    kind,
    text,
    role: kind === 'answer' ? 'learner' : 'tutor',
    blocks: [],
    segments: [],
  };
}

function showFeedback(session: PracticeSession) {
  session.state.phase = 'feedback';
  session.state.turns.push(turn('a1', 'answer', first), {
    ...turn('feedback', 'feedback', 'Add をください to make a polite request.'),
    blocks: [{ speaker: '', text: example, translation: 'A cookie, please.' }],
  });
}

async function openCafe(page: Page, saved = false) {
  await journalKeyboardFixture(page);
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  const session: PracticeSession = {
    id: '01arz3ndektsv4rrffq69g5fax',
    entryId: entry.id,
    analysisId: analysis.id,
    version: 1,
    replyRevision: 0,
    busy: false,
    error: null,
    pendingText: null,
    state: {
      phase: 'exercise',
      topicsReady: true,
      topicIndex: 0,
      topicIds: ['cafe'],
      topics: [
        { id: 'cafe', kind: 'correction', title: 'Polite requests', reason: 'Order at a café.' },
      ],
      lesson: null,
      turns: [turn('q1', 'question', prompt)],
    },
  };
  if (saved) showFeedback(session);
  const calls: Array<{ action: string; text?: string }> = [];
  let deliver!: () => void;
  const pending = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  const path = '**/api/journal/practice/' + session.id;
  await page.route(path, (route) => route.fulfill({ json: { data: session } }));
  await page.route(path + '/events?*', async (route) => {
    await pending;
    session.version++;
    session.busy = false;
    session.pendingText = null;
    showFeedback(session);
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: changed\n\n' });
  });
  await page.route(path + '/turn', async (route) => {
    const { action, text, expectedVersion } = route.request().postDataJSON();
    expect(expectedVersion).toBe(session.version);
    calls.push({ action, text });
    session.version++;
    if (session.state.phase === 'exercise') {
      session.busy = true;
      session.pendingText = text;
    } else {
      if (action === 'answer') {
        session.state.turns.push(
          turn('a2', 'answer', text),
          turn('approval', 'correct', 'いいですね！')
        );
      }
      session.state.phase = 'exercise';
      session.state.turns.push(turn('q2', 'question', next));
    }
    await route.fulfill({ json: { data: session } });
  });
  await page.goto('/app/journal/' + entry.id + '/practice/' + session.id);
  return { answer: page.getByRole('textbox', { name: 'Your answer' }), calls, deliver };
}

for (const width of [390, 1280]) {
  test('revises an answer in place after delayed feedback at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const { answer, calls, deliver } = await openCafe(page);
    const send = page.getByRole('button', { name: 'Send answer' });
    await answer.fill(first);
    const original = await answer.elementHandle();
    const stream = page.waitForRequest('**/api/journal/practice/*/events?*');
    await send.click();
    try {
      await stream;
      await expect(answer).toBeFocused();
      await expect(answer).not.toBeEditable();
    } finally {
      deliver();
    }
    await expect(page.getByText(example, { exact: true })).toBeVisible();
    await expect(answer).toBeEditable();
    await expect(answer).toBeFocused();
    await expect(answer).toHaveValue('');
    expect(await original!.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.insertText(revised);
    await expect(answer).toHaveValue(revised);
    await send.click();
    await expect(page.getByText(next)).toBeVisible({ timeout: 10000 });
    await expect(answer).toBeEditable();
    await expect(answer).toBeFocused();
    await expect(answer).toHaveValue('');
    expect(calls).toEqual([
      { action: 'answer', text: first },
      { action: 'answer', text: revised },
    ]);
  });
}

test('leaving a saved correction requires explicitly discarding the revision', async ({ page }) => {
  const { answer, calls } = await openCafe(page, true);
  await answer.fill(revised);
  const another = page.getByRole('button', { name: 'Try another question' });
  const leave = async () => {
    await page.getByLabel('Practice options').click();
    await another.click();
    await expect(page.getByRole('dialog', { name: 'Discard this answer?' })).toBeVisible();
  };
  await leave();
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await expect(answer).toBeFocused();
  await expect(answer).toHaveValue(revised);
  await expect(another).toBeHidden();
  expect(calls).toEqual([]);
  await leave();
  await page.getByRole('button', { name: 'Discard answer' }).click();
  await expect(page.getByText(next)).toBeVisible();
  await expect(answer).toHaveValue('');
  expect(calls).toEqual([{ action: 'another' }]);
});
