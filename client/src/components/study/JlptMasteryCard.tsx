import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { StudyJlptLevelMastery, StudyJlptMasteryMetric } from '@languageflow/shared/src/types';
import { useTranslation } from 'react-i18next';
import MasterySpreadChart from './MasterySpreadChart';

import { useStudyOverview } from '../../hooks/useStudy';

interface MasteryMetricProps {
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  label: string;
  metric: StudyJlptMasteryMetric;
  tone: 'navy' | 'coral';
  showSourceBreakdown?: boolean;
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

const optionalCount = (value: number | null | undefined, total: number) =>
  value == null ? undefined : clamp(value, 0, total);

const matchedCount = ({ matched, covered, total }: StudyJlptMasteryMetric) =>
  clamp(matched ?? covered, 0, Math.max(0, total));

const isMatchCount = (value: number | null | undefined): value is number =>
  value != null && Number.isSafeInteger(value) && value >= 0;

const vocabularyBreakdown = (metric: StudyJlptMasteryMetric) => {
  const { tested, contextOnly } = metric;
  if (!isMatchCount(tested) || !isMatchCount(contextOnly)) return null;
  if (tested + contextOnly !== matchedCount(metric)) return null;
  return { tested, contextOnly };
};

const DetailRow = ({ label, value }: { label: string; value?: number }) =>
  value === undefined ? null : (
    <div className="flex items-center justify-between gap-4 pl-3">
      <dt className="font-semibold text-gray-500">{label}</dt>
      <dd className="font-mono font-black text-navy">{value}</dd>
    </div>
  );

const MasteryMetric = ({
  level,
  label,
  metric,
  tone,
  showSourceBreakdown = false,
}: MasteryMetricProps) => {
  const { t } = useTranslation('study');
  const total = Math.max(0, metric.total);
  const matched = matchedCount(metric);
  const breakdown = showSourceBreakdown ? vocabularyBreakdown(metric) : null;
  const known = optionalCount(metric.known, total);
  const knownFromCards = optionalCount(metric.knownFromCards, total);
  const knownFromWaniKani = optionalCount(metric.knownFromWaniKani, total);
  const knownFromBoth = optionalCount(metric.knownFromBoth, total);
  const masteryPercent = clamp(metric.masteryPercent, 0, 100);
  const barColor = tone === 'navy' ? 'bg-navy' : 'bg-coral';

  return (
    <article className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h4 className="text-lg font-black text-navy">{label}</h4>
        <p className="font-mono text-3xl font-black text-navy">{masteryPercent}%</p>
      </div>

      <div
        className="mt-3 h-3 overflow-hidden rounded-full bg-navy/10"
        role="progressbar"
        aria-label={t('time.jlptMastery.progressLabel', { level, category: label })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={masteryPercent}
      >
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${masteryPercent}%` }}
        />
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        {known !== undefined ? (
          <div className="flex items-center justify-between gap-4">
            <dt className="font-semibold text-gray-600">{t('time.jlptMastery.knownLabel')}</dt>
            <dd className="font-mono font-black text-navy">
              {t('time.jlptMastery.count', { value: known, total })}
            </dd>
          </div>
        ) : null}
        {showSourceBreakdown ? (
          <>
            <DetailRow label={t('time.jlptMastery.cardsSourceLabel')} value={knownFromCards} />
            <DetailRow
              label={t('time.jlptMastery.wanikaniSourceLabel')}
              value={knownFromWaniKani}
            />
            <DetailRow
              label={t('time.jlptMastery.overlapSourceLabel')}
              value={knownFromBoth || undefined}
            />
          </>
        ) : null}
        <div className="flex items-center justify-between gap-4">
          <dt className="font-semibold text-gray-600">{t('time.jlptMastery.matchedLabel')}</dt>
          <dd className="font-mono font-black text-navy">
            {t('time.jlptMastery.count', { value: matched, total })}
          </dd>
        </div>
        {breakdown ? (
          <>
            <DetailRow label={t('time.jlptMastery.testedLabel')} value={breakdown.tested} />
            <DetailRow
              label={t('time.jlptMastery.contextOnlyLabel')}
              value={breakdown.contextOnly}
            />
          </>
        ) : null}
      </dl>
    </article>
  );
};

interface LevelBandProps {
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  mastery: StudyJlptLevelMastery;
}

const LevelBand = ({ level, mastery }: LevelBandProps) => {
  const { t } = useTranslation('study');
  const captionKey = `time.jlptMastery.${level.toLowerCase()}Caption`;

  return (
    <section
      className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 sm:p-5"
      aria-labelledby={`jlpt-${level.toLowerCase()}-title`}
    >
      <div className="mb-4 flex items-end justify-between gap-4 border-b border-navy/10 pb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {t('time.jlptMastery.levelEyebrow')}
          </p>
          <h3
            id={`jlpt-${level.toLowerCase()}-title`}
            className="font-mono text-2xl font-black text-navy"
          >
            {level}
          </h3>
        </div>
        <p className="text-right text-xs font-bold uppercase tracking-wide text-gray-500">
          {t(captionKey)}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <MasteryMetric
          level={level}
          label={t('time.jlptMastery.vocabulary')}
          metric={mastery.vocabulary}
          tone="navy"
          showSourceBreakdown
        />
        <MasteryMetric
          level={level}
          label={t('time.jlptMastery.grammar')}
          metric={mastery.grammar}
          tone="coral"
        />
      </div>
    </section>
  );
};

const MasteryLevels = ({ levels }: { levels: LevelBandProps[] }) => {
  const { t } = useTranslation('study');
  const hasBreakdown = levels.some((entry) => vocabularyBreakdown(entry.mastery.vocabulary));
  return (
    <div className="px-3 py-6 lg:px-6">
      <div className="space-y-5">
        {levels.map((entry) => (
          <LevelBand key={entry.level} {...entry} />
        ))}
      </div>
      <p className="mt-4 text-xs font-semibold leading-relaxed text-gray-500">
        {t(
          hasBreakdown ? 'time.jlptMastery.vocabularyExplanation' : 'time.jlptMastery.explanation'
        )}{' '}
        {t('time.jlptMastery.grammarExplanation')}
      </p>
    </div>
  );
};

const JlptMasteryCard = () => {
  const { t } = useTranslation('study');
  const overviewQuery = useStudyOverview({ enabled: true, refetchOnMount: 'always' });
  const mastery = overviewQuery.data?.jlptMastery;
  const levels = (['N5', 'N4', 'N3', 'N2', 'N1'] as const).flatMap((level) =>
    mastery?.[level] ? [{ level, mastery: mastery[level] }] : []
  );
  let body: ReactNode;

  if (overviewQuery.isLoading) {
    body = (
      <div className="p-8 text-center" role="status">
        <RefreshCw className="mx-auto h-7 w-7 animate-spin text-coral" aria-hidden="true" />
        <p className="mt-3 font-bold text-gray-600">{t('time.jlptMastery.loading')}</p>
      </div>
    );
  } else if (overviewQuery.isError) {
    body = (
      <div className="p-8 text-center">
        <p className="font-bold text-gray-700">{t('time.jlptMastery.error')}</p>
        <button
          type="button"
          className="app-button-primary mt-4"
          onClick={() => overviewQuery.refetch()}
        >
          {t('time.jlptMastery.retry')}
        </button>
      </div>
    );
  } else if (levels.length > 0) {
    body = <MasteryLevels levels={levels} />;
  } else {
    body = (
      <p className="p-8 text-center font-bold text-gray-600">{t('time.jlptMastery.unavailable')}</p>
    );
  }

  return (
    <>
      {overviewQuery.data?.masterySpread && (
        <MasterySpreadChart spread={overviewQuery.data.masterySpread} />
      )}
      <section className="card app-surface overflow-hidden" aria-labelledby="jlpt-mastery-title">
        <header className="px-4 pt-4 sm:px-6">
          <h2 id="jlpt-mastery-title">{t('time.jlptMastery.title')}</h2>
          <p className="mt-1 text-sm text-gray-600">{t('time.jlptMastery.description')}</p>
        </header>
        {body}
      </section>
    </>
  );
};

export default JlptMasteryCard;
