// Network requests for the content scripts (high-res RSI images, starcitizen.tools wiki lookups).
// Done here so they aren't limited by the page's cross-origin rules.
browser.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'xhr') return undefined;
  return (async () => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), msg.timeout || 60000);
    try {
      const res = await fetch(msg.url, { method: msg.method || 'GET', signal: ctl.signal, credentials: 'omit' });
      if (msg.responseType === 'blob') {
        return { status: res.status, buffer: await res.arrayBuffer(), type: res.headers.get('content-type') || '' };
      }
      return { status: res.status, text: await res.text() };
    } catch (e) {
      return { error: e.name === 'AbortError' ? 'timeout' : String(e) };
    } finally {
      clearTimeout(timer);
    }
  })();
});
