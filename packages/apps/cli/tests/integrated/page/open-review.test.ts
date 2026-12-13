import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AddressFile } from '../../../src/page/address-file.js';
import { createOpenReview } from '../../../src/page/open-review.js';
import { MISSING_BROWSER, TestBrowser } from '../../support/helpers/test-browser.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const OTHER_PROCESS = 3001;

describe('openReview', () => {
  it('opens the review on the running page', async () => {
    const app = await TestApp.start();
    const browser = new TestBrowser();
    const openReview = createOpenReview(new AddressFile(app.addressPath, OTHER_PROCESS), [
      browser.command,
    ]);

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'opened' });
    expect(browser.readLinks()).toEqual([`${app.origin}/#token=${app.token}&review=review-1`]);
  });

  it('opens nothing when no page is running', async () => {
    const browser = new TestBrowser();
    const path = join(createTempFolder(), 'address.json');
    const openReview = createOpenReview(new AddressFile(path, OTHER_PROCESS), [browser.command]);

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'no-page' });
    expect(browser.readLinks()).toEqual([]);
  });

  it('gives the link when no browser opens it', async () => {
    const app = await TestApp.start();
    const openReview = createOpenReview(new AddressFile(app.addressPath, OTHER_PROCESS), [
      MISSING_BROWSER,
    ]);

    const opening = await openReview('review-1');

    expect(opening).toEqual({
      outcome: 'no-browser',
      link: `${app.origin}/#token=${app.token}&review=review-1`,
    });
  });
});
