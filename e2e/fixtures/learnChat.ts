import { expect, type Page } from '@playwright/test';
import type { LearnLesson, LearnPrompt, LearnSession } from '../../client/src/features/learn/types';
import { journalKeyboardFixture } from './journalKeyboard';

// Public Quartet 1 prompts from the Learn catalog. The workbook resumes at Ready.
export const toieba: LearnLesson = {
  id: 'quartet-1-toieba',
  title: 'Nといえば',
  subtitle: 'Speaking of that…',
  source: 'Quartet 1 · Chapter 1 · Textbook p. 8 · §1',
  reference:
    'Noun + といえば: something brings an association to mind, or introduces a related topic.',
  exerciseCount: 0,
  checkCount: 4,
};
export const nara: LearnLesson = {
  id: 'quartet-1-nara',
  title: '〜なら',
  subtitle: 'If that’s the case. As for that.',
  source: 'Quartet 1 · Chapter 1 · Textbook pp. 8–9 · §2 · Workbook p. 13',
  reference:
    'Plain form + なら; drop present だ after nouns and な-adjectives. Use it to respond to a situation, pick up a topic, or contrast an available alternative.',
  exerciseCount: 7,
  checkCount: 9,
};
export const checks = [
  {
    id: 'sapporo',
    teaching: {
      title: 'Something brings another idea to mind.',
      explanation:
        'といえば means “speaking of…” or “when you mention…”. A says they’re going to Sapporo, and B picks up that place name and says what it brings to mind: beer. Connect といえば directly to the noun.',
      example: {
        japanese:
          'A：夏休[なつやす]みに札幌[さっぽろ]に行[い]くんだ。\nB：へえ。札幌[さっぽろ]といえば、やっぱりビールだよね！',
        english:
          'A: I’m going to Sapporo during summer break.\nB: Oh, speaking of Sapporo, beer is what comes to mind!',
      },
    },
    prompt: 'Does that make sense so far?',
    source: 'Textbook p. 8 · §1 opening dialogue',
  },
  {
    id: 'sushi',
    teaching: {
      title: 'It can express a familiar association.',
      explanation:
        'The noun phrase before といえば can be longer than a single word. Here, “Japanese food that is popular worldwide” brings sushi to mind. The speaker is offering the example they think of first, rather than defining all Japanese food.',
      example: {
        japanese: '世界[せかい]で人気[にんき]がある日本料理[にほんりょうり]といえば、すしだろう。',
        english:
          'When it comes to Japanese food that is popular worldwide, sushi is probably what comes to mind.',
      },
    },
    prompt: 'Does that make sense so far?',
    source: 'Textbook p. 8 · §1 example 1',
  },
  {
    id: 'languages',
    teaching: {
      title: 'Different people can think of different examples.',
      explanation:
        'The teacher asks which language comes to mind as difficult. The students give different answers. といえば introduces the association; it doesn’t require everyone to share the same opinion.',
      example: {
        japanese:
          '先生[せんせい]：みなさん。難[むずか]しい外国語[がいこくご]といえば、何語[なにご]だと思[おも]いますか。\n学生[がくせい]A：中国語[ちゅうごくご]だと思[おも]います。\n学生[がくせい]B：私[わたし]はギリシア語[ご]だと思[おも]います。',
        english:
          'Teacher: Which language comes to mind when you think of difficult foreign languages?\nStudent A: Chinese, I think.\nStudent B: I think of Greek.',
      },
    },
    prompt: 'Does that make sense so far?',
    source: 'Textbook p. 8 · §1 example 2',
  },
  {
    id: 'winter',
    teaching: {
      title: 'You can pick up a related topic.',
      explanation:
        'B takes the idea of winter from A’s winter-break plans and connects it with hot springs. This is a natural way to continue a conversation: pick up a noun or idea, then add an association.',
      example: {
        japanese:
          'A：冬休[ふゆやす]みに温泉[おんせん]に行[い]くんです。\nB：いいですね。日本[にほん]の冬[ふゆ]といえば、温泉[おんせん]ですよね。',
        english:
          'A: I’m going to a hot spring during winter break.\nB: That sounds nice. Winter in Japan makes you think of hot springs, doesn’t it?',
      },
    },
    prompt: 'Does that make sense so far?',
    source: 'Textbook p. 8 · §1 example 3',
  },
];
export const workbook = [
  '留学生[りゅうがくせい]：ちょっと郵便局[ゆうびんきょく]に行[い]ってきます。\nホストマザー：＿＿＿＿なら、切手[きって]を買[か]ってきて。',
  'A：ああ、頭[あたま]が痛[いた]い……。\nB：＿＿＿＿、＿＿＿＿ほうがいいですよ。',
  'A：あれ？私[わたし]のめがねがない！\nB：＿＿＿＿なら、テレビの上[うえ]にあったよ。',
  'A：だれを探[さが]してるの？\nB：グエンさん。一緒[いっしょ]にお昼[ひる]ご飯[はん]を食[た]べようって言[い]ってたんだけど。\nA：＿＿＿＿、＿＿＿＿よ。',
  'A：この近[ちか]くに、スーパーはありませんか？\nB：スーパーはないですねえ。でも、＿＿＿＿なら、＿＿＿＿。',
  'A：土曜日[どようび]に映画[えいが]見[み]に行[い]かない？\nB：土曜日[どようび]はバイトなんだ。＿＿＿＿、＿＿＿＿んだけど…。',
  'A：おいしいケーキが食[た]べたいなあ。\nB：＿＿＿＿、＿＿＿＿。',
].map((prompt, i) => ({
  id: 'nara-' + (i + 1),
  prompt,
  source: 'Workbook p. 13 · §2 (' + (i + 1) + ')',
  instruction: 'Complete the conversation using 〜なら.',
}));

type Step = { phase: LearnSession['state']['phase']; index: number; prompt: LearnPrompt | null };

function stepsFor(lesson: LearnLesson): Step[] {
  const steps: Step[] = lesson.exerciseCount
    ? [
        { phase: 'ready', index: 0, prompt: null },
        ...workbook.map((prompt, index) => ({ phase: 'exercise' as const, index, prompt })),
      ]
    : checks.map((prompt, index) => ({ phase: 'check', index, prompt }));
  return [...steps, { phase: 'complete', index: 0, prompt: null }];
}

function annotations(text: string): LearnSession['state']['turns'][number]['segments'] {
  const plain = {
    text,
    reading: text,
    kind: 'plain' as const,
    suggestion: null,
    suggestionReading: null,
    explanation: null,
    explanationReading: null,
  };
  if (text !== '郵便局に行きます') return [plain];
  return [
    {
      text,
      reading: '郵便局[ゆうびんきょく]に行[い]きます',
      kind: 'correction',
      suggestion: '郵便局に行く',
      suggestionReading: '郵便局[ゆうびんきょく]に行[い]く',
      explanation: 'Use the plain form before なら.',
      explanationReading: 'Use the plain form before なら.',
    },
  ];
}

function reply(session: LearnSession, text: string, message: string) {
  const { phase, index, turns } = session.state;
  const answering = phase === 'exercise';
  turns.push({
    id: 'turn-' + turns.length,
    stepKey: phase + ':' + index,
    kind: answering ? 'answer' : 'clarify',
    prompt: session.prompt,
    text,
    message,
    segments: answering ? annotations(text) : [],
  });
  session.state.answered = answering;
}

const conversation = [
  ['Can I use a place name?', 'Yes, try pairing Sapporo with something it makes you think of.'],
  ['札幌といえば、雪ですね。', 'That works. Snow is a natural association with Sapporo.'],
  ['Can it be a personal memory?', 'Absolutely. The association can be yours alone.'],
  [
    '札幌といえば、家族旅行を思い出す。',
    'That sounds natural. Your family trip comes to mind when you hear Sapporo.',
  ],
];

export async function openLesson(page: Page, lesson: LearnLesson, history = false) {
  await journalKeyboardFixture(page);
  await page.addInitScript(() => localStorage.setItem('convolab:journal-keyboard:v1', 'device'));
  await page.route('**/api/convolab/feature-availability', (route) =>
    route.fulfill({ json: { learnEnabled: true, flashcardsEnabled: true } })
  );
  const steps = stepsFor(lesson);
  let cursor = 0;
  const session: LearnSession = {
    id: 'lesson-session',
    lessonId: lesson.id,
    version: 1,
    busy: false,
    updatedAt: '2026-12-12T10:00:00Z',
    prompt: steps[0].prompt,
    state: { phase: steps[0].phase, index: 0, answered: false, turns: [] },
  };
  if (history) for (const [text, message] of conversation) reply(session, text, message);
  const current = () => {
    const { phase, answered } = session.state;
    const nextStep = phase === 'exercise' && !answered ? null : (steps[cursor + 1] ?? null);
    return { data: { ...session, nextStep } };
  };
  await page.route('**/api/learn/lessons', (route) =>
    route.fulfill({ json: { lessons: [lesson], sessions: [current().data] } })
  );
  await page.route('**/api/learn/lessons/' + lesson.id + '/session', (route) =>
    route.fulfill({ json: current() })
  );
  const path = '**/api/learn/sessions/' + session.id;
  await page.route(path, (route) => route.fulfill({ json: current() }));
  await page.route(path + '/turn', (route) => {
    const { action, text, expectedVersion } = route.request().postDataJSON();
    expect(expectedVersion).toBe(session.version);
    if (action === 'message')
      reply(
        session,
        text,
        session.prompt?.id === 'nara-1'
          ? 'You have the right idea. Try changing the verb ending.'
          : lesson.exerciseCount
            ? 'That fits the conversation.'
            : 'Yes, you can also use a longer noun phrase.'
      );
    else {
      expect(['next', 'review']).toContain(action);
      cursor = action === 'review' ? 0 : cursor + 1;
      const { phase, index, prompt } = steps[cursor];
      if (action === 'review') Object.assign(session.state, { reviewing: true, reviewRun: 1 });
      Object.assign(session.state, { phase, index, answered: false });
      session.prompt = prompt;
    }
    session.version++;
    return route.fulfill({ json: current() });
  });
  await page.goto('/app/learn/' + lesson.id);
}
