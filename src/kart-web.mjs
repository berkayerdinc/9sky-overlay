// Gives the pages' plain scripts the shared rules: KART (the card, kart.mjs) and YOL (the Yol Haritası, yol.mjs), with their
// English words. Loaded before the page's load event; verdicts and the first state only come after it. EN is i18n.js's
// table; a word it has is kept.
import * as KART from "./kart.mjs";
import * as YOL from "./yol.mjs";
globalThis.KART = KART;
globalThis.YOL = YOL;
for (const [k, v] of Object.entries({ ...KART.KART_EN, ...YOL.YOL_EN })) EN[k] ??= v;
