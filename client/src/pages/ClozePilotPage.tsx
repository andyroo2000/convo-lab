import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ClozePilotReview from '../components/study/ClozePilotReview';
import ClozePolicyEditor from '../components/study/ClozePolicyEditor';
import ClozeContextEditor from '../components/study/ClozeContextEditor';
import { listClozePilotTargets, type ClozePilotTarget } from '../lib/clozePilotApi';

const ClozePilotPage = () => {
  const { t } = useTranslation('study');
  const [params, setParams] = useSearchParams();
  const targetId = params.get('target');
  const [targets, setTargets] = useState<ClozePilotTarget[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    listClozePilotTargets().then(
      (response) => {
        if (active) setTargets(response.targets);
      },
      (failure: unknown) => {
        if (active) setError(failure instanceof Error ? failure.message : 'Request failed');
      }
    );
    return () => {
      active = false;
    };
  }, []);

  let selectedView = <ClozePilotReview key={targetId} targetId={targetId!} />;
  if (params.get('edit') === 'contexts')
    selectedView = <ClozeContextEditor key={targetId} targetId={targetId!} />;
  if (params.get('edit') === 'policy')
    selectedView = <ClozePolicyEditor key={targetId} targetId={targetId!} />;
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-6">
      <Link to="/app/study">{t('clozePilot.back')}</Link>
      <h1 className="text-2xl font-semibold">{t('clozePilot.title')}</h1>
      <p>{t('clozePilot.description')}</p>
      {error && <p role="alert">{error}</p>}
      {targetId ? (
        selectedView
      ) : (
        <ul className="space-y-3">
          {targets.map((target, index) => (
            <li key={target.id}>
              <button
                type="button"
                className="app-button-primary"
                onClick={() => setParams({ target: target.id })}
              >
                {t('clozePilot.start', { number: index + 1 })}
              </button>
              <button
                type="button"
                className="app-button-secondary ml-2"
                onClick={() => setParams({ target: target.id, edit: 'contexts' })}
              >
                {t('clozeContexts.manage')}
              </button>
              <button
                type="button"
                className="app-button-secondary ml-2"
                onClick={() => setParams({ target: target.id, edit: 'policy' })}
              >
                {t('clozePolicy.title')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
};

export default ClozePilotPage;
