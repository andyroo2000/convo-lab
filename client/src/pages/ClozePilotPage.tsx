import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ClozePilotReview from '../components/study/ClozePilotReview';
import ClozePolicyEditor from '../components/study/ClozePolicyEditor';
import ClozeContextEditor from '../components/study/ClozeContextEditor';
import LinkedClozeContextEditor from '../components/study/LinkedClozeContextEditor';
import ClozeConversionEditor from '../components/study/ClozeConversionEditor';
import { listClozePilotTargets, type ClozePilotTarget } from '../lib/clozePilotApi';

const ClozeWorkspace = ({ targetId, edit }: { targetId: string; edit: string | null }) => {
  const [params] = useSearchParams();
  const contextId = params.get('context');
  if (edit === 'contexts' && contextId)
    return <LinkedClozeContextEditor key={contextId} targetId={targetId} contextId={contextId} />;
  if (edit === 'contexts') return <ClozeContextEditor targetId={targetId} />;
  if (edit === 'policy') return <ClozePolicyEditor targetId={targetId} />;
  return <ClozePilotReview targetId={targetId} />;
};

const ClozeContents = ({
  targetId,
  edit,
  onConverted,
  children,
}: {
  targetId: string | null;
  edit: string | null;
  onConverted: (id: string) => void;
  children: ReactNode;
}) => {
  if (edit === 'convert') return <ClozeConversionEditor onConverted={onConverted} />;
  if (targetId) return <ClozeWorkspace key={targetId} targetId={targetId} edit={edit} />;
  return children;
};

const ClozePilotPage = () => {
  const { t } = useTranslation('study');
  const [params, setParams] = useSearchParams();
  const targetId = params.get('target');
  const linked = params.get('edit') === 'contexts' && targetId && params.get('context');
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
  }, [targetId]);

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-6">
      <Link to="/app/study">{t('clozePilot.back')}</Link>
      {!linked && (
        <>
          <h1 className="text-2xl font-semibold">{t('clozePilot.title')}</h1>
          <p>{t('clozePilot.description')}</p>
        </>
      )}
      {!targetId && (
        <button
          type="button"
          className="app-button-primary"
          onClick={() => setParams({ edit: 'convert' })}
        >
          {t('clozeConversion.title')}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <ClozeContents
        targetId={targetId}
        edit={params.get('edit')}
        onConverted={(id) => setParams({ target: id, edit: 'contexts' })}
      >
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
      </ClozeContents>
    </main>
  );
};

export default ClozePilotPage;
