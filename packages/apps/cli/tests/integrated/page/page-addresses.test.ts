import { readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openPageAddresses } from '../../support/helpers/open-page-addresses.js';
import { createTempFolder } from '../../support/helpers/test-project.js';
import { HAS_PERMISSION_BITS } from '../../support/helpers/platform.js';

const FIRST_PAGE = 2001;
const NEXT_PAGE = 2002;
const ADDRESS = Object.freeze({ origin: 'http://127.0.0.1:4100', token: 'secret' });
const NEXT_ADDRESS = Object.freeze({ origin: 'http://127.0.0.1:4200', token: 'other-secret' });
const OWNER_READ_WRITE = 0o600;
const PERMISSION_BITS = 0o777;

function findFile(folder: string, pid: number): string {
  return join(folder, `${String(pid)}.json`);
}

function setWrittenAt(folder: string, pid: number, seconds: number): void {
  utimesSync(findFile(folder, pid), seconds, seconds);
}

describe('PageAddresses', () => {
  it('saves the address and the token of a page under its pid', () => {
    const folder = join(createTempFolder(), 'pairview', 'pages');

    openPageAddresses(folder, { ownPid: FIRST_PAGE }).write(ADDRESS);

    expect(readdirSync(folder)).toEqual([`${String(FIRST_PAGE)}.json`]);
    expect(JSON.parse(readFileSync(findFile(folder, FIRST_PAGE), 'utf8'))).toEqual(ADDRESS);
  });

  it.runIf(HAS_PERMISSION_BITS)('can be read only by the user, since it holds the token', () => {
    const folder = createTempFolder();

    openPageAddresses(folder, { ownPid: FIRST_PAGE }).write(ADDRESS);

    expect(statSync(findFile(folder, FIRST_PAGE)).mode & PERMISSION_BITS).toBe(OWNER_READ_WRITE);
  });

  it('lists the page started last first', () => {
    const folder = createTempFolder();
    openPageAddresses(folder, { ownPid: FIRST_PAGE }).write(ADDRESS);
    openPageAddresses(folder, { ownPid: NEXT_PAGE }).write(NEXT_ADDRESS);

    setWrittenAt(folder, FIRST_PAGE, 1000);
    setWrittenAt(folder, NEXT_PAGE, 2000);
    expect(openPageAddresses(folder).list()).toEqual([NEXT_ADDRESS, ADDRESS]);

    setWrittenAt(folder, FIRST_PAGE, 3000);
    expect(openPageAddresses(folder).list()).toEqual([ADDRESS, NEXT_ADDRESS]);
  });

  it('removes only its own address, whichever page stops first', () => {
    const folder = createTempFolder();
    const first = openPageAddresses(folder, { ownPid: FIRST_PAGE });
    const next = openPageAddresses(folder, { ownPid: NEXT_PAGE });
    first.write(ADDRESS);
    next.write(NEXT_ADDRESS);

    next.remove();
    expect(first.list()).toEqual([ADDRESS]);

    next.write(NEXT_ADDRESS);
    first.remove();
    expect(next.list()).toEqual([NEXT_ADDRESS]);
  });

  it('does nothing when removed with no file there', () => {
    const pages = openPageAddresses(join(createTempFolder(), 'pages'));

    pages.remove();

    expect(pages.list()).toEqual([]);
  });

  it('clears what a killed page left behind when another starts', () => {
    const folder = createTempFolder();
    openPageAddresses(folder, { ownPid: FIRST_PAGE }).write(ADDRESS);
    const isRunning = (pid: number): boolean => pid !== FIRST_PAGE;

    openPageAddresses(folder, { ownPid: NEXT_PAGE, isRunning }).write(NEXT_ADDRESS);

    expect(readdirSync(folder)).toEqual([`${String(NEXT_PAGE)}.json`]);
  });

  it('lists nothing when no page wrote an address', () => {
    expect(openPageAddresses(join(createTempFolder(), 'missing')).list()).toEqual([]);
  });

  it('skips a damaged file and files of another kind', () => {
    const folder = createTempFolder();
    openPageAddresses(folder, { ownPid: FIRST_PAGE }).write(ADDRESS);
    writeFileSync(findFile(folder, NEXT_PAGE), '{ "origin": ');
    writeFileSync(`${findFile(folder, NEXT_PAGE)}.partial`, JSON.stringify(NEXT_ADDRESS));

    expect(openPageAddresses(folder).list()).toEqual([ADDRESS]);
  });

  it.each([
    ['another machine', 'http://example.com:4870'],
    ['another local name', 'http://localhost:4870'],
    ['another scheme', 'file:///127.0.0.1'],
  ])('skips an address on %s, so the token stays here', (_case, origin) => {
    const folder = createTempFolder();
    writeFileSync(findFile(folder, FIRST_PAGE), JSON.stringify({ origin, token: 'secret' }));

    expect(openPageAddresses(folder).list()).toEqual([]);
  });
});
