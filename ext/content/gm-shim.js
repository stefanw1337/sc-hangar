// Small stand-ins for the two Tampermonkey functions the scripts use, so the same code runs as an extension.
// All content scripts of this extension share one scope, so these are visible to hires.js and expand.js.

/* exported GM_xmlhttpRequest, GM_registerMenuCommand, hxRegisterToggle */

function GM_xmlhttpRequest(d) {
  browser.runtime.sendMessage({
    type: 'xhr', url: d.url, method: d.method || 'GET', responseType: d.responseType, timeout: d.timeout,
  }).then((r) => {
    if (!r || r.error) {
      if (r && r.error === 'timeout') { if (d.ontimeout) d.ontimeout(); }
      else if (d.onerror) d.onerror({ error: r ? r.error : 'no response' });
      return;
    }
    const response = r.buffer ? new Blob([r.buffer], { type: r.type }) : r.text;
    if (d.onload) d.onload({ status: r.status, response, responseText: r.text || '' });
  }, (e) => { if (d.onerror) d.onerror({ error: String(e) }); });
}

// Menu commands are shown as buttons in the toolbar popup
const HX_MENU = new Map();
function GM_registerMenuCommand(name, fn) { HX_MENU.set(name, fn); }

// On/off settings are shown as switches in the toolbar popup
const HX_TOGGLES = new Map();
function hxRegisterToggle(name, get, set) { HX_TOGGLES.set(name, { get, set }); }

browser.runtime.onMessage.addListener((msg) => {
  if (!msg) return undefined;
  if (msg.type === 'menu-list') {
    return Promise.resolve({
      commands: [...HX_MENU.keys()],
      toggles: [...HX_TOGGLES].map(([name, t]) => ({ name, on: !!t.get() })),
    });
  }
  if (msg.type === 'toggle-set' && HX_TOGGLES.has(msg.name)) {
    HX_TOGGLES.get(msg.name).set(!!msg.on);
    return Promise.resolve(!!HX_TOGGLES.get(msg.name).get());
  }
  if (msg.type === 'menu-run' && HX_MENU.has(msg.name)) {
    // Run after replying, so a confirm/alert in the command doesn't keep the popup waiting
    setTimeout(() => HX_MENU.get(msg.name)(), 0);
    return Promise.resolve(true);
  }
  return undefined;
});
