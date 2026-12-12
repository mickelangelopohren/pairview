import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WaiterClaim } from '../../../src/wait/waiter-claim.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const FIRST_WAITER = 1001;
const NEXT_WAITER = 1002;

describe('WaiterClaim', () => {
  it('is held by the waiter that claimed it', () => {
    const claim = new WaiterClaim(createTempFolder(), 'agent-42', FIRST_WAITER);

    claim.claim();

    expect(claim.isHeld()).toBe(true);
  });

  it('passes to the next waiter of the same session', () => {
    const folder = createTempFolder();
    const first = new WaiterClaim(folder, 'agent-42', FIRST_WAITER);
    const next = new WaiterClaim(folder, 'agent-42', NEXT_WAITER);
    first.claim();

    next.claim();

    expect(first.isHeld()).toBe(false);
    expect(next.isHeld()).toBe(true);
  });

  it('keeps the claims of other sessions apart', () => {
    const folder = createTempFolder();
    const first = new WaiterClaim(folder, 'agent-42', FIRST_WAITER);
    first.claim();

    new WaiterClaim(folder, 'agent-43', NEXT_WAITER).claim();

    expect(first.isHeld()).toBe(true);
  });

  it('removes its file when released', () => {
    const folder = createTempFolder();
    const claim = new WaiterClaim(folder, 'agent-42', FIRST_WAITER);
    claim.claim();

    claim.release();

    expect(readdirSync(folder)).toEqual([]);
  });

  it('leaves the claim of a newer waiter when released', () => {
    const folder = createTempFolder();
    const first = new WaiterClaim(folder, 'agent-42', FIRST_WAITER);
    const next = new WaiterClaim(folder, 'agent-42', NEXT_WAITER);
    first.claim();
    next.claim();

    first.release();

    expect(next.isHeld()).toBe(true);
  });
});
