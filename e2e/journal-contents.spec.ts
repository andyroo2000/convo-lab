import { expect, test, type Locator, type Page, type Request } from '@playwright/test';

const entry = {
  id: '01arz3ndektsv4rrffq69g5fav',
  title: '日本語のレッスン',
  body: '今朝は日本語のレッスンがあった。今日のレッスンは楽しかった。先生と一緒に笑った。',
  entryDate: '2026-11-17',
  version: 1,
  createdAt: '2026-11-17T10:00:00Z',
  updatedAt: '2026-11-17T10:00:00Z',
};
const tutors = [
  {
    id: 'hana',
    name: 'Hana',
    gender: 'F',
    avatar: 'hana-v1',
    avatarUrl: '/fixture-professor-female-v2.png',
  },
  {
    id: 'ren',
    name: 'Ren',
    gender: 'M',
    avatar: 'ren-v1',
    avatarUrl: '/fixture-professor-male-v2.png',
  },
];
const analysis = {
  id: '01arz3ndektsv4rrffq69g5faw',
  sourceVersion: 1,
  status: 'ready',
  error: null,
  updatedAt: entry.updatedAt,
  replyRevision: 0,
  result: {
    title: entry.title,
    correctedText: entry.body,
    correctedReading: entry.body,
    question: '今日は先生と何を話しましたか。',
    questionReading: '今日は先生と何を話しましたか。',
    questionTranslation: 'What did you talk about with your teacher today?',
    segments: [
      {
        text: entry.body,
        reading: entry.body,
        kind: 'plain',
        suggestion: null,
        suggestionReading: null,
        explanation: null,
        explanationReading: null,
      },
    ],
  },
};

function tutorPreferencesFixture() {
  const preferences = { selectedId: 'hana', feedbackLevel: 'balanced' };
  return (request: Request) => {
    if (request.method() === 'PUT') {
      const change = request.postDataJSON();
      expect(Object.keys(change)).toHaveLength(1);
      if ('tutorId' in change) preferences.selectedId = change.tutorId;
      else preferences.feedbackLevel = change.feedbackLevel;
    }
    return { data: { ...preferences, tutors } };
  };
}

async function fixture(page: Page, correction = false) {
  // These flows test writing and recovery; keyboard onboarding has its own suite.
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  // The original tutor ribbon only opens when this entry has a saved conversation reply.
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ body: '昨日' }));
  }, `convolab:journal-answer:reader:${entry.id}:${analysis.id}:conversation`);
  const preferences = tutorPreferencesFixture();
  await page.route('**/sanctum/csrf-cookie', (route) => route.fulfill({ status: 204 }));
  await page.route('**/fixture-*.png', async (route) => {
    const source = process.env.JOURNAL_AVATAR_DIRECTORY;
    if (source)
      await route.fulfill({
        path: `${source}/${new URL(route.request().url()).pathname.split('/fixture-')[1]}`,
      });
    else await route.fulfill({ status: 404 });
  });
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/journal/tutor') return route.fulfill({ json: preferences(route.request()) });
    const responses: Record<string, unknown> = {
      '/api/convolab/auth/me': {
        id: 'reader',
        name: 'Andrew',
        role: 'user',
        email: 'reader@example.test',
        onboardingCompleted: true,
      },
      '/api/feature-flags': {
        id: 'flags',
        flashcardsEnabled: false,
        readingsEnabled: false,
        studyTimeEnabled: false,
      },
      '/api/journal/entries': { data: [entry], nextCursor: null },
      [`/api/journal/entries/${entry.id}`]: { data: entry },
      [`/api/journal/entries/${entry.id}/analysis`]: {
        data: correction
          ? {
              ...analysis,
              result: {
                ...analysis.result,
                segments: [
                  {
                    text: 'レッソンが取り消した',
                    reading: 'レッソンが取[と]り消[け]した',
                    kind: 'correction',
                    replacement: 'レッスンが中止になった',
                    replacementReading: 'レッスンが中止[ちゅうし]になった',
                    explanation:
                      'Use レッスン for the spelling. 中止になった means **was canceled** and fits a scheduled lesson. With が取り消した, the lesson itself would be doing the canceling. 留学生体験授業 describes a student trial lesson.',
                    explanationReading:
                      'Use レッスン for the spelling. 中止になった means **was canceled** and fits a scheduled lesson. With が取り消した, the lesson itself would be doing the canceling. 留学生[りゅうがくせい]体験[たいけん]授業[じゅぎょう] describes a student trial lesson.',
                  },
                ],
              },
            }
          : analysis,
        entry,
      },
      [`/api/journal/entries/${entry.id}/conversation`]: { data: [] },
      [`/api/journal/entries/${entry.id}/question`]: {
        data: {
          id: 'question',
          text: analysis.result.question,
          reading: analysis.result.questionReading,
          translation: analysis.result.questionTranslation,
          tutor: tutors[0],
        },
      },
      [`/api/journal/entries/${entry.id}/audio`]: { data: { voiceId: 'haru', hasAudio: false } },
      '/api/journal/voices': {
        data: ['Haru', 'Kaito', 'Daichi', 'Aiko', 'Yua', 'Hina'].map((name, index) => ({
          id: name.toLowerCase(),
          name,
          avatarUrl: `/fixture-${['male-01', 'male-02', 'male-03', 'female-03', 'female-02', 'female-01'][index]}-v2.png`,
        })),
      },
    };
    await route.fulfill({ json: responses[path] ?? { data: [] } });
  });
  await page.goto(`/app/journal/${entry.id}`);
  await expect(page.getByRole('button', { name: 'Contents', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Hana, your tutor' })).toBeVisible();
  await page.getByRole('button', { name: 'Final', exact: true }).click();
  await expect(page.locator('.journal-narrator-avatar')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('Contents, entry actions, and account preferences stay at their proper levels', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await fixture(page);
  await page.screenshot({ path: info.outputPath('desktop-contents.png'), fullPage: true });
  const nav = page.locator('.journal-topbar');
  await expect(nav.getByRole('button', { name: 'Contents', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: /New entry/ })).toHaveCount(0);
  await expect(nav.getByRole('button', { name: 'Final', exact: true })).toHaveCount(0);
  const logo = await nav.getByRole('link', { name: 'ConvoLab Journal home' }).boundingBox();
  const account = await nav.getByRole('button', { name: 'Account menu' }).boundingBox();
  expect(logo!.x).toBeLessThan(40);
  expect(1440 - account!.x - account!.width).toBeLessThan(40);
  await nav.getByRole('button', { name: 'Contents', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Contents' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav.getByRole('button', { name: 'Contents', exact: true })).toBeFocused();
  const entryMenu = page.getByLabel('More journal options').first();
  await entryMenu.click();
  const voice = page.getByRole('button', { name: 'Narration voice' });
  await voice.click();
  await page
    .getByRole('dialog', { name: 'Choose your narration voice' })
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(voice).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(entryMenu).toBeFocused();
  const accountMenu = nav.getByRole('button', { name: 'Account menu' });
  await accountMenu.click();
  await page.getByRole('button', { name: 'Appearance', exact: true }).click();
  await page.getByRole('button', { name: 'Sans-serif', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Journal appearance' })).toBeVisible();
  await page.getByRole('button', { name: 'Close appearance' }).click();
  await expect(page.getByRole('button', { name: 'Appearance', exact: true })).toBeFocused();
  const preferences = page.getByRole('button', { name: 'Tutor preferences', exact: true });
  await preferences.click();
  const dialog = page.getByRole('dialog', { name: 'Tutor preferences' });
  const ren = dialog.getByRole('button', { name: 'Ren (M)' });
  await ren.click();
  await expect(ren).toHaveAttribute('aria-pressed', 'true');
  const thorough = dialog.getByRole('button', { name: /^Thorough/ });
  await thorough.click();
  await expect(thorough).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Close tutor preferences' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('img', { name: 'Hana, your tutor' })).toBeVisible();
  await expect(preferences).not.toBeVisible();
  await expect(accountMenu).toBeFocused();
  await accountMenu.click();
  await expect(preferences).toContainText('Ren · Thorough');
  await preferences.click();
  await expect(thorough).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(accountMenu).toBeFocused();
  await expect(preferences).not.toBeVisible();
  await page.getByLabel('More journal options').first().click();
  await page.getByRole('button', { name: 'Edit final text' }).click();
  await expect(nav.getByRole('button', { name: 'Contents', exact: true })).toBeDisabled();
});

test('tutor preferences recover from a failed save and persist across a reload', async ({
  page,
}) => {
  await fixture(page);
  const menu = page.getByRole('button', { name: 'Account menu', exact: true });
  const opener = page.getByRole('button', { name: 'Tutor preferences', exact: true });
  await menu.click();
  await expect(opener).toHaveAccessibleDescription('Hana · Balanced');
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Tutor preferences' });
  const gentle = dialog.getByRole('button', { name: /^Gentle/ });
  await page.route('**/api/journal/tutor', (route) => route.fulfill({ status: 503 }), { times: 1 });
  await gentle.click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^Balanced/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(gentle).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.click(5, 5);
  await expect(menu).toBeFocused();
  await expect(opener).not.toBeVisible();
  await page.reload();
  await menu.click();
  await expect(opener).toHaveAccessibleDescription('Hana · Gentle');
  await opener.click();
  await expect(gentle).toHaveAttribute('aria-pressed', 'true');
});

test('a tutor reply uses notebook paper and restores multiline writing on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await fixture(page);
  const reply = page
    .getByRole('article', { name: 'Reply notebook' })
    .getByRole('textbox', { name: 'Your answer' });
  await expect(reply).toHaveValue('昨日');
  await expect(page.getByRole('region', { name: 'Continue the conversation' })).toHaveCSS(
    'border-top-color',
    'rgb(182, 205, 229)'
  );
  await expect(reply).toHaveAttribute('placeholder', '返事を書く…');
  const answer = '先生、ありがとうございます。\n次は友達と京都へ行きたいです。'.repeat(5);
  await reply.fill(answer);
  await expect
    .poll(() => reply.evaluate((field) => field.scrollHeight - field.clientHeight))
    .toBeLessThanOrEqual(1);
  await page.reload();
  await expect(reply).toHaveValue(answer);
});

test('phone header fits and the larger illustrated Listen bars stay attached to entries', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page);
  await page.screenshot({ path: info.outputPath('phone-contents.png'), fullPage: true });
  for (const width of [390, 375, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    for (const name of ['Contents', 'Account menu']) {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
  }
});

test('Journal serif settings keep account actions usable on desktop and phones', async ({
  page,
}, info) => {
  await fixture(page);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const account = page.getByRole('button', { name: 'Account menu', exact: true });
    await expect(account.locator('.journal-account-avatar')).toHaveCSS('font-family', /Anton/);
    await account.click();
    await expect(page.getByTestId('user-menu-item-credits')).toHaveCount(0);
    await page.getByTestId('user-menu-item-settings').click();
    const dialog = page.getByRole('dialog', { name: 'Settings', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Account', exact: true })).toHaveCSS(
      'font-family',
      /Crimson Pro/
    );
    await expect(dialog.getByRole('heading', { name: 'Settings', exact: true })).toHaveCSS(
      'font-family',
      /Crimson Pro/
    );
    for (const name of ['Edit profile', 'Change password', 'Sign out', 'Delete account']) {
      const box = await dialog.getByRole('button', { name, exact: true }).boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: info.outputPath(`settings-${width}.png`) });
    await dialog.getByRole('button', { name: 'Edit profile' }).click();
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue('reader@example.test');
    await page.getByRole('button', { name: 'Back to settings' }).click();
    await expect(dialog.getByRole('button', { name: 'Edit profile' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(account).toBeFocused();
  }
});

test('copy confirmation sits above the menu on Draft and Final', async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page);
  for (const version of ['Draft', 'Final']) {
    await page.getByRole('button', { name: version, exact: true }).click();
    const options = page.getByLabel('More journal options').first();
    await options.click();
    await page
      .getByRole('button', { name: `Copy text (Copy ${version.toLowerCase()} text)` })
      .click();
    const toast = page.getByText('Text copied', { exact: true });
    await expect(toast).toBeVisible();
    await expect(options).toBeFocused();
    const confirmation = (await toast.boundingBox())!;
    const trigger = (await options.boundingBox())!;
    expect(confirmation.y + confirmation.height).toBeLessThanOrEqual(trigger.y);
    expect(confirmation.x).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(entry.body);
    await page.screenshot({ path: info.outputPath(`copy-${version.toLowerCase()}.png`) });
    await expect(toast).not.toBeVisible({ timeout: 3500 });
  }
});

test('mixed-language correction stays readable inside rounded paper', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, true);
  await page.getByRole('button', { name: 'Draft', exact: true }).click();
  await page.getByRole('button', { name: /^Correction: Replace/ }).click();
  const popup = page.getByRole('dialog', { name: 'Correction', exact: true });
  await expect(popup).toBeVisible();
  await expect(popup).toContainText('canceling');
  const edge = await popup.evaluate((el) => getComputedStyle(el).borderTopColor);
  await expect(popup.locator('.journal-note-pointer path')).toHaveCSS('stroke', edge);
  const box = (await popup.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: info.outputPath('correction.png') });
});

test('adjacent long readings keep their own space inside the correction', async ({
  page,
}, info) => {
  await fixture(page, true);
  await page.getByRole('button', { name: 'Draft', exact: true }).click();
  const anchor = page.getByRole('button', { name: /^Correction: Replace/ });
  const popup = page.getByRole('dialog', { name: 'Correction', exact: true });
  await anchor.focus();
  await expect(popup).toBeVisible();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(anchor).toBeFocused();
    await expect
      .poll(async () => {
        const box = await popup.boundingBox();
        return Boolean(box && box.x >= 0 && box.x + box.width <= width);
      })
      .toBe(true);
    await expect(popup).toBeVisible();
    const readings = await popup.locator('.journal-explanation rt').evaluateAll((elements) =>
      elements.map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const { left, right, top, bottom } = range.getBoundingClientRect();
        const base = element.previousElementSibling!.getBoundingClientRect();
        return { left, right, top, bottom, baseTop: base.top };
      })
    );
    expect(readings).toHaveLength(3);
    expect(readings.every((reading) => (reading.top + reading.bottom) / 2 < reading.baseTop)).toBe(
      true
    );
    for (let i = 1; i < readings.length; i += 1) {
      const previous = readings[i - 1];
      const current = readings[i];
      expect(current.left >= previous.right - 0.5 || current.top >= previous.bottom).toBe(true);
    }
    await page.screenshot({ path: info.outputPath(`adjacent-readings-${width}.png`) });
  }
});

test('entry actions and confirmation stay clickable above Contents', async ({ page }, info) => {
  await fixture(page);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    const contents = page.getByRole('dialog', { name: 'Contents', exact: true });
    const actions = contents.getByRole('button', { name: `Actions for ${entry.title}` });
    await actions.click();
    const menu = page.getByRole('menu', { name: 'Entry actions' });
    await expect(menu.getByRole('menuitem', { name: 'Rename' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(contents).toBeVisible();
    await expect(actions).toBeFocused();
    await actions.click();
    await menu.getByRole('menuitem', { name: 'Delete' }).click();
    const confirmation = page.getByRole('dialog', { name: 'Delete this entry?' });
    await expect(confirmation).toBeVisible();
    await page.screenshot({ path: info.outputPath(`delete-confirmation-${width}.png`) });
    await confirmation.getByRole('button', { name: 'Keep entry' }).click();
    await expect(actions).toBeFocused();
    await actions.click();
    await menu.getByRole('menuitem', { name: 'Rename' }).click();
    await page.screenshot({ path: info.outputPath(`rename-confirmation-${width}.png`) });
    await page
      .getByRole('dialog', { name: 'Rename entry' })
      .getByRole('button', { name: 'Cancel' })
      .click();
    await expect(actions).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(contents).not.toBeVisible();
  }
});

test('correction furigana spans the kanji at each notebook size', async ({ page }, info) => {
  await fixture(page);
  await page.route(`**/api/journal/entries/${entry.id}/analysis`, (route) =>
    route.fulfill({
      json: {
        data: {
          ...analysis,
          result: {
            ...analysis.result,
            segments: [
              {
                text: 'もう日本語を',
                reading: 'もう日本語[にほんご]を',
                kind: 'correction',
                replacement: '日本語も',
                replacementReading: '日本語[にほんご]も',
                explanation: 'Put も after 日本語 to express also.',
              },
            ],
          },
        },
        entry,
      },
    })
  );
  for (const size of [16, 26, 30]) {
    await page.setViewportSize({ width: size === 26 ? 1440 : 390, height: 900 });
    await page.evaluate(
      (size) =>
        localStorage.setItem(
          'convolab:journal:typography:v1',
          JSON.stringify({ font: 'klee', size })
        ),
      size
    );
    await page.reload();
    await page.getByRole('button', { name: 'Draft', exact: true }).click();
    await page.getByRole('button', { name: /^Correction: Replace/ }).click();
    const popup = page.getByRole('dialog', { name: 'Correction', exact: true });
    await expect(popup).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const offsets = await popup.locator('.journal-correction ruby').evaluateAll((words) =>
      words.map((word) => {
        const base = word.querySelector('span')!;
        const reading = word.querySelector('rt')!;
        const firstKana = document.createRange();
        firstKana.setStart(reading.firstChild!, 0);
        firstKana.setEnd(reading.firstChild!, 1);
        // Range widths include justification space; full-width kana ink occupies one em.
        const kanaCenter =
          firstKana.getBoundingClientRect().left +
          parseFloat(getComputedStyle(reading).fontSize) / 2;
        const kanjiCenter =
          base.getBoundingClientRect().left + parseFloat(getComputedStyle(base).fontSize) / 2;
        return Math.abs(kanaCenter - kanjiCenter);
      })
    );
    expect(offsets).toHaveLength(2);
    expect(offsets.every((offset) => offset < 1)).toBe(true);
    await page.screenshot({ path: info.outputPath(`aligned-correction-${size}.png`) });
  }
});

test('Journal font settings fit phones and preserve live typography changes', async ({
  page,
}, info) => {
  await fixture(page);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    const appearance = page.getByRole('button', { name: 'Appearance', exact: true });
    await appearance.click();
    const dialog = page.getByRole('dialog', { name: 'Journal appearance' });
    await dialog.getByRole('button', { name: 'Serif', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Serif', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    const slider = dialog.getByRole('slider');
    const nextSize = Number(await slider.inputValue()) + 1;
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveValue(String(nextSize));
    await expect(dialog.getByLabel('Font preview')).toHaveCSS('font-size', `${nextSize}px`);
    await expect(dialog.getByLabel('Font preview')).toHaveText('今日はいい一日でした。');
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    );
    await page.screenshot({ path: info.outputPath(`font-settings-${width}.png`) });
    await dialog.getByRole('button', { name: 'Close appearance' }).click();
    await expect(appearance).toBeFocused();
    await page.keyboard.press('Escape');
  }
  await page.reload();
  await page.setViewportSize({ width: 320, height: 480 });
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Appearance', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Journal appearance' });
  await expect(dialog.getByRole('button', { name: 'Serif', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(dialog.getByRole('slider')).toHaveValue('29');
  await dialog.getByRole('slider').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('slider')).toHaveValue('28');
  await dialog.getByRole('button', { name: 'Close appearance' }).click();
  await expect(dialog).not.toBeVisible();
});

async function waitForPortraits(dialog: Locator) {
  await dialog.locator('img').evaluateAll(async (images) => {
    await Promise.all(images.map((image) => (image as HTMLImageElement).decode().catch(() => {})));
  });
}

test('voice and tutor choosers share Journal styling and preserve selection', async ({
  page,
}, info) => {
  await fixture(page);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const options = page.getByLabel('More journal options').first();
    await options.click();
    const voice = page.getByRole('button', { name: 'Narration voice' });
    await voice.click();
    const chooser = page.getByRole('dialog', { name: 'Choose your narration voice' });
    await expect(chooser.getByRole('heading')).toHaveCSS('font-family', /Crimson Pro/);
    await chooser.getByRole('button', { name: 'Aiko', exact: true }).click();
    await expect(chooser).not.toBeVisible();
    await expect(voice).toBeFocused();
    await voice.click();
    await expect(chooser.getByRole('button', { name: 'Aiko', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(await chooser.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    );
    await waitForPortraits(chooser);
    await page.screenshot({ path: info.outputPath(`voices-${width}.png`) });
    await chooser.screenshot({ path: info.outputPath(`voices-detail-${width}.png`) });
    await chooser.getByRole('button', { name: 'Cancel' }).click();
    await page.keyboard.press('Escape');
    const accountMenu = page.getByRole('button', { name: 'Account menu', exact: true });
    await accountMenu.click();
    const tutor = page.getByRole('button', { name: 'Tutor preferences', exact: true });
    await tutor.click();
    await expect(page.locator('.workspace-account-menu')).toBeHidden();
    const tutors = page.getByRole('dialog', { name: 'Tutor preferences' });
    expect(await tutors.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    );
    const close = tutors.getByRole('button', { name: 'Close tutor preferences' });
    await expect(close).toHaveCount(1);
    await waitForPortraits(tutors);
    await page.screenshot({ path: info.outputPath(`tutors-${width}.png`) });
    await tutors.screenshot({ path: info.outputPath(`tutors-detail-${width}.png`) });
    await tutors.getByRole('button', { name: 'Ren (M)' }).click();
    await expect(tutors.getByRole('button', { name: 'Ren (M)' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await close.click();
    await expect(tutors).not.toBeVisible();
    await expect(accountMenu).toBeFocused();
    await expect(tutor).not.toBeVisible();
    await page.screenshot({ path: info.outputPath(`tutor-closed-${width}.png`) });
    await accountMenu.click();
    await expect(tutor).toHaveAccessibleDescription('Ren · Balanced');
    await page.screenshot({ path: info.outputPath(`tutor-menu-${width}.png`) });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await page.getByRole('button', { name: `Actions for ${entry.title}` }).click();
    const menu = page.getByRole('menu', { name: 'Entry actions' });
    await expect(menu).toHaveCSS('font-family', /Crimson Pro/);
    await page.screenshot({ path: info.outputPath(`entry-menu-${width}.png`) });
    await menu.screenshot({ path: info.outputPath(`entry-menu-detail-${width}.png`) });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }
});

async function clarificationFixture(page: Page) {
  let savedEntry = { ...entry };
  await page.route('**/api/journal/entries/*', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    const draft = route.request().postDataJSON();
    const id = new URL(route.request().url()).pathname.split('/').at(-1)!;
    savedEntry = { ...entry, ...draft, id, version: 1 };
    await route.fulfill({ json: { data: savedEntry } });
  });
  await page.route('**/api/journal/entries/*/analysis', (route) =>
    route.fulfill({ json: { data: null, entry: savedEntry } })
  );
  await page.route('**/api/journal/entries/*/clarification', (route) =>
    route.fulfill({
      json: {
        data: {
          id: 'meaning',
          sourceVersion: 1,
          revision: 0,
          status: 'waiting',
          error: null,
          updatedAt: entry.updatedAt,
          question: {
            id: 'drive',
            prompt: 'Who was driving?',
            choices: ['I was driving', 'Molly was driving'],
          },
        },
      },
    })
  );
  await page.route('**/api/journal/entries/*/clarification/*/answer', (route) =>
    route.fulfill({ status: 503, json: { message: 'Please try again.' } })
  );
}

test('draft dismissal and clarification keep Journal styling and writing intact', async ({
  page,
}, info) => {
  await fixture(page);
  await clarificationFixture(page);
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await page.getByRole('button', { name: 'New entry', exact: true }).click();
  const writing = page.getByRole('textbox', { name: 'Journal entry in Japanese' });
  await writing.fill('今日は友達と車で出かけた。');
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: info.outputPath(`draft-actions-${width}.png`) });
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Keep this draft?' });
    await expect(dialog.getByRole('heading')).toHaveCSS('font-family', /Crimson Pro/);
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    );
    const bounds = (await dialog.boundingBox())!;
    expect(Math.abs(bounds.y + bounds.height / 2 - 450)).toBeLessThan(2);
    await page.screenshot({ path: info.outputPath(`keep-draft-${width}.png`) });
    await dialog.screenshot({ path: info.outputPath(`keep-draft-detail-${width}.png`) });
    await dialog.getByRole('button', { name: 'Continue writing' }).click();
    await expect(writing).toHaveValue('今日は友達と車で出かけた。');
  }
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  const clarification = page.getByRole('region', { name: 'Clarify your meaning' });
  await clarification.getByRole('radio', { name: 'Something else' }).check();
  await clarification.getByRole('textbox', { name: 'Your answer' }).fill('My friend was driving.');
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await page.screenshot({ path: info.outputPath(`clarification-${width}.png`) });
    await clarification.screenshot({ path: info.outputPath(`clarification-detail-${width}.png`) });
  }
  await clarification.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(clarification.getByRole('alert')).toBeVisible();
  await clarification.getByRole('button', { name: 'Back to draft' }).click();
  await expect(writing).toHaveValue('今日は友達と車で出かけた。');
});

test('reopening a cached entry adopts writing changed on another device', async ({
  page,
}, info) => {
  await fixture(page);
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await page.getByRole('button', { name: 'New entry', exact: true }).click();
  const latest = { ...entry, version: 4, body: '別の端末で新しく書きました。' };
  let releaseEntry!: () => void;
  const pendingEntry = new Promise<void>((resolve) => {
    releaseEntry = resolve;
  });
  await page.route(`**/api/journal/entries/${entry.id}`, async (route) => {
    await pendingEntry;
    await route.fulfill({ json: { data: latest } });
  });
  await page.route(`**/api/journal/entries/${entry.id}/analysis`, (route) =>
    route.fulfill({ json: { data: null, entry: latest } })
  );
  try {
    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await page.getByRole('link', { name: new RegExp(entry.title) }).click();
    const writing = page.getByRole('textbox', { name: 'Journal entry in Japanese' });
    await expect(writing).toHaveValue(latest.body);
    await page.screenshot({
      path: info.outputPath('remote-edit-after-reopen.png'),
      fullPage: true,
    });
  } finally {
    releaseEntry();
  }
});
