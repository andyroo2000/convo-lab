import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClozeContextContent } from '../../lib/clozeContextApi';
import StudyRubyText from './StudyRubyText';
import StudyAudioPlayer from './StudyAudioPlayer';
import { clozeParts } from './clozeContextSelection';

const ClozeContextPreview = ({ content }: { content: ClozeContextContent }) => {
  const { t } = useTranslation('study');
  const [revealed, setRevealed] = useState(false);
  const parts = clozeParts(content);
  return (
    <section
      className="space-y-3 rounded-xl border border-sky-100 p-4"
      aria-label={t('clozeContexts.preview')}
    >
      {revealed ? (
        <>
          <StudyRubyText text={content.reading || content.sentence} className="text-xl" />
          <p>{content.translation}</p>
          <p className="font-semibold">{parts.answer}</p>
          {content.audio_asset_id && (
            <StudyAudioPlayer
              url={`/api/media-assets/${encodeURIComponent(content.audio_asset_id)}/content`}
              label={t('clozeContexts.playAudio')}
            />
          )}
        </>
      ) : (
        <>
          <p className="text-xl">
            {parts.before}
            <span className="inline-block min-w-20 text-center">{'［\u3000］'}</span>
            {parts.after}
          </p>
          {content.cue && <p>{content.cue}</p>}
        </>
      )}
      <button className="app-button-secondary" type="button" onClick={() => setRevealed(!revealed)}>
        {t(revealed ? 'clozeContexts.showFront' : 'focus.reveal')}
      </button>
    </section>
  );
};

export default ClozeContextPreview;
