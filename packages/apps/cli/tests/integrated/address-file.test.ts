import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AddressFile } from '../../src/address-file.js';
import { createTempFolder } from '../support/helpers/test-project.js';

const FIRST_PAGE = 2001;
const NEXT_PAGE = 2002;
const ADDRESS = Object.freeze({ origin: 'http://127.0.0.1:4100', token: 'secret' });
const OWNER_READ_WRITE = 0o600;
const PERMISSION_BITS = 0o777;

function readContent(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

describe('AddressFile', () => {
  it('saves the address, the token and the page pid', () => {
    const path = join(createTempFolder(), 'pairview', 'address.json');

    new AddressFile(path, FIRST_PAGE).write(ADDRESS);

    expect(readContent(path)).toEqual({ ...ADDRESS, pid: FIRST_PAGE });
  });

  it('can be read only by the user, since it holds the token', () => {
    const path = join(createTempFolder(), 'address.json');

    new AddressFile(path, FIRST_PAGE).write(ADDRESS);

    expect(statSync(path).mode & PERMISSION_BITS).toBe(OWNER_READ_WRITE);
  });

  it('removes the file it wrote', () => {
    const path = join(createTempFolder(), 'address.json');
    const file = new AddressFile(path, FIRST_PAGE);
    file.write(ADDRESS);

    file.remove();

    expect(existsSync(path)).toBe(false);
  });

  it('leaves the address of a page started later', () => {
    const path = join(createTempFolder(), 'address.json');
    const first = new AddressFile(path, FIRST_PAGE);
    first.write(ADDRESS);
    new AddressFile(path, NEXT_PAGE).write({ ...ADDRESS, origin: 'http://127.0.0.1:4200' });

    first.remove();

    expect(readContent(path)).toMatchObject({ pid: NEXT_PAGE });
  });

  it('does nothing when removed with no file there', () => {
    const path = join(createTempFolder(), 'address.json');

    new AddressFile(path, FIRST_PAGE).remove();

    expect(existsSync(path)).toBe(false);
  });
});
