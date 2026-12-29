import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createUnitChain } from '../../../test/factories/chainFactory';
import { StartTaskConfirmDialog } from '../StartTaskConfirmDialog';

const tr = (_zh: string, en: string) => en;

describe('StartTaskConfirmDialog', () => {
  it('prefills chain default duration and submits custom duration within 15–50 min', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const chain = createUnitChain({
      name: 'Update CTDP App',
      duration: 50,
      isDurationless: false,
    });

    render(
      <StartTaskConfirmDialog
        chain={chain}
        initialNote="Default daily note"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        tr={tr}
      />,
    );

    const durationInput = screen.getByLabelText('Session duration (minutes)');
    expect(durationInput).toHaveValue(50);

    await user.clear(durationInput);
    await user.type(durationInput, '30');

    const noteInput = screen.getByLabelText('Session focus (optional)');
    await user.clear(noteInput);
    await user.type(noteInput, 'Round 1 goal');

    await user.click(screen.getByRole('button', { name: 'Start task' }));

    expect(onConfirm).toHaveBeenCalledWith('Round 1 goal', {
      isDurationless: false,
      duration: 30,
    });
  });

  it('disables confirmation when duration is below 15 or above 50', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const chain = createUnitChain({ duration: 45, isDurationless: false });

    render(
      <StartTaskConfirmDialog
        chain={chain}
        initialNote=""
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        tr={tr}
      />,
    );

    const durationInput = screen.getByLabelText('Session duration (minutes)');
    const confirmBtn = screen.getByRole('button', { name: 'Start task' });

    await user.clear(durationInput);
    await user.type(durationInput, '10');
    expect(confirmBtn).toBeDisabled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.clear(durationInput);
    await user.type(durationInput, '60');
    expect(confirmBtn).toBeDisabled();

    await user.clear(durationInput);
    await user.type(durationInput, '15');
    expect(confirmBtn).not.toBeDisabled();
    await user.click(confirmBtn);

    expect(onConfirm).toHaveBeenCalledWith('', {
      isDurationless: false,
      duration: 15,
    });
  });

  it('allows toggling durationless mode on a timed chain and vice versa', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const chain = createUnitChain({ duration: 50, isDurationless: false });

    render(
      <StartTaskConfirmDialog
        chain={chain}
        initialNote=""
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        tr={tr}
      />,
    );

    await user.click(screen.getByRole('checkbox'));
    expect(
      screen.queryByLabelText('Session duration (minutes)'),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Start task' }));

    expect(onConfirm).toHaveBeenCalledWith('', {
      isDurationless: true,
      duration: 0,
    });
  });
});
