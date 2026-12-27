import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ProductCard } from '.';

const strip = (c: HTMLElement) => c.querySelector('[data-photos]') as HTMLElement | null;

test('several photos: a strip to swipe, dots that follow it, and a tap still opens the product', () => {
  const open = vi.fn();
  const { container } = render(<ProductCard id="1" title="Kurta" image="a.jpg" images={['a.jpg', 'b.jpg', 'c.jpg']} onClick={open} />);
  const s = strip(container)!;
  expect(s.querySelectorAll('img')).toHaveLength(3);
  Object.defineProperty(s, 'clientWidth', { value: 100 });
  s.scrollLeft = 200;
  fireEvent.scroll(s);
  expect([...container.querySelectorAll('[data-dot]')].map((d) => d.getAttribute('data-dot'))).toEqual(['', '', 'on']);
  fireEvent.click(s.querySelectorAll('img')[2]);
  expect(open).toHaveBeenCalledTimes(1);
  // one link and one name for screen readers
  expect(screen.getAllByRole('button')).toHaveLength(1);
});

test('one photo: no strip', () => {
  const { container } = render(<ProductCard id="1" title="Kurta" image="a.jpg" images={['a.jpg']} />);
  expect(strip(container)).toBeNull();
});
