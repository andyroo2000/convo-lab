const publicPages = new Set([
  '/',
  '/tools',
  '/tools/japanese-date',
  '/tools/japanese-time',
  '/tools/japanese-counters',
  '/tools/japanese-money',
  '/tools/japanese-verbs',
  '/tools/credits',
]);

// Keep third-party code out of the application document. An opaque frame cannot
// observe router transitions, page titles, form contents or the parent's history.
export default function publicAnalyticsFrame(
  pathname: string,
  measurementId?: string
): string | null {
  const id = measurementId?.trim();
  if (!publicPages.has(pathname)) return null;
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return null;
  const fields = {
    page_location: window.location.origin + pathname,
    page_path: pathname,
    page_title: pathname === '/' ? 'ConvoLab' : 'Public tools',
    page_referrer: '',
  };
  const html = `<!doctype html><meta name="referrer" content="no-referrer"><title>Public page</title>
<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>
window.dataLayer = [];
function gtag(){window.dataLayer.push(arguments)}
gtag('js', new Date());
gtag('config', '${id}', {send_page_view:false, allow_google_signals:false, ...${JSON.stringify(fields)}});
gtag('event', 'page_view', ${JSON.stringify(fields)});
</script>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
