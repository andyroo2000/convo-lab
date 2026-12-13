import { describe, expect, it } from 'vitest';
import { practiceReply, presentFeedback } from '../learnFeedback';
import type { LearnTurn } from '../types';

const answer: LearnTurn = {
  id: 'reply',
  kind: 'answer',
  stepKey: 'exercise:1',
  correct: true,
  text: 'とおり',
  message: 'You used the noun directly.',
  segments: [],
  practiceOffer: 'more',
};

describe('A tutor’s response', () => {
  it('rotates wording and reactions with stable replay and no consecutive repeats', () => {
    const saved = Array.from({ length: 18 }, (_, i) => ({ ...answer, id: String(i) }));
    const rows = presentFeedback(saved);
    expect(presentFeedback(saved)).toEqual(rows);
    expect(rows[0].message).toBe('That’s right! You used the noun directly.');
    expect(saved[0].message).toBe(answer.message);
    rows.slice(2).forEach((turn, index) => {
      const recent = rows.slice(index, index + 2);
      expect(turn.invitation).toMatch(/\?$/);
      expect(recent.map((r) => r.invitation)).not.toContain(turn.invitation);
      expect(recent.map((r) => r.reaction?.emoji)).not.toContain(turn.reaction?.emoji);
      expect(recent.map((r) => r.message)).not.toContain(turn.message);
    });
  });

  it('reserves praise for an accepted answer and avoids a double confirmation', () => {
    const confirmed = { ...answer, message: 'Exactly! You kept the noun.' };
    const [accepted, retry, question] = presentFeedback([
      confirmed,
      { ...answer, correct: false, practiceOffer: undefined },
      { ...answer, kind: 'clarify', practiceOffer: undefined },
    ]);
    expect(accepted.message).toBe(confirmed.message);
    expect(accepted.reaction?.fresh).toBe(false);
    expect(retry.reaction).toBeUndefined();
    expect(question.reaction).toBeUndefined();
    expect(question.message).toBe(answer.message);
  });

  it('waits for the Journal clock before reacting and for feedback before inviting', () => {
    const frame = { receiptId: answer.id, reacted: false };
    expect(presentFeedback([answer], frame)[0].reaction).toBeUndefined();
    const [live] = presentFeedback([answer], { ...frame, reacted: true });
    expect(live.reaction?.fresh).toBe(true);
    expect(live.invitation).toBeUndefined();
    expect(presentFeedback([answer])[0].invitation).toBeTruthy();
  });

  it.each([
    ['Yes, please! ', 'practice'],
    ['はい、お願いします。', 'practice'],
    ['もう一問！', 'practice'],
    ['No, thanks.\n', 'skipPractice'],
    ['いいえ', 'skipPractice'],
    ['次へ', 'skipPractice'],
    ['Yes, but why?', 'message'],
    ['はい、でもどうして？', 'message'],
    ['No?', 'message'],
  ])('handles “%s” as %s during an invitation', (text, action) => {
    expect(practiceReply(text)).toBe(action);
  });
});
