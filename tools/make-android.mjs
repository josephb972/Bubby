// Copies the extension's UI into the Android project's assets, with a small shim standing in for the chrome.* APIs.
// Usage: node tools/make-android.mjs   then   cd android && gradle assembleDebug   (needs the Android SDK)
import { cp, rm, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'android/app/src/main/assets/www');
await rm(dest, { recursive: true, force: true });
await cp(join(root, 'extension'), dest, { recursive: true, filter: s => !/README\.md$/.test(s) });

const shim = `// Stands in for the chrome.* extension APIs inside the Android WebView.
(() => {
  const noop = () => Promise.resolve();
  const ev = { addListener() {} };
  window.chrome = {
    storage: { local: {
      get: async k => { try { const v = localStorage.getItem('bubby-' + k); return v ? { [k]: JSON.parse(v) } : {}; } catch (e) { return {}; } },
      set: async o => { try { for (const k in o) localStorage.setItem('bubby-' + k, JSON.stringify(o[k])); } catch (e) {} },
    } },
    runtime: { connect: () => ({ onMessage: ev, onDisconnect: ev, postMessage() {} }), sendMessage: noop, onMessage: ev },
    action: { setBadgeText: noop, setTitle: noop, setBadgeBackgroundColor: noop, setIcon: noop },
  };
})();
`;
await writeFile(join(dest, 'popup/shim.js'), shim);
let html = await readFile(join(dest, 'popup/popup.html'), 'utf8');
html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=468, user-scalable=no">')
  .replace('<script type="module" src="popup.js">', '<script src="shim.js"></script>\n<script type="module" src="popup.js">');
await writeFile(join(dest, 'popup/popup.html'), html);
console.log('Android assets ready:', dest);
