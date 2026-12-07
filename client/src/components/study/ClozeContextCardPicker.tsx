import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { getStudyCards } from '../../hooks/useStudy';
import StudyAudioPlayer from './StudyAudioPlayer';

const SelectedSource = ({
  selected,
  busy,
  onCopy,
}: Pick<Props, 'busy' | 'onCopy'> & { selected: StudyCardSummary }) => {
  const { t } = useTranslation('study');
  const [sameSense, setSameSense] = useState(false);
  const [audioMatches, setAudioMatches] = useState(false);
  const audio = selected.answer.answerAudio ?? selected.prompt.cueAudio;
  return (
    <div className="space-y-2">
      <p>{selected.answer.restoredText || selected.answer.expression}</p>
      <p>{selected.answer.meaning}</p>
      {audio?.id && (
        <StudyAudioPlayer
          url={`/api/media-assets/${encodeURIComponent(audio.id)}/content`}
          label={t('clozeContexts.playAudio')}
        />
      )}
      <label className="block" htmlFor="source-same-sense">
        <input
          type="checkbox"
          id="source-same-sense"
          checked={sameSense}
          onChange={(event) => setSameSense(event.target.checked)}
        />{' '}
        {t('clozeContexts.sameSense')}
      </label>
      <label className="block" htmlFor="source-audio-matches">
        <input
          type="checkbox"
          id="source-audio-matches"
          checked={audioMatches}
          disabled={!audio?.id}
          onChange={(event) => setAudioMatches(event.target.checked)}
        />{' '}
        {t('clozeContexts.audioMatches')}
      </label>
      {!Number.isInteger(selected.revision) && (
        <p role="alert">{t('clozeContexts.retirement.missingRevision')}</p>
      )}
      <p className="text-sm text-gray-600">{t('clozeContexts.keepSource')}</p>
      <button
        className="app-button-primary"
        type="button"
        disabled={busy || !sameSense || !Number.isInteger(selected.revision)}
        onClick={() => onCopy(selected, audioMatches)}
      >
        {t('clozeContexts.copy')}
      </button>
    </div>
  );
};

interface Props {
  busy: boolean;
  onCopy: (card: StudyCardSummary, audioMatches: boolean) => void;
  onPreview: () => void;
}

function cardSentence(card: StudyCardSummary) {
  return card.answer.restoredText || card.answer.expression || card.prompt.cueText;
}

function exposeResults(cards: StudyCardSummary[], onPreview: () => void) {
  if (cards.length) onPreview();
}

const ClozeContextCardPicker = ({ busy, onCopy, onPreview }: Props) => {
  const { t } = useTranslation('study');
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<StudyCardSummary[]>([]);
  const [selected, setSelected] = useState<StudyCardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const select = (card: StudyCardSummary) => {
    try {
      onPreview();
      setSelected(card);
    } catch (failure) {
      setError(String(failure));
    }
  };
  const search = async () => {
    request.current += 1;
    const { current } = request;
    setError(null);
    try {
      const response = await getStudyCards({ q: query, limit: 30 });
      if (current === request.current) {
        exposeResults(response.items, onPreview);
        setCards(response.items);
      }
    } catch (failure) {
      if (current === request.current)
        setError(failure instanceof Error ? failure.message : String(failure));
    }
  };
  return (
    <section
      className="space-y-3 rounded-xl border p-4"
      aria-label={t('clozeContexts.useExisting')}
    >
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-lg border p-2"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t('clozeContexts.search')}
        />
        <button className="app-button-secondary" disabled={busy || !query.trim()} type="submit">
          {t('clozeContexts.search')}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul className="max-h-64 space-y-2 overflow-auto">
        {cards.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              className="w-full rounded-lg border p-3 text-left"
              disabled={busy}
              onClick={() => select(card)}
            >
              {cardSentence(card)}
            </button>
          </li>
        ))}
      </ul>
      {selected && (
        <SelectedSource key={selected.id} selected={selected} busy={busy} onCopy={onCopy} />
      )}
    </section>
  );
};

export default ClozeContextCardPicker;
