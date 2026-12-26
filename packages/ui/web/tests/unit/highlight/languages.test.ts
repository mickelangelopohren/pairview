import { describe, expect, it } from 'vitest';
import { findLanguage } from '../../../src/highlight/languages.js';

describe('findLanguage', () => {
  it.each([
    ['src/a.ts', 'typescript'],
    ['a.JSON', 'json'],
    ['docker/Dockerfile', 'docker'],
    ['ts', 'typescript'],
    ['shell', 'bash'],
    ['c++', 'cpp'],
    ['a.unknown', 'plaintext'],
    ['constructor', 'plaintext'],
  ])('reads %s as %s', (path, language) => {
    expect(findLanguage(path)).toBe(language);
  });
});
