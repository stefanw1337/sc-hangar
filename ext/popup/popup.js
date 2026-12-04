// Lists the settings and commands of the RSI page in the current tab
(async () => {
  const box = document.getElementById('cmds');
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let menu = null;
  try { menu = await browser.tabs.sendMessage(tab.id, { type: 'menu-list' }); } catch { /* not a hangar page */ }
  if (Array.isArray(menu)) menu = { commands: menu, toggles: [] }; // older content script
  box.textContent = '';
  if (!menu || (!menu.commands.length && !menu.toggles.length)) {
    const p = document.createElement('p');
    p.textContent = 'Open your RSI hangar (My Gear → Pledges) or the Buy Back page to use these settings.';
    box.appendChild(p);
    return;
  }

  // Switches
  for (const t of menu.toggles) {
    const label = document.createElement('label');
    label.className = 'switch';
    const text = document.createElement('span');
    text.textContent = t.name;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = t.on;
    input.addEventListener('change', async () => {
      try { input.checked = await browser.tabs.sendMessage(tab.id, { type: 'toggle-set', name: t.name, on: input.checked }); }
      catch { input.checked = !input.checked; }
    });
    const knob = document.createElement('i');
    label.append(text, input, knob);
    box.appendChild(label);
  }
  if (menu.toggles.length && menu.commands.length) box.appendChild(document.createElement('hr'));

  // Commands
  for (const name of menu.commands) {
    const b = document.createElement('button');
    b.textContent = name;
    b.addEventListener('click', async () => {
      await browser.tabs.sendMessage(tab.id, { type: 'menu-run', name });
      window.close();
    });
    box.appendChild(b);
  }
})();
