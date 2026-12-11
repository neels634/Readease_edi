/** Promise-based runtime messaging that never throws. */
export async function send(type, payload = {}) {
  try {
    const res = await chrome.runtime.sendMessage({ type, ...payload });
    return res ?? { ok: false, error: 'No response' };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}

/** Send to the content script of the active tab. */
export async function sendToActiveTab(type, payload = {}) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return { ok: false, error: 'No active tab' };
    const res = await chrome.tabs.sendMessage(tab.id, { type, ...payload });
    return res ?? { ok: true };
  } catch (err) {
    return { ok: false, error: 'ReadEase cannot run on this page (browser pages and the Web Store are protected). Reload the tab if you just installed the extension.' };
  }
}
