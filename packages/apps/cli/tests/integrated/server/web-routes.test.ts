import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

function createWebFolder(): string {
  const parent = createTempFolder();
  const folder = join(parent, 'web');
  mkdirSync(join(folder, 'assets'), { recursive: true });
  writeFileSync(join(parent, 'secret.txt'), 'secret');
  writeFileSync(join(folder, 'index.html'), '<title>Pairview</title>');
  writeFileSync(join(folder, 'assets', 'app.js'), 'start()');

  return folder;
}

describe('web routes', () => {
  it('shows the page without a token, since a browser cannot send one', async () => {
    const app = await TestApp.start({ webFolder: createWebFolder() });

    const response = await fetch(app.origin);

    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('Pairview');
  });

  it('serves the files of the page', async () => {
    const app = await TestApp.start({ webFolder: createWebFolder() });

    const response = await fetch(`${app.origin}/assets/app.js`);

    expect(response.headers.get('content-type')).toContain('text/javascript');
    expect(await response.text()).toBe('start()');
  });

  it('runs only its own scripts', async () => {
    const app = await TestApp.start({ webFolder: createWebFolder() });

    const response = await fetch(app.origin);

    expect(response.headers.get('content-security-policy')).toContain("default-src 'self'");
  });

  it('shows no other address in a frame', async () => {
    const app = await TestApp.start({ webFolder: createWebFolder() });

    const response = await fetch(app.origin);
    const rules = response.headers.get('content-security-policy')?.split('; ');

    expect(rules).toContain('frame-src blob:');
  });

  it.each(['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/missing.js'])(
    'serves nothing else: %s',
    async (path) => {
      const app = await TestApp.start({ webFolder: createWebFolder() });

      const response = await fetch(`${app.origin}${path}`);

      expect(response.status).toBe(404);
    },
  );
});
