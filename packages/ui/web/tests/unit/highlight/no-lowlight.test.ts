import { describe, expect, it } from 'vitest';
import { all, createLowlight } from '../../../src/highlight/no-lowlight.js';

const PLAIN_TREE = Object.freeze({ type: 'root', children: [{ type: 'text', value: 'a <b>' }] });

describe('the lowlight stand-in', () => {
  it('knows no language, so nothing asks it to color code', () => {
    const lowlight = createLowlight();
    lowlight.register();

    expect(lowlight.registered()).toBe(false);
  });

  it('shows code without colors when asked for a language', () => {
    expect(createLowlight().highlight('python', 'a <b>')).toEqual(PLAIN_TREE);
  });

  it('shows code without colors when asked to guess the language', () => {
    expect(createLowlight().highlightAuto('a <b>')).toEqual(PLAIN_TREE);
  });

  it('brings no languages', () => {
    expect(all).toEqual({});
  });
});
