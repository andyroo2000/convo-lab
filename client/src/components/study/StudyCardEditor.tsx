import type {
  StudyCardCreationKind,
  StudyCardImagePlacement,
  StudyCardSummary,
  StudyMediaRef,
} from '@languageflow/shared/src/types';
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { useTranslation } from 'react-i18next';

import StudyAudioPlayer from './StudyAudioPlayer';
import type { AudioPlayerHandle } from './StudyAudioPlayer';
import StudyCardAudioSettingsFields from './StudyCardAudioSettingsFields';
import StudyCandidateCardPreviewModal from './StudyCandidatePreview';
import StudyCardFormFields from './StudyCardFormFields';
import StudyCardImageControls from './StudyCardImageControls';
import {
  useStudyCardForm,
  studyCardEditorKind,
  type StudyCardFormPayload,
  type StudyCardFormValues,
} from './studyCardFormModel';
import { getStudyCardAudio, toAssetUrl } from './studyCardUtils';
import { isCapturedDialogueCard } from './studyCapturedSource';

interface StudyCardEditorProps {
  card: StudyCardSummary;
  onCancel: () => void;
  preview?: { open: boolean; onClose: () => void; onEdit: () => void };
  onSave: (payload: {
    prompt: StudyCardSummary['prompt'];
    answer: StudyCardSummary['answer'];
  }) => Promise<void> | void;
  onRegenerateAudio?: (payload: {
    answerAudioVoiceId: string | null;
    answerAudioTextOverride: string | null;
  }) => Promise<StudyCardSummary | void> | StudyCardSummary | void;
  onRegenerateImage?: (payload: {
    imagePrompt: string;
    imageRole: 'prompt' | 'answer' | 'both';
  }) => Promise<StudyCardSummary | void> | StudyCardSummary | void;
  onDelete?: () => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
  isRegeneratingAudio?: boolean;
  isRegeneratingImage?: boolean;
  error?: string | null;
  imagePromptMaxLength?: number;
  defaultAnswerAudioVoiceId?: string;
}

interface CardMediaSnapshot {
  answerAudio: StudyMediaRef | null;
  image: StudyMediaRef | null;
  imageRole: StudyCardImagePlacement;
  imagePrompt: string;
}

interface ImageControlsProps {
  allowGeneration: boolean;
  imageRole: StudyCardImagePlacement;
  imagePrompt: string;
  imagePromptMaxLength?: number;
  imageUrl: string | null;
  isBusy: boolean;
  isRegenerating: boolean;
  canRegenerate: boolean;
  onImagePlacementChange: (placement: StudyCardImagePlacement) => void;
  onImagePromptChange: (prompt: string) => void;
  onRegenerate: () => void;
}

interface AudioPreviewProps {
  answerAudioUrl: string | null;
  filename?: string | null;
  playerRef: MutableRefObject<AudioPlayerHandle | null>;
}

interface CardMediaResetConfig {
  cardResetKey: string;
  snapshotRef: MutableRefObject<CardMediaSnapshot>;
  setAnswerAudio: Dispatch<SetStateAction<StudyMediaRef | null>>;
  setImage: Dispatch<SetStateAction<StudyMediaRef | null>>;
  setImageRole: Dispatch<SetStateAction<StudyCardImagePlacement>>;
  setImagePrompt: Dispatch<SetStateAction<string>>;
  setPlayRequest: Dispatch<SetStateAction<number>>;
}

interface EditorActionsProps {
  isBusy: boolean;
  isDeleting: boolean;
  isRegeneratingAudio: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onDelete?: () => Promise<void> | void;
  onPreview?: () => void;
  onRegenerateAudio?: () => void;
}

function getCardImageRole(card: StudyCardSummary): StudyCardImagePlacement {
  if (card.prompt.cueImage && card.answer.answerImage) return 'both';
  if (card.prompt.cueImage) return 'prompt';
  if (card.answer.answerImage) return 'answer';
  return 'none';
}

function getCardImagePrompt(card: StudyCardSummary): string {
  if (isCapturedDialogueCard(card)) return '';

  const subject =
    card.answer.expression ??
    card.answer.restoredText ??
    card.prompt.cueText ??
    card.answer.meaning ??
    'this study card';
  const meaning = card.answer.meaning ? ` (${card.answer.meaning})` : '';
  return `A clear natural real-world image representing ${subject}${meaning}.`;
}

const getCardResetKey = (card: StudyCardSummary) =>
  [
    card.id,
    card.answer.expression ?? '',
    card.answer.meaning ?? '',
    card.answer.restoredText ?? '',
    card.prompt.cueText ?? '',
  ].join('\u001f');

// Media generation refreshes the server card without replacing unsaved form fields.
const useCardFormSnapshot = (card: StudyCardSummary) => {
  const snapshot = useRef(card);
  if (getCardResetKey(snapshot.current) !== getCardResetKey(card)) snapshot.current = card;
  return snapshot.current;
};

const getCardMediaSnapshot = (card: StudyCardSummary): CardMediaSnapshot => ({
  answerAudio: getStudyCardAudio(card),
  image: card.prompt.cueImage ?? card.answer.answerImage ?? null,
  imageRole: getCardImageRole(card),
  imagePrompt: getCardImagePrompt(card),
});

const useDefaultAnswerVoice = (
  cardResetKey: string,
  defaultVoiceId: string | undefined,
  setValues: Dispatch<SetStateAction<StudyCardFormValues>>
) => {
  useEffect(() => {
    if (!defaultVoiceId) return;
    setValues((current) =>
      current.answerAudioVoiceId ? current : { ...current, answerAudioVoiceId: defaultVoiceId }
    );
  }, [cardResetKey, defaultVoiceId, setValues]);
};

const useCardMediaReset = ({
  cardResetKey,
  snapshotRef,
  setAnswerAudio,
  setImage,
  setImageRole,
  setImagePrompt,
  setPlayRequest,
}: CardMediaResetConfig) => {
  const lastResetKeyRef = useRef(cardResetKey);

  useEffect(() => {
    if (lastResetKeyRef.current === cardResetKey) return;

    const snapshot = snapshotRef.current;
    lastResetKeyRef.current = cardResetKey;
    setAnswerAudio(snapshot.answerAudio);
    setImage(snapshot.image);
    setImageRole(snapshot.imageRole);
    setImagePrompt(snapshot.imagePrompt);
    setPlayRequest(0);
  }, [
    cardResetKey,
    setAnswerAudio,
    setImage,
    setImagePrompt,
    setImageRole,
    setPlayRequest,
    snapshotRef,
  ]);
};

const useRegeneratedAudioPlayback = (
  answerAudioUrl: string | null,
  playRequest: number,
  playerRef: MutableRefObject<AudioPlayerHandle | null>
) => {
  useEffect(() => {
    let animationFrame: number | undefined;
    if (playRequest !== 0) {
      if (answerAudioUrl) {
        animationFrame = window.requestAnimationFrame(() => {
          playerRef.current?.stop();
          playerRef.current?.play().catch(() => {});
        });
      }
    }

    return () => {
      if (animationFrame !== undefined) window.cancelAnimationFrame(animationFrame);
    };
  }, [answerAudioUrl, playRequest, playerRef]);
};

function updateImage(
  payload: StudyCardFormPayload,
  original: StudyCardSummary,
  role: StudyCardImagePlacement,
  image: StudyMediaRef | null
) {
  // Separate prompt and answer assets may coexist on imported cards.
  const initial = getCardMediaSnapshot(original);
  if (image === initial.image && role === initial.imageRole) return payload;
  return {
    ...payload,
    prompt: { ...payload.prompt, cueImage: role === 'prompt' || role === 'both' ? image : null },
    answer: { ...payload.answer, answerImage: role === 'answer' || role === 'both' ? image : null },
  };
}

function updateAudio(
  payload: StudyCardFormPayload,
  original: StudyCardSummary,
  regenerated: StudyCardSummary | null,
  defaultVoice?: string
) {
  const prompt = { ...payload.prompt };
  const answer = { ...payload.answer };
  if (regenerated) {
    if (regenerated.prompt.cueAudio || prompt.cueAudio)
      prompt.cueAudio = regenerated.prompt.cueAudio;
    answer.answerAudio = regenerated.answer.answerAudio;
  } else if (!original.answer.answerAudioVoiceId && answer.answerAudioVoiceId === defaultVoice) {
    delete answer.answerAudioVoiceId;
  }
  return { prompt, answer };
}

const getRegeneratedImage = (card: StudyCardSummary, imageRole: StudyCardImagePlacement) => {
  if (imageRole === 'prompt') return card.prompt.cueImage;
  if (imageRole === 'both') return card.prompt.cueImage;
  return card.answer.answerImage;
};

const kindLabel = {
  'text-recognition': 'form.textRecognition',
  'audio-recognition': 'form.audioRecognition',
  'production-image': 'form.productionImage',
  'production-text': 'form.productionText',
  cloze: 'form.cloze',
} as const;

const StudyCardEditorHeader = ({ kind }: { kind: StudyCardCreationKind }) => {
  const { t } = useTranslation('study');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-xl font-semibold text-navy">{t('editor.title')}</h3>
        <p className="text-sm text-gray-500">{t('editor.description')}</p>
      </div>
      <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-gray-600">
        {t(kindLabel[kind])}
      </span>
    </div>
  );
};

const EditorImageControls = ({
  allowGeneration,
  imageRole,
  imagePrompt,
  imagePromptMaxLength,
  imageUrl,
  isBusy,
  isRegenerating,
  canRegenerate,
  onImagePlacementChange,
  onImagePromptChange,
  onRegenerate,
}: ImageControlsProps) => {
  const { t } = useTranslation('study');

  return (
    <details className="space-y-3" open={Boolean(imageUrl)}>
      <summary className="cursor-pointer text-sm font-medium text-gray-700">
        {t('form.imageSettings')}
      </summary>
      <StudyCardImageControls
        allowGeneration={allowGeneration}
        altText={t('editor.currentImage')}
        imagePlacement={imageRole}
        imagePrompt={imagePrompt}
        imagePromptId="study-edit-image-prompt"
        imagePromptLabel={t('editor.imagePrompt')}
        imagePromptMaxLength={imagePromptMaxLength}
        imagePromptRequired={false}
        isRegenerateDisabled={!canRegenerate || isBusy}
        isRegenerating={isRegenerating}
        onImagePlacementChange={onImagePlacementChange}
        onImagePromptChange={onImagePromptChange}
        onRegenerate={onRegenerate}
        previewUrl={imageUrl}
        regenerateLabel={
          isRegenerating
            ? t(imageUrl ? 'editor.regeneratingImage' : 'editor.generatingImage')
            : t(imageUrl ? 'editor.regenerateImage' : 'editor.generateImage')
        }
        title={t('editor.currentImage')}
      />
    </details>
  );
};

const CurrentAudioPreview = ({ answerAudioUrl, filename, playerRef }: AudioPreviewProps) => {
  const { t } = useTranslation('study');

  return (
    <div className="rounded-2xl border border-gray-200 bg-cream/50 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
        {t('editor.currentAudio')}
      </p>
      {answerAudioUrl ? (
        <StudyAudioPlayer
          ref={playerRef}
          filename={filename}
          label={t('editor.currentAudio')}
          showTimeline
          testId="study-editor-answer-audio"
          url={answerAudioUrl}
        />
      ) : (
        <p className="text-sm text-gray-500">{t('editor.noCurrentAudio')}</p>
      )}
    </div>
  );
};

const EditorActions = ({
  isBusy,
  isDeleting,
  isRegeneratingAudio,
  isSaving,
  onCancel,
  onDelete,
  onPreview,
  onRegenerateAudio,
}: EditorActionsProps) => {
  const { t } = useTranslation('study');

  return (
    <div className="flex flex-wrap gap-3">
      <button type="submit" disabled={isBusy} className="app-button-primary">
        {isSaving ? t('editor.saving') : t('editor.save')}
      </button>
      {onPreview && (
        <button
          type="button"
          onClick={onPreview}
          disabled={isBusy}
          className="app-button-secondary"
        >
          {t('create.previewCard')}
        </button>
      )}
      {onRegenerateAudio ? (
        <button
          type="button"
          onClick={onRegenerateAudio}
          disabled={isBusy}
          className="app-button-secondary"
        >
          {isRegeneratingAudio ? t('editor.regeneratingAudio') : t('editor.regenerateAudio')}
        </button>
      ) : null}
      <button type="button" onClick={onCancel} disabled={isBusy} className="app-button-secondary">
        {t('editor.cancel')}
      </button>
      {onDelete ? (
        <button type="button" onClick={onDelete} disabled={isBusy} className="app-button-danger">
          {isDeleting ? t('editor.deleting') : t('editor.delete')}
        </button>
      ) : null}
    </div>
  );
};

const StudyCardEditor = ({
  card,
  preview,
  onCancel,
  onSave,
  onRegenerateAudio,
  onRegenerateImage,
  onDelete,
  isSaving = false,
  isDeleting = false,
  isRegeneratingAudio = false,
  isRegeneratingImage = false,
  error,
  imagePromptMaxLength,
  defaultAnswerAudioVoiceId,
}: StudyCardEditorProps) => {
  const formCard = useCardFormSnapshot(card);
  const [previewOpen, setPreviewOpen] = useState(false);
  const regeneratedAudio = useRef<StudyCardSummary | null>(null);
  useEffect(() => {
    regeneratedAudio.current = null;
  }, [formCard]);
  const { values, setField, setValues, buildPayload } = useStudyCardForm({ card: formCard });
  const [currentAnswerAudio, setCurrentAnswerAudio] = useState(getStudyCardAudio(card));
  const [currentImage, setCurrentImage] = useState(
    card.prompt.cueImage ?? card.answer.answerImage ?? null
  );
  const [imageRole, setImageRole] = useState<StudyCardImagePlacement>(() => getCardImageRole(card));
  const [imagePrompt, setImagePrompt] = useState(() => getCardImagePrompt(card));
  const [audioPlayRequest, setAudioPlayRequest] = useState(0);
  const audioPlayerRef = useRef<AudioPlayerHandle | null>(null);
  const cardResetKey = getCardResetKey(card);
  const mediaSnapshotRef = useRef(getCardMediaSnapshot(card));
  mediaSnapshotRef.current = getCardMediaSnapshot(card);
  const answerAudioUrl = toAssetUrl(currentAnswerAudio?.url);
  const isBusy = [isSaving, isDeleting, isRegeneratingAudio, isRegeneratingImage].some(Boolean);

  useDefaultAnswerVoice(cardResetKey, defaultAnswerAudioVoiceId, setValues);
  useCardMediaReset({
    cardResetKey,
    snapshotRef: mediaSnapshotRef,
    setAnswerAudio: setCurrentAnswerAudio,
    setImage: setCurrentImage,
    setImageRole,
    setImagePrompt,
    setPlayRequest: setAudioPlayRequest,
  });
  useRegeneratedAudioPlayback(answerAudioUrl, audioPlayRequest, audioPlayerRef);

  const kind = studyCardEditorKind({
    ...formCard,
    prompt: {
      ...formCard.prompt,
      cueImage: imageRole === 'prompt' || imageRole === 'both' ? currentImage : null,
    },
  });
  const currentPayload = () => {
    const payload = updateImage(buildPayload(kind), formCard, imageRole, currentImage);
    return updateAudio(payload, formCard, regeneratedAudio.current, defaultAnswerAudioVoiceId);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSave(currentPayload());
  };

  const handleRegenerateImage = async () => {
    if (!onRegenerateImage) return;
    if (imageRole === 'none') return;

    try {
      const updatedCard = await onRegenerateImage({
        imagePrompt: imagePrompt.trim() || getCardImagePrompt({ ...card, ...buildPayload() }),
        imageRole,
      });
      if (updatedCard) setCurrentImage(getRegeneratedImage(updatedCard, imageRole) ?? null);
    } catch {
      // The owning mutation surfaces the user-facing error; avoid an unhandled rejection.
    }
  };

  const handleRegenerateAudio = async () => {
    if (!onRegenerateAudio) return;

    try {
      const updatedCard = await onRegenerateAudio({
        answerAudioVoiceId: values.answerAudioVoiceId || null,
        answerAudioTextOverride: values.answerAudioTextOverride || null,
      });
      if (!updatedCard) return;
      regeneratedAudio.current = updatedCard;
      setCurrentAnswerAudio(getStudyCardAudio(updatedCard));
      setAudioPlayRequest((requestId) => requestId + 1);
    } catch {
      // The owning mutation surfaces the user-facing error; avoid an unhandled rejection.
    }
  };

  return (
    <form data-testid="study-card-editor" className="space-y-5" onSubmit={handleSubmit}>
      <StudyCardEditorHeader kind={kind} />
      <StudyCardFormFields
        values={values}
        idPrefix="study-edit"
        includeAudioSettings={false}
        includeSentenceFields
        creationKind={kind}
        onFieldChange={setField}
      />
      <EditorImageControls
        allowGeneration={!isCapturedDialogueCard(card)}
        imageRole={imageRole}
        imagePrompt={imagePrompt}
        imagePromptMaxLength={imagePromptMaxLength}
        imageUrl={toAssetUrl(currentImage?.url)}
        isBusy={isBusy}
        isRegenerating={isRegeneratingImage}
        canRegenerate={Boolean(onRegenerateImage)}
        onImagePlacementChange={setImageRole}
        onImagePromptChange={setImagePrompt}
        onRegenerate={handleRegenerateImage}
      />
      <CurrentAudioPreview
        answerAudioUrl={answerAudioUrl}
        filename={currentAnswerAudio?.filename}
        playerRef={audioPlayerRef}
      />
      <StudyCardAudioSettingsFields
        values={values}
        idPrefix="study-edit"
        onFieldChange={setField}
      />
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <EditorActions
        isBusy={isBusy}
        isDeleting={isDeleting}
        isRegeneratingAudio={isRegeneratingAudio}
        isSaving={isSaving}
        onCancel={onCancel}
        onDelete={onDelete}
        onPreview={preview ? undefined : () => setPreviewOpen(true)}
        onRegenerateAudio={onRegenerateAudio ? handleRegenerateAudio : undefined}
      />
      {(preview?.open ?? previewOpen) && (
        <StudyCandidateCardPreviewModal
          card={{ ...card, ...currentPayload(), presentation: null }}
          onClose={preview?.onClose ?? (() => setPreviewOpen(false))}
          onEdit={preview?.onEdit}
        />
      )}
    </form>
  );
};

export default StudyCardEditor;
