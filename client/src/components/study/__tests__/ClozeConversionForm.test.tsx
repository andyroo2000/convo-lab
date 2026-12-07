import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import conversionFixture from '../../../lib/__tests__/clozeConversionFixture';
import ClozeConversionForm from '../ClozeConversionForm';

const fixture = conversionFixture();
vi.mock('../ClozeConversionPicker', () => ({
  default: ({ onAdd }: { onAdd: (card: StudyCardSummary) => void }) => (
    <button type="button" onClick={() => onAdd(fixture.card)}>
      Choose test card
    </button>
  ),
}));
it('requires an explicit production anchor and confirmation, and clears approval when choices change', async () => {
  const preview = vi.fn();
  render(<ClozeConversionForm onPreview={preview} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Choose test card' }));
  await user.type(screen.getByLabelText('Word or expression'), '延期する');
  await user.type(screen.getByLabelText('Word reading'), 'えんきする');
  await user.type(screen.getByLabelText('Meaning for this word'), 'postpone');
  const submit = screen.getByRole('button', { name: 'Preview conversion' });
  await user.click(screen.getByRole('checkbox'));
  expect(submit).toBeDisabled();
  await user.click(screen.getByRole('radio'));
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  await user.click(screen.getByRole('checkbox'));
  await user.click(submit);
  expect(preview).toHaveBeenCalledWith(
    expect.objectContaining({ productionCardId: fixture.card.syncId, label: '延期する' })
  );
  await user.type(screen.getByLabelText('Meaning for this word'), ' later');
  expect(submit).toBeDisabled();
});
