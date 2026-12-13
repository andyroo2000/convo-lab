import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { Ellipsis, Pencil } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import useStudyActionMenu from './useStudyActionMenu';

interface StudyReviewActionsProps {
  card: StudyCardSummary;
  disabled?: boolean;
  buryLabel?: string;
  onEditExample?: () => void;
  onEdit?: () => void;
  onBury: () => void;
  onReportContext?: () => void;
  onToggleSuspend?: () => void;
  onForget?: () => void;
  onToggleSetDue?: () => void;
  onOpenBrowse?: () => void;
}

const StudyReviewActions = ({
  card,
  disabled = false,
  buryLabel,
  onEdit,
  onEditExample,
  onBury,
  onReportContext,
  onToggleSuspend,
  onForget,
  onToggleSetDue,
  onOpenBrowse,
}: StudyReviewActionsProps) => {
  const { t } = useTranslation('study');
  const menu = useStudyActionMenu(disabled);
  const menuId = useId();
  const runMenuAction = (action: () => void) => {
    menu.close();
    action();
  };

  return (
    <div className="min-w-0">
      <div data-testid="study-review-actions" className="study-session-actions">
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            disabled={disabled}
            className="study-session-tool"
            aria-label={t('reviewActions.edit')}
          >
            <Pencil size={20} aria-hidden="true" />
          </button>
        )}
        <div ref={menu.rootRef} className="study-session-menu" data-study-action-menu>
          <button
            type="button"
            ref={menu.triggerRef}
            className="study-session-tool"
            aria-label={t('reviewActions.more')}
            aria-expanded={menu.open}
            aria-controls={menuId}
            disabled={disabled}
            onClick={menu.toggle}
          >
            <Ellipsis size={22} aria-hidden="true" />
          </button>
          {menu.open ? (
            <div id={menuId} className="study-session-menu-items">
              {onEditExample && (
                <p id={`${menuId}-notice`} className="max-w-56 px-2.5 py-1 text-left text-sm">
                  {t('clozePilot.editPractice')}
                </p>
              )}
              {[
                { action: onEditExample ?? onEdit, label: t('reviewActions.edit') },
                { action: onBury, label: buryLabel ?? t('reviewActions.bury') },
                { action: onReportContext, label: t('reviewActions.reportContext') },
                {
                  action: onToggleSuspend,
                  label:
                    card.state.queueState === 'suspended'
                      ? t('reviewActions.unsuspend')
                      : t('reviewActions.suspend'),
                },
                { action: onForget, label: t('reviewActions.forget') },
                { action: onToggleSetDue, label: t('reviewActions.setDue') },
                { action: onOpenBrowse, label: t('reviewActions.openBrowse') },
              ].map(
                ({ action, label }) =>
                  action && (
                    <button
                      type="button"
                      key={label}
                      aria-describedby={action === onEditExample ? `${menuId}-notice` : undefined}
                      onClick={() => runMenuAction(action)}
                      disabled={disabled}
                      className="app-button-secondary min-h-8 shrink-0 px-2.5 py-1 text-xs"
                    >
                      {label}
                    </button>
                  )
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default StudyReviewActions;
