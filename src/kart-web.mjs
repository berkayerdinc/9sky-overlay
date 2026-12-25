// Gives the pages' plain scripts (popup.js, sayfalar.js) the shared card module, KART, and its English words. Loaded
// before the page's load event, and a verdict only comes after it. EN is i18n.js's table; a word it has is kept.
import * as KART from "./kart.mjs";
globalThis.KART = KART;
for (const [k, v] of Object.entries(KART.KART_EN)) EN[k] ??= v;
