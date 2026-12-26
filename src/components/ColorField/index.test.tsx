import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ColorField } from './index';

function Held({ start = '#0B7A2F', ...rest }: { start?: string; compact?: boolean; onClear?: () => void }) {
  const [value, setValue] = useState(start);
  return <ColorField label="Main" value={value} onChange={setValue} {...rest} />;
}

describe('ColorField', () => {
  it('opens ready colours from the square and puts the picked one in the box', async () => {
    render(<Held />);
    expect(screen.queryByRole('button', { name: 'Red' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Pick a colour for Main' }));
    await userEvent.click(screen.getByRole('button', { name: 'Red' }));
    expect(screen.getByRole('textbox', { name: 'Main' })).toHaveValue('#DC2626');
    expect(screen.getByRole('button', { name: 'Red' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('takes any colour from the browser picker', async () => {
    render(<Held />);
    await userEvent.click(screen.getByRole('button', { name: 'Pick a colour for Main' }));
    fireEvent.change(screen.getByLabelText('Any colour'), { target: { value: '#12ab34' } });
    expect(screen.getByRole('textbox', { name: 'Main' })).toHaveValue('#12AB34');
  });

  it('hands over what is typed and shows the error of the form', async () => {
    const onChange = vi.fn();
    render(<ColorField id="main-code" label="Main" value="#12" error="Use a hex colour" onChange={onChange} />);
    const box = screen.getByRole('textbox', { name: 'Main' });
    expect(box).toHaveAccessibleDescription('Use a hex colour');
    expect(box).toBeInvalid();
    expect(box.id).toBe('main-code');
    await userEvent.type(box, 'a');
    expect(onChange).toHaveBeenCalledWith('#12a');
  });

  it('compact: no code box, and a colour can be cleared only when there is one', async () => {
    const onClear = vi.fn();
    const { rerender } = render(<ColorField compact label="Navy" value="#000080" onChange={() => {}} onClear={onClear} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Clear colour for Navy' }));
    expect(onClear).toHaveBeenCalled();
    rerender(<ColorField compact label="Navy" value="" onChange={() => {}} onClear={onClear} />);
    expect(screen.queryByRole('button', { name: 'Clear colour for Navy' })).toBeNull();
  });

  it('disabled: nothing opens', async () => {
    render(<ColorField label="Main" value="#0B7A2F" disabled onChange={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pick a colour for Main' }));
    expect(screen.queryByRole('button', { name: 'Red' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Main' })).toBeDisabled();
  });
});
