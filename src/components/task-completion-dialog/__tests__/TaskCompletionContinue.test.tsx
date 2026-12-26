import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TaskCompletionDialog } from '../TaskCompletionDialog';
import { StorageProvider } from '../../../storage/StorageContext';
import { I18nProvider } from '../../../i18n';
import { createLocalStorageMock } from '../../../test/factories';

describe('TaskCompletionDialog complete & continue', () => {
  it('triggers onCompleteAndContinue via button click and Cmd/Ctrl+Shift+Enter', () => {
    const storage = createLocalStorageMock();
    const onComplete = vi.fn();
    const onCompleteAndContinue = vi.fn();
    const onCancel = vi.fn();

    render(
      <I18nProvider>
        <StorageProvider storage={storage}>
          <TaskCompletionDialog
            isOpen
            chainId="chain-1"
            chainName="论文积累"
            isDurationless={false}
            remainingPlanUnitsForChain={2}
            onComplete={onComplete}
            onCompleteAndContinue={onCompleteAndContinue}
            onCancel={onCancel}
          />
        </StorageProvider>
      </I18nProvider>,
    );

    const continueButton = screen.getByRole('button', {
      name: /完成并再来一轮|Complete and start next round/,
    });
    expect(continueButton).toBeInTheDocument();

    fireEvent.click(continueButton);
    expect(onCompleteAndContinue).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.keyDown(window, {
      key: 'Enter',
      shiftKey: true,
      metaKey: true,
    });
    expect(onCompleteAndContinue).toHaveBeenCalledTimes(2);
  });
});
