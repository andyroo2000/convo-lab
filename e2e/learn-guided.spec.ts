import { test, expect, type Page } from '@playwright/test';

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

async function beginLesson(page: Page) {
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
    lessonId: nara.id,
    version: 1,
    busy: false,
    updatedAt: '',
    stepIndex: 0,
    state: { phase: 'check', index: 0, answered: false, turns: [] },
    prompt: check,
    nextStep: { phase: 'exercise', index: 0, stepIndex: 1, prompt: workbook[0] },
  };
  await page.route('**/api/learn/lessons', (route) =>
    route.fulfill({ json: { lessons: [nara], sessions: [session] } })
  );
  await page.route('**/api/learn/lessons/' + nara.id + '/session', (route) =>
    route.fulfill({ json: { data: session } })
  );
  const requests: string[] = [];
  let advance!: () => void;
  const pending = new Promise<void>((resolve) => {
    advance = resolve;
  });
  await page.route('**/api/learn/sessions/guided/turn', async (route) => {
    const { action, text, expectedVersion } = route.request().postDataJSON();
    requests.push(action);
    expect({ action, text, expectedVersion }).toEqual({
      action: 'message',
      text: 'はい',
      expectedVersion: 1,
    });
    await pending;
    session.state.turns.push({
      id: 'ack',
      stepKey: 'check:0',
      kind: 'acknowledge',
      text,
      prompt: check,
      message: 'Got it.',
      segments: [],
    });
    session.state.phase = 'exercise';
    session.stepIndex = 1;
    session.prompt = workbook[0];
    session.nextStep = null;
    session.version++;
    await route.fulfill({ json: { data: session } });
  });
  await page.goto('/app/learn/' + nara.id);
  return { requests, advance };
}

for (const viewport of [
  { width: 1440, height: 980 },
  { width: 390, height: 844 },
]) {
  test.describe('Guided lesson at ' + viewport.width + 'px', () => {
    test.use({ viewport });
    test('shows the Journal narrator while sending, then opens practice exactly once', async ({
      page,
    }) => {
      const { requests, advance } = await beginLesson(page);
      const field = page.getByRole('textbox', { name: 'Your reply' });
      await expect(page.getByRole('button', { name: 'Try it' })).toBeEnabled();
      await field.fill('はい');
      // Firefox fires compositionend on fill. An immediate Enter can confirm the IME.
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      const portrait = page.getByAltText('Your selected narrator');
      await expect(portrait).toHaveAttribute('src', avatar);
      await expect
        .poll(() => portrait.evaluate((node) => (node as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      await expect(field).toBeFocused();
      const back = page.getByRole('link', { name: 'Back to chapter' });
      if (viewport.width === 390) await back.focus();
      advance();
      const practice = page.locator('#learn-current-step').getByText(workbook[0].instruction);
      await expect(practice).toBeInViewport();
      await expect(field).toBeEditable();
      await expect(viewport.width === 390 ? back : field).toBeFocused();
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
      await expect(practice).toBeVisible();
      await expect(portrait).toHaveAttribute('src', avatar);
      await expect(page.getByText('Got it.')).toHaveCount(0);
      expect(requests).toEqual(['message']);
    });
  });
}
