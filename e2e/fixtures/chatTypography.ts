import { expect, type Locator, type Page } from '@playwright/test';

function typeStyle(element: Element) {
  const { fontFamily, fontSize, fontWeight } = getComputedStyle(element);
  return { fontFamily, fontSize, fontWeight };
}

export async function expectMatchingChatType(page: Page, tutor: Locator) {
  const learner = page.locator('.practice-row--learner .practice-answer').last();
  await expect(learner).toBeVisible();
  await expect(tutor).toBeVisible();
  expect(await tutor.evaluate(typeStyle)).toEqual(await learner.evaluate(typeStyle));
}
