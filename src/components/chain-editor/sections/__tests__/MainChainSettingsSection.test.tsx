import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CUSTOM_TRIGGER_VALUE } from '../../constants';
import { MainChainSettingsSection } from '../MainChainSettingsSection';

vi.mock('../../../../i18n', () => ({
  useI18n: () => ({
    language: 'en',
    tr: (_zh: string, en: string) => en,
  }),
}));

function createForm(overrides: Record<string, unknown> = {}) {
  return {
    trigger: '',
    customTrigger: '',
    handleTriggerSelect: vi.fn(),
    setCustomTrigger: vi.fn(),
    isDurationless: false,
    setIsDurationless: vi.fn(),
    duration: 45,
    setDuration: vi.fn(),
    isCustomDuration: false,
    setIsCustomDuration: vi.fn(),
    minimumDuration: 30,
    setMinimumDuration: vi.fn(),
    isCustomMinimumDuration: false,
    setIsCustomMinimumDuration: vi.fn(),
    ...overrides,
  } as any;
}

describe('MainChainSettingsSection', () => {
  it('hides sacred seat trigger settings and focuses on timing settings', () => {
    const form = createForm({
      trigger: CUSTOM_TRIGGER_VALUE,
      customTrigger: 'old trigger',
    });

    render(<MainChainSettingsSection form={form} />);

    expect(
      screen.queryByPlaceholderText('Enter your custom trigger'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Timing settings')).toBeInTheDocument();
  });

  it('switches to custom duration and sets default duration value', async () => {
    const user = userEvent.setup();
    const form = createForm({
      isDurationless: false,
      isCustomDuration: false,
      duration: 30,
    });

    render(<MainChainSettingsSection form={form} />);

    const durationSelect = document.getElementById(
      'task-duration',
    ) as HTMLSelectElement;
    await user.selectOptions(durationSelect, 'custom');

    expect(form.setIsCustomDuration).toHaveBeenCalledWith(true);
    expect(form.setDuration).toHaveBeenCalledWith(30);
  });

  it('enforces 15–50 minute bounds on custom duration slider', () => {
    render(
      <MainChainSettingsSection
        form={createForm({
          isDurationless: false,
          isCustomDuration: true,
          duration: 40,
        })}
      />,
    );

    const slider = document.getElementById(
      'duration-slider',
    ) as HTMLInputElement;
    expect(slider).toHaveAttribute('min', '15');
    expect(slider).toHaveAttribute('max', '50');
  });

  it('offers only the configured task duration presets and custom duration', () => {
    render(<MainChainSettingsSection form={createForm()} />);

    const durationSelect = document.getElementById(
      'task-duration',
    ) as HTMLSelectElement;

    expect(
      Array.from(durationSelect.options, (option) => option.value),
    ).toEqual(['15', '30', '50', 'custom']);
  });

  it('toggles durationless mode and clears minimum duration', async () => {
    const user = userEvent.setup();
    const form = createForm({
      isDurationless: true,
      minimumDuration: 20,
      isCustomMinimumDuration: true,
    });

    render(<MainChainSettingsSection form={form} />);

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(form.setMinimumDuration).toHaveBeenCalledWith(0);
    expect(form.setIsCustomMinimumDuration).toHaveBeenCalledWith(false);
  });

  it('exposes labeled custom minimum duration input', () => {
    const form = createForm({
      isDurationless: true,
      isCustomMinimumDuration: true,
      minimumDuration: 25,
    });

    render(<MainChainSettingsSection form={form} />);

    expect(screen.getByLabelText('Custom minutes')).toBeInTheDocument();
  });
});
