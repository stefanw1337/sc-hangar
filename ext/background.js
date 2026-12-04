// Opens the Ship planner in a tab: from the toolbar button, or from the "Ship planner" button in the RSI hangar.
// An open planner tab is brought forward instead of opening another.
async function openPlanner() {
  const url = browser.runtime.getURL('planner/planner.html');
  const [tab] = await browser.tabs.query({ url });
  if (tab) {
    await browser.tabs.update(tab.id, { active: true });
    await browser.windows.update(tab.windowId, { focused: true });
  } else await browser.tabs.create({ url });
}
browser.browserAction.onClicked.addListener(openPlanner);
browser.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'open-planner') openPlanner();
});
