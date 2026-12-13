import type { Ref } from 'react';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { StudyCardFace, type AudioPlayerHandle } from './StudyCardPreview';

export interface LessonFaceProps {
  card: StudyCardSummary;
  audioRef?: Ref<AudioPlayerHandle>;
}

const StudyLessonFace = ({ card, audioRef }: LessonFaceProps) => (
  <div
    className="flex flex-1 items-center py-3
    [&_.study-card-answer]:space-y-4 [&_.study-card-answer]:text-left [&_.study-card-answer-divider]:hidden
    [&_.study-card-answer>p]:text-center [&_.study-card-answer>p]:normal-case [&_.study-card-answer>p]:tracking-normal [&_.study-card-answer>p]:text-[#596950]
    [&_.study-card-heading]:text-left [&_.study-card-heading]:font-['Noto_Sans_JP',sans-serif]
    [&_.study-card-heading]:text-[clamp(1.375rem,3.35vw,1.875rem)] [&_.study-card-heading]:font-medium
    [&_.study-card-heading]:leading-relaxed [&_.study-card-heading]:!text-[#283b30]
    [&_.study-card-heading:is([data-reading-size=word],[data-reading-size=character])]:text-[clamp(2.5rem,6vw,3.5rem)]
    [&_.study-card-heading:is([data-reading-size=word],[data-reading-size=character],[data-reading-size=phrase])]:text-center
    [&_.study-answer-details]:text-left [&_.study-answer-details]:[overflow-wrap:anywhere]
    [&_.study-answer-details_p]:!text-[#48574a] [&_.study-card-meaning]:text-xl sm:[&_.study-card-meaning]:text-2xl
    [&_.study-answer-details.grid]:grid-cols-1 md:[&_.study-answer-details.grid]:grid-cols-2"
  >
    <StudyCardFace
      card={card}
      layout="mobile-focus"
      side="back"
      answerAudioRef={audioRef}
      inlineAnswerAudio
    />
  </div>
);
export default StudyLessonFace;
