/**
 * VoxMark AI - Background Service Worker (Manifest V3)
 * Handles context menu registration, lifecycle events, and content script injection.
 */

const CONTEXT_MENU_ID = "voxmark-read";

// Set up context menu on install / update
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: "🔊 Read Aloud with AI Voice",
      contexts: ["selection"]
    });
  });
});

/**
 * Checks if a tab's URL is restricted from content script execution.
 * @param {string} url
 * @returns {boolean}
 */
function isRestrictedUrl(url) {
  if (!url) return true;
  const restrictedProtocols = ["chrome:", "chrome-extension:", "edge:", "about:", "devtools:", "view-source:"];
  const restrictedHosts = ["chrome.google.com", "chromewebstore.google.com"];

  try {
    const parsed = new URL(url);
    if (restrictedProtocols.includes(parsed.protocol)) return true;
    if (restrictedHosts.includes(parsed.hostname)) return true;
  } catch {
    return true;
  }
  return false;
}

/**
 * Injects content scripts dynamically into an existing tab if not already loaded.
 * @param {number} tabId
 */
async function ensureContentScriptInjected(tabId) {
  try {
    await chrome.scripting.insertCSS({
      target: { tabId },
      files: ["content.css"]
    }).catch(() => {});

    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  } catch (err) {
    console.warn("[VoxMark AI] Failed to dynamically inject content script:", err);
    throw err;
  }
}

// A context-menu choice authorizes a single synthesis in that tab.
const pendingSpeech = new Map();
chrome.runtime.onInstalled.addListener(() => chrome.storage.sync.remove("openaiKey"));

async function synthesize(text) {
  const {openaiKey} = await chrome.storage.session.get("openaiKey");
  if (!openaiKey) return {error:"Enter a session key in VoxMark settings."};
  const prefs = await chrome.storage.sync.get({
    engine:"native",openaiModel:"tts-1",openaiVoice:"nova",rate:1
  });
  if (prefs.engine !== "openai") return {error:"Cloud mode is off."};
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method:"POST", redirect:"error", credentials:"omit",
    headers:{"Authorization":"Bearer "+openaiKey,"Content-Type":"application/json"},
    body:JSON.stringify({model:prefs.openaiModel,voice:prefs.openaiVoice,
      input:text.slice(0,4096),speed:Math.min(4,Math.max(0.25,prefs.rate))})
  });
  if (!response.ok) throw new Error("Request failed");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 16000000) throw new Error("Response too large");
  let binary = "";
  for (let offset=0;offset<bytes.length;offset+=16384) {
    binary += String.fromCharCode(...bytes.subarray(offset,offset+16384));
  }
  return {audio:btoa(binary)};
}

chrome.runtime.onMessage.addListener((message,sender,reply) => {
  if (message?.action !== "SYNTHESIZE" || sender.id !== chrome.runtime.id) return;
  const job = pendingSpeech.get(message.ticket);
  if (!job || job.tab !== sender.tab?.id || job.expires < Date.now()) {
    reply({error:"Select text again to authorize speech."});
    return;
  }
  pendingSpeech.delete(message.ticket);
  synthesize(job.text).then(reply,()=>reply({error:"Cloud speech unavailable."}));
  return true;
});

 // Handle context menu click
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID) return;

  const rawText = info.selectionText ? info.selectionText.trim() : "";
  if (!rawText) return;

  if (!tab || !tab.id) {
    console.error("[VoxMark AI] No active tab found.");
    return;
  }

  // Handle restricted pages (chrome://, Web Store, etc.)
  if (isRestrictedUrl(tab.url)) {
    console.warn(`[VoxMark AI] Cannot run on restricted URL: ${tab.url}`);
    chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#EF4444" });
    setTimeout(() => {
      chrome.action.setBadgeText({ tabId: tab.id, text: "" });
    }, 3000);
    return;
  }

  // Attempt sending message to content script
  const ticket = crypto.randomUUID();
  if ((await chrome.storage.sync.get({engine:"native"})).engine === "openai") {
    pendingSpeech.set(ticket, {tab:tab.id, text:rawText, expires:Date.now()+15000});
    setTimeout(() => pendingSpeech.delete(ticket), 15000);
  }
  const payload = {
    ticket,
    action: "READ_SELECTION",
    text: rawText
  };

  try {
    await chrome.tabs.sendMessage(tab.id, payload);
  } catch (err) {
    // Content script may not be loaded yet in this tab; dynamically inject and retry
    try {
      await ensureContentScriptInjected(tab.id);
      // Brief pause to allow listeners inside content.js to initialize
      await new Promise(resolve => setTimeout(resolve, 80));
      await chrome.tabs.sendMessage(tab.id, payload);
    } catch (injectionErr) {
      console.error("[VoxMark AI] Error communicating with tab after injection:", injectionErr);
    }
  }
});
