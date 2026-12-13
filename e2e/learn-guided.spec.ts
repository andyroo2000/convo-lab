import { test, expect, type Page } from '@playwright/test';

import { replyTiming } from '../client/src/features/journal-practice/replyTiming';
import type { LearnSession } from '../client/src/features/learn/types';

import { journalKeyboardFixture } from './fixtures/journalKeyboard';
import { nara, workbook } from './fixtures/learnChat';

test.use({ serviceWorkers: 'block' });

const avatar = '/api/journal/avatars/male-02-v2';
const check = {
  id: 'library',
  prompt: 'Does that make sense so far?',
  teaching: {
    title: 'If that’s what you’re doing…',
    explanation: 'なら lets you respond to a situation someone has mentioned.',
    example: {
      japanese:
        'A：ちょっと図書館[としょかん]に行[い]ってくるね。\nB：図書館[としょかん]に行[い]くなら、この本[ほん]を返[かえ]してきてくれない？',
      english:
        'A: I’m going to the library. I’ll be back soon.\nB: If you’re going to the library, could you return this book for me?',
    },
  },
};

const feedback =
  'Noun + なら picks up the post office as the destination and makes a request based on that plan. No だ is needed after the noun.';
const bridge = 'Let’s look at the next point.';
const offer = 'Would you like to practice this point?';
const another =
  /Shall we do another one|Want to try one more|Would you like to keep going with this pattern|How about one more|Want a little more practice with this one|Shall we try it in a different situation|Would you like another go at this/;
const advice = {
  id: 'work',
  prompt: check.prompt,
  teaching: {
    title: 'You can give advice based on a goal.',
    explanation:
      'The goal “I want to work in Japan” becomes the basis for advice. Keep the plain form 働[はたら]きたい and add なら. The advice is relevant if that goal is the case.',
    example: {
      japanese:
        'パク：将来[しょうらい]、日本[にほん]で働[はたら]きたいんです。\n青山[あおやま]：日本[にほん]で働[はたら]きたいなら、敬語[けいご]を勉強[べんきょう]しておいたほうがいいよ。',
      english:
        'Park: I want to work in Japan in the future.\nAoyama: If you want to work in Japan, you should study honorific language beforehand.',
    },
  },
};

async function setupLesson(page: Page, lesson = nara) {
  await journalKeyboardFixture(page);
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  await page.route('**/api/convolab/feature-availability', (route) =>
    route.fulfill({ json: { learnEnabled: true, flashcardsEnabled: true } })
  );
  await page.route('**/api/journal/tutor', (route) =>
    route.fulfill({
      json: {
        data: {
          selectedId: 'hana',
          tutors: [{ id: 'hana', avatarUrl: '/images/tutor-hana.webp' }],
          narratorAvatarUrl: avatar,
        },
      },
    })
  );
  await page.route('**' + avatar, (route) =>
    route.fulfill({ path: 'client/public/images/tutor-hana.webp' })
  );
  const session: LearnSession = {
    id: 'guided',
    lessonId: lesson.id,
    version: 1,
    busy: false,
    updatedAt: '',
    stepIndex: 0,
    state: { phase: 'check', index: 0, answered: false, turns: [] },
    prompt: check,
    nextStep: { phase: 'exercise', index: 0, stepIndex: 1, prompt: workbook[0] },
  };
  await page.route('**/api/learn/lessons', (route) =>
    route.fulfill({ json: { lessons: [lesson], sessions: [session] } })
  );
  await page.route('**/api/learn/lessons/' + lesson.id + '/session', (route) =>
    route.fulfill({ json: { data: session } })
  );
  return session;
}

interface GuidedRequest {
  action: 'message' | 'practice' | 'skipPractice';
  text: string;
  requestId: string;
}

async function openSession(
  page: Page,
  session: LearnSession,
  respond: (turn: GuidedRequest) => void | Promise<void>
) {
  const requests: string[] = [];
  await page.route('**/api/learn/sessions/guided/turn', async (route) => {
    const { action, text, requestId, expectedVersion, guided } = route.request().postDataJSON();
    requests.push(action);
    expect(expectedVersion).toBe(session.version);
    expect(['message', 'practice', 'skipPractice']).toContain(action);
    if (action === 'message') expect(guided).toBe(true);
    const choice = action === 'practice' ? 'Yes, please' : 'No, thanks';
    await respond({ action, text: text ?? choice, requestId });
    session.version++;
    await route.fulfill({ json: { data: session } });
  });
  await page.goto('/app/learn/' + session.lessonId);
  return requests;
}

function acknowledge(session: LearnSession, text: string, nextStepKey?: string) {
  session.state.turns.push({
    id: 'ack-' + session.version,
    stepKey: session.state.phase + ':' + session.state.index,
    kind: 'acknowledge',
    text,
    prompt: session.prompt,
    message: 'Got it.',
    segments: [],
    ...(nextStepKey ? { nextStepKey } : { practiceOffer: 'start' as const }),
  });
}

function startPractice(session: LearnSession, text = 'はい') {
  acknowledge(session, text, 'exercise:0');
  delete session.state.practiceOffer;
  session.state.phase = 'exercise';
  session.stepIndex = 1;
  session.prompt = workbook[0];
  session.nextStep = null;
}

function nextExplanation(session: LearnSession) {
  session.state = {
    phase: 'check',
    index: 1,
    answered: false,
    guided: true,
    turns: session.state.turns,
  };
  session.stepIndex = 2;
  session.prompt = advice;
  session.nextStep = {
    phase: 'check',
    index: 2,
    stepIndex: 4,
    prompt: { id: 'busy', prompt: check.prompt },
  };
}

async function beginLesson(page: Page, confirmation = 'はい') {
  const session = await setupLesson(page);
  let advance!: () => void;
  const pending = new Promise<void>((resolve) => {
    advance = resolve;
  });
  const requests = await openSession(page, session, async ({ action, text }) => {
    await pending;
    if (action === 'message') {
      expect(text).toBe(confirmation);
      acknowledge(session, text);
      session.state.guided = true;
      session.state.practiceOffer = 'start';
      session.nextStep = { phase: 'check', index: 1, stepIndex: 2, prompt: advice };
    } else if (action === 'practice') startPractice(session, text);
    else {
      acknowledge(session, text, 'check:1');
      nextExplanation(session);
    }
  });
  return { requests, advance };
}

async function openPractice(page: Page) {
  const session = await setupLesson(page);
  startPractice(session);
  session.version++;
  return openSession(page, session, ({ action, text, requestId }) => {
    expect({ action, text }).toEqual({ action: 'message', text: '郵便局' });
    session.state.turns.push({
      id: requestId,
      stepKey: 'exercise:0',
      kind: 'answer',
      correct: true,
      nextStepKey: 'check:1',
      text,
      prompt: workbook[0],
      message: feedback,
      segments: [
        {
          text,
          reading: '郵便局[ゆうびんきょく]',
          kind: 'plain',
          suggestion: null,
          suggestionReading: null,
          explanation: null,
          explanationReading: null,
        },
      ],
    });
    nextExplanation(session);
  });
}

const reaction = (page: Page) =>
  page
    .locator('.practice-row--learner .practice-bubble')
    .getByRole('status')
    .filter({ hasText: 'Correct' });
const nextTitle = (page: Page) =>
  page.locator('#learn-current-step').getByRole('heading', { name: advice.teaching.title });

async function expectPacedReply(page: Page, sent: number) {
  const badge = reaction(page);
  await expect(badge).toHaveCount(0);
  await expect(badge).toBeInViewport({ ratio: 1, timeout: 8000 });
  expect(Date.now() - sent).toBeGreaterThanOrEqual(replyTiming.pop + replyTiming.reading);
  await expect(badge).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-practice-dots]')).toBeVisible();
  await expect(page.getByText(feedback)).toHaveCount(0);
  await expect(page.getByText(feedback)).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(bridge)).toHaveCount(0);
  await expect(page.getByText(bridge)).toBeVisible();
  await expect(nextTitle(page)).toHaveCount(0);
}

async function expectSavedReply(page: Page) {
  const emoji = reaction(page).locator('span[aria-hidden="true"]');
  await expect(reaction(page)).toHaveCSS('opacity', '1');
  await expect(emoji).toBeVisible();
  await expect(emoji).toHaveText(/\p{Extended_Pictographic}/u);
  const messages = page.locator('.practice-row--tutor .practice-bubble');
  await expect(messages.filter({ hasText: feedback })).toHaveText('That’s right! ' + feedback);
  await expect(messages.filter({ hasText: bridge })).toHaveText(bridge);
  await expect(page.getByText('3 / 16')).toBeVisible();
  return emoji.textContent();
}

async function expectReadableFeedback(page: Page, text = page.getByText(feedback)) {
  await expect(text).toHaveCount(1);
  await expect(text).toBeInViewport({ ratio: 1 });
  const header = page.getByRole('navigation', { name: 'Lesson navigation' });
  const dock = page.locator('.practice-dock');
  await expect
    .poll(async () => {
      const bounds = (await text.boundingBox())!;
      const nav = (await header.boundingBox())!;
      return (
        bounds.y >= nav.y + nav.height && bounds.y + bounds.height <= (await dock.boundingBox())!.y
      );
    })
    .toBe(true);
}

// The last とおり point pairs two nonconsecutive workbook items, “plan” and “test”.
const toori = {
  id: 'quartet-1-toori',
  title: 'とおり／どおり',
  subtitle: 'Just as someone said. Exactly as planned.',
  source: 'Quartet 1 · Chapter 1 · Textbook p. 10 · Workbook pp. 13–14',
  reference: 'Verb (dictionary/past form) + とおり. Noun + どおり.',
  exerciseCount: 6,
  checkCount: 5,
};
const plan = {
  id: 'plan',
  source: 'Workbook p. 13 · §3 (2)',
  prompt: '雨[あめ]が降[ふ]らなかったら、予定[よてい]どおり＿＿＿＿。',
  instruction: 'Complete the sentence using ～とおり（に）／Nどおり（に）.',
};
const exam = {
  id: 'test',
  source: 'Workbook p. 14 · §3 (6)',
  prompt: 'A: 今日[きょう]のテスト、難[むずか]しかった？\nB: ＿＿＿＿よ。',
  instruction: 'Complete B’s reply using ～とおり（に）／Nどおり（に）.',
};
const practice = (page: Page) => page.getByRole('button', { name: 'Yes, please', exact: true });
const skip = (page: Page) => page.getByRole('button', { name: 'No, thanks', exact: true });

async function expectOffer(page: Page) {
  await expect(practice(page)).toBeEnabled({ timeout: 8000 });
  await expect(skip(page)).toBeEnabled();
  await expect(practice(page)).toBeInViewport({ ratio: 1 });
  await expect(skip(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(bridge)).toHaveCount(0);
  const field = page.getByRole('textbox', { name: 'Your reply' });
  await expect(field).toBeEditable();
  await expect(field).toHaveValue('');
}

function offerAnother(session: LearnSession, id: string, text: string) {
  session.state.turns.push({
    id,
    text,
    prompt: plan,
    stepKey: 'exercise:1',
    kind: 'answer',
    correct: true,
    practiceOffer: 'more',
    message: '予定どおり means as planned.',
    segments: [],
  });
  session.state.answered = true;
  session.state.practiceOffer = 'more';
  session.nextStep = { phase: 'complete', index: 0, stepIndex: 10, prompt: null };
}

async function openToori(page: Page) {
  const session = await setupLesson(page, toori);
  session.state = { phase: 'exercise', index: 1, answered: false, guided: true, turns: [] };
  session.stepIndex = 9;
  session.prompt = plan;
  session.nextStep = null;
  return openSession(page, session, ({ action, text, requestId }) => {
    if (action === 'message') return offerAnother(session, requestId, text);
    const more = action === 'practice';
    acknowledge(session, text, more ? 'exercise:5' : 'complete:0');
    session.state = {
      phase: more ? 'exercise' : 'complete',
      index: more ? 5 : 0,
      answered: false,
      guided: more,
      turns: session.state.turns,
    };
    session.stepIndex = 10;
    session.prompt = more ? exam : null;
    session.nextStep = null;
  });
}

for (const more of [true, false]) {
  test(
    'offers the remaining workbook item on the same point before finishing (more=' + more + ')',
    async ({ page }) => {
      if (more) await page.setViewportSize({ width: 320, height: 700 });
      await page.emulateMedia({ reducedMotion: more ? 'reduce' : 'no-preference' });
      const requests = await openToori(page);
      const field = page.getByRole('textbox', { name: 'Your reply' });
      await field.fill('出発します');
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      const explanation = page.getByText('That’s right! 予定どおり means as planned.');
      await expect(explanation).toBeVisible({ timeout: more ? 2500 : 10000 });
      const invitation = page.getByText(another);
      if (!more) await expect(invitation).toHaveCount(0);
      await expectOffer(page);
      await expect(reaction(page)).toBeVisible();
      await expect(reaction(page)).toHaveCSS('opacity', '1');
      await expect(explanation).toHaveCount(1);
      await expect(page.getByText(exam.instruction)).toHaveCount(0);
      await expectReadableFeedback(page, invitation);
      const wording = await invitation.innerText();
      await page.screenshot({ path: test.info().outputPath('more.png'), animations: 'disabled' });
      await page.reload();
      await expectOffer(page);
      await expect(reaction(page)).toBeVisible();
      await expect(invitation).toHaveText(wording);
      await expectReadableFeedback(page, invitation);
      if (more) {
        await field.fill('はい');
        await page.getByRole('button', { name: 'Send', exact: true }).click();
        await expect(page.locator('#learn-current-step').getByText(exam.instruction)).toBeVisible();
        await expect(field).toBeEditable();
        await expect(field).toHaveValue('');
      } else {
        await skip(page).click();
        await expect(
          page.getByRole('heading', { name: 'You’ve finished this set.' })
        ).toBeVisible();
        await expect(page.getByText(exam.instruction)).toHaveCount(0);
      }
      await expect(page.getByText(plan.instruction)).toHaveCount(1);
      await expect(practice(page)).toHaveCount(0);
      await expect(skip(page)).toHaveCount(0);
      expect(requests).toEqual(['message', more ? 'practice' : 'skipPractice']);
    }
  );
}

test('sends the suggested Yes once and accepts typed いいえ to skip practice', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { requests, advance } = await beginLesson(page, 'Yes');
  const field = page.getByRole('textbox', { name: 'Your reply' });
  await expect(field).toBeEditable();
  await expect(field).toHaveValue('Yes');
  expect(requests).toEqual([]);
  advance();
  await field.press('Enter');
  await expectOffer(page);
  await expectReadableFeedback(page, page.getByText(offer));
  await expect(reaction(page)).toHaveCount(0);
  await field.fill('いいえ');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(nextTitle(page)).toBeVisible();
  await expect(page.getByText(bridge)).toHaveCount(1);
  await expect(page.getByText(workbook[0].instruction)).toHaveCount(0);
  await expect(page.getByText('いいえ', { exact: true })).toHaveCount(1);
  await expect(field).toHaveValue('Yes');
  expect(requests).toEqual(['message', 'skipPractice']);
});

for (const viewport of [
  { width: 1440, height: 980 },
  { width: 390, height: 844 },
]) {
  test.describe('Guided lesson at ' + viewport.width + 'px', () => {
    test.use({ viewport });
    test('keeps accepted feedback readable while opening the next explanation', async ({
      page,
    }) => {
      await page.emulateMedia({
        reducedMotion: viewport.width === 390 ? 'reduce' : 'no-preference',
      });
      const requests = await openPractice(page);
      const field = page.getByRole('textbox', { name: 'Your reply' });
      await expect(page.getByText('2 / 16')).toBeVisible();
      await field.fill('郵便局');
      const sent = Date.now();
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      if (viewport.width === 1440) await expectPacedReply(page, sent);
      const heading = nextTitle(page);
      await expect(heading).toBeVisible({ timeout: viewport.width === 390 ? 3000 : 12000 });
      await expectReadableFeedback(page);
      await expect(field).toBeEditable({ timeout: 10000 });
      await expect(page.locator('#learn-current-step').getByText(advice.prompt)).toBeVisible();
      await expect(field).toBeFocused();
      await expect(field).toHaveValue('Yes');
      await expect(practice(page)).toHaveCount(0);
      await expect(skip(page)).toHaveCount(0);
      const emoji = await expectSavedReply(page);
      await expectReadableFeedback(page);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(
        page.getByRole('article').filter({ hasText: feedback }).getByLabel('Your annotated answer')
      ).toContainText('郵便局');
      await expect(page.locator('#learn-current-step').getByText(feedback)).toHaveCount(0);
      await page.screenshot({
        path: test.info().outputPath('accepted.png'),
        animations: 'disabled',
      });
      await page.keyboard.type('Why?');
      await expect(field).toHaveValue('Why?');
      await page.reload();
      await expect(heading).toBeVisible();
      expect(await expectSavedReply(page)).toBe(emoji);
      await expect(field).toHaveValue('Why?');
      expect(requests).toEqual(['message']);
    });

    test('shows the Journal narrator while sending, then opens practice exactly once', async ({
      page,
    }) => {
      const { requests, advance } = await beginLesson(page);
      const field = page.getByRole('textbox', { name: 'Your reply' });
      await expect(page.getByRole('button', { name: 'Try it' })).toBeEnabled();
      await expect(field).toBeEditable();
      await expect(field).toHaveValue('Yes');
      await field.click();
      await page.keyboard.press('Backspace');
      await expect(field).toHaveValue('');
      await page.keyboard.insertText('はい');
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      const portrait = page.getByAltText('Your selected narrator').first();
      await expect(portrait).toHaveAttribute('src', avatar);
      await expect
        .poll(() => portrait.evaluate((node) => (node as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      await expect(field).toBeFocused();
      const back = page.getByRole('link', { name: 'Back to chapter' });
      if (viewport.width === 390) await back.focus();
      advance();
      await expectOffer(page);
      await expect(viewport.width === 390 ? back : field).toBeFocused();
      await expectReadableFeedback(page, page.getByText(offer));
      await expect(page.getByText('1 / 16')).toBeVisible();
      await expect(page.getByText(workbook[0].instruction)).toHaveCount(0);
      await page.screenshot({ path: test.info().outputPath('start.png'), animations: 'disabled' });
      if (viewport.width === 390) {
        await page.reload();
        await expectOffer(page);
        await expectReadableFeedback(page, page.getByText(offer));
      }
      await practice(page).click();
      const exercise = page.locator('#learn-current-step').getByText(workbook[0].instruction);
      await expect(exercise).toBeInViewport();
      await expect(field).toBeEditable();
      await expect(page.getByText('2 / 16')).toBeVisible();
      await expect(page.getByText('はい', { exact: true })).toHaveCount(1);
      await expect(page.getByText('Got it.')).toHaveCount(0);
      await expect(field).toHaveValue('');
      await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled();
      for (const text of [check.prompt, 'はい']) {
        const bubble = page.locator('.practice-bubble').filter({ hasText: text });
        const padding = await bubble.evaluate((el) =>
          parseFloat(getComputedStyle(el).paddingBlockStart)
        );
        expect(padding).toBeLessThanOrEqual(12);
      }
      await expect(portrait).toHaveAttribute('src', avatar);
      await page.screenshot({ path: test.info().outputPath('guided.png'), animations: 'disabled' });
      await page.reload();
      await expect(exercise).toBeVisible();
      await expect(portrait).toHaveAttribute('src', avatar);
      await expect(page.getByText('Got it.')).toHaveCount(0);
      expect(requests).toEqual(['message', 'practice']);
    });
  });
}
