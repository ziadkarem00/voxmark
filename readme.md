# VoxMark AI

**Right-click text-to-speech for Chromium browsers.** Highlight webpage text, choose the context-menu action, and listen through your browser's speech engine or the optional OpenAI speech API.

<p align="center"><img src="docs/preview.jpg" alt="Actual VoxMark AI settings popup, native browser mode" width="320"></p>

*Actual local extension-popup rendering with simulated Chrome sync storage; no API key, cloud request or speech audio was used during the screenshot test.*

## Features

- Right-click an eligible text selection and choose **Read Aloud with AI Voice**.
- Native browser speech synthesis; the available voices depend on browser and operating system.
- Optional OpenAI `tts-1` / `tts-1-hd` speech requests, configured in the settings popup.
- Floating Shadow DOM playback controller with pause/resume, stop and playback progress.
- Native mode splits text at sentence boundaries and uses a watchdog for long passages to reduce speech-engine timeouts.
- Speed and native voice pitch controls, voice selection and preview.

## Install (unpacked)

```bash
git clone https://github.com/ziadkarem00/voxmark.git
```

Or use **Code → Download ZIP** and extract it.

1. Open `chrome://extensions`, `brave://extensions`, or `edge://extensions`.
2. Enable Developer mode, select **Load unpacked**, and choose the folder containing `manifest.json`.
3. Pin the extension. Native Browser mode is the default; no API key is required for that mode.
4. Highlight text on a regular webpage, right-click and choose **Read Aloud with AI Voice**. Use the floating controller or popup to pause or stop.
5. The popup allows switching between Native Browser and OpenAI Cloud modes.

Some browser-managed pages, store pages and privileged URLs do not allow the extension to inject its reading controls.

## Privacy, permissions and Cloud mode

VoxMark requests `contextMenus`, `activeTab`, `scripting`, `storage` and broad `<all_urls>` host access for reading controls on eligible webpages. Settings use **chrome.storage.sync** and may sync with the browser account. Native speech synthesis uses browser/OS voices, which may be local or provider-backed; it is not a blanket guarantee of offline processing.

Cloud mode sends selected text directly to the OpenAI speech endpoint with the supplied API key. The implementation currently caps that request at 4,096 characters. It can incur API usage charges, and model/voice availability can change. The API key is currently saved in browser sync storage, not a dedicated secure key vault; native mode is preferable until secret-storage handling is hardened. Never use Cloud mode for confidential text without authorization.

## Code structure

```
manifest.json      Manifest V3 permissions + registrations
background.js      Context menu and content script injection
content.js         Speech engines, chunking, Shadow DOM controls
content.css        Playback HUD styles
popup.html         Settings popup
popup.js           Settings, voices, preview and storage
icons/             Extension icons
screenshots/       Existing promotional visuals
docs/preview.jpg   Actual local popup preview
```

## Verification

All three JavaScript scripts passed syntax checks. The popup was rendered locally and native/cloud panel switching verified using simulated Chrome storage, with no real key or external speech request. End-to-end browser installation, OS voice playback and paid cloud synthesis were not exercised.

## Licensing

First-party extension source code is available under the [MIT License](LICENSE). Any third-party components, fonts, icons, screenshots, branding and other visual assets retain their applicable rights and notices. External speech services remain subject to their own terms; the project license does not grant rights to those services.
