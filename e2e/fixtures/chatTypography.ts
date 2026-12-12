import { expect, type Locator, type Page } from '@playwright/test';

function typeStyle(element: Element) {
  const { fontFamily, fontSize, fontWeight } = getComputedStyle(element);
  return { fontFamily, fontSize, fontWeight };
}

export async function expectMatchingChatType(page: Page, tutor: Locator) {
  const learner = page.locator('.practice-row--learner .practice-answer').last();
  await expect(learner).toBeVisible();
  await expect(tutor).toBeVisible();
  const answer = await learner.evaluate(typeStyle);
  const speech = await tutor.evaluate(typeStyle);
  expect(speech.fontFamily).toMatch(/^"Crimson Pro", /);
  expect(speech.fontFamily).toContain(answer.fontFamily);
  expect(speech.fontSize).toEqual(answer.fontSize);
  const examples = page.locator('.practice-row--tutor .practice-example p');
  for (const example of await examples.all()) {
    await expect(example).toHaveCSS('font-size', speech.fontSize);
    await expect(example).toHaveCSS('font-family', speech.fontFamily);
  }
}
