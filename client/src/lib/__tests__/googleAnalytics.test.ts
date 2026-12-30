import { describe, expect, it } from 'vitest';
import publicAnalyticsFrame from '../googleAnalytics';

describe('public page measurement', () => {
  it.each([
    '/claim-invite',
    '/verify-email/secret',
    '/reset-password',
    '/login',
    '/app/journal/entry',
    '/journal',
    '/app/journal/practice/session',
    '/tools/unknown',
    '//other.test',
  ])('omits %s', (path) => {
    expect(publicAnalyticsFrame(path, 'G-TEST')).toBeNull();
  });

  it('excludes the previous page, user title, query and fragment even on the next public page', () => {
    const next = new URL('https://example.test/tools?returnTo=/claim-invite?code=secret#secret');
    const html = decodeURIComponent(publicAnalyticsFrame(next.pathname, 'G-TEST') ?? '');
    expect(html).toContain('"page_title":"Public tools"');
    expect(html).toContain('"page_referrer":""');
    expect(html).toContain(`"page_location":"${window.location.origin}/tools"`);
    expect(html).not.toMatch(/secret|returnTo|document.title|document.referrer|parent.location/);
    expect(publicAnalyticsFrame('/app/journal', 'G-TEST')).toBeNull();
  });

  it('requires a configured measurement ID', () => {
    expect(publicAnalyticsFrame('/')).toBeNull();
    expect(publicAnalyticsFrame('/', 'G-TEST</script>')).toBeNull();
  });
});
