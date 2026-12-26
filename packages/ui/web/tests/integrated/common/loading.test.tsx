import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Loading } from '../../../src/common/loading.js';

it('says what is loading', async () => {
  const screen = await render(<Loading label="Loading preview…" />);

  await expect.element(screen.getByRole('status')).toHaveTextContent('Loading preview…');
});
