import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Icon } from '../../../src/common/icon.js';

it('draws the icon, hidden from screen readers', async () => {
  const { container } = await render(<Icon name="edit" />);
  const icon = container.querySelector('svg.icon-edit');

  expect(icon?.querySelector('path')?.getTotalLength()).toBeGreaterThan(0);
  expect(icon?.getAttribute('aria-hidden')).toBe('true');
});
