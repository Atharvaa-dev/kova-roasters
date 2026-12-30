import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import CafeInterior3D from './CafeInterior3D';

vi.mock('../../context/ThemeContext', () => ({ useTheme: () => ({ isDark: false }) }));
vi.mock('../../three/cafe/buildCafe', () => ({
  buildCafe: () => ({ dispose: vi.fn() }),
}));
vi.mock('three', async (importOriginal) => ({
  ...await importOriginal(),
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    shadowMap = {};
    setPixelRatio() {}
    dispose() {}
  },
}));

it('keeps reserved tables unavailable in the 3D view and its 2D fallback', () => {
  const choose = vi.fn();
  const { container } = render(<CafeInterior3D reservedTables={['T1']} onSelectTable={choose} />);
  const held = screen.getByRole('button', { name: /T1, Window 1, 2 seats · Reserved/ });
  expect(held).toBeDisabled();
  fireEvent.click(held);
  expect(choose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /T2, Window 2/ }));
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ code: 'T2' }));

  fireEvent(container.querySelector('canvas'), new Event('webglcontextlost'));
  expect(screen.getByRole('button', { name: /Window 1, 2 seats, reserved/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /Window 2, 2 seats, fits/ })).toBeEnabled();
});
