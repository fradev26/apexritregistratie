import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { OdometerDialog } from './OdometerDialog';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key}:${JSON.stringify(vars)}` : key) }),
}));

describe('OdometerDialog', () => {
  it('stuurt de kilometerstand als geheel getal door bij begin dienst', () => {
    const onConfirm = vi.fn();
    render(<OdometerDialog open mode="start" onCancel={() => {}} onConfirm={onConfirm} />);
    fireEvent.change(screen.getByLabelText('driver.shift.odometerLabel'), { target: { value: '120 450' } });
    fireEvent.click(screen.getByRole('button', { name: 'driver.shift.confirmStart' }));
    expect(onConfirm).toHaveBeenCalledWith(120450);
  });

  it('blokkeert een eindstand lager dan de beginstand', () => {
    const onConfirm = vi.fn();
    render(<OdometerDialog open mode="end" startKm={120450} onCancel={() => {}} onConfirm={onConfirm} />);
    fireEvent.change(screen.getByLabelText('driver.shift.odometerLabel'), { target: { value: '120400' } });
    expect(screen.getByRole('alert').textContent).toContain('driver.shift.belowStart');
    expect(screen.getByRole('button', { name: 'driver.shift.confirmEnd' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'driver.shift.confirmEnd' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
