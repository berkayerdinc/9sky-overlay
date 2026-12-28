// Items copied one after another (a stash tab to sell, a ritual's rewards), all of them priced. Until 1.0.12 a newer Ctrl+C
// threw out the ones still waiting, and a pause of the trade site stood in the player's way as a countdown. Now every copy
// joins this line: the card says at once what the item's mods say, the prices come one by one, inside the site's own rules.
const MAX = 60, OLD = 30 * 60e3;
/**
 * price(item) → the price, or throws { retryAt } while the site's allowance fills up.
 * first(item) → what is known without a search: { weak, strong } or null.
 * current() → the verdict on the card now. on: { wait(x, e), done(x, price), fail(x, e), change(list) }.
 */
export function line({ price, first = () => null, current = () => null, on = {}, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const list = []; let busy = false, held = null; // held: the pause the line is in ({ retryAt, own, message })
  const change = () => on.change?.(list.map((x) => x));
  // The item on the card first, then those that look valuable, in the order they were copied; the weak ones last.
  const next = () => list.find((x) => x.v === current()) ?? list.find((x) => !x.weak) ?? list[0];
  async function run() {
    if (busy) return; busy = true;
    try {
      while (list.length) {
        for (let i = list.length - 1; i >= 0; i--) if (now() - list[i].at > OLD) on.fail?.(list.splice(i, 1)[0], new Error("old"));
        const x = next(); if (!x) break;
        let p = null, e = null;
        try { p = await price(x.item); } catch (err) { e = err; }
        if (e?.retryAt) {
          held = e; for (const y of list) on.wait?.(y, e);
          await sleep(Math.max(300, e.retryAt - now() + 300)); held = null; continue;
        }
        const i = list.indexOf(x); if (i >= 0) list.splice(i, 1);
        try { await (e ? on.fail?.(x, e) : on.done?.(x, p)); } catch {}
        change();
      }
    } finally { busy = false; }
  }
  return {
    add(item, v) {
      const text = item.text ?? "", same = list.findIndex((x) => x.text && x.text === text);
      if (same >= 0) list.splice(same, 1); // the same item copied again: its newest card gets the price
      const look = first(item), x = { item, v, text, at: now(), look, weak: !!look?.weak };
      list.push(x); if (list.length > MAX) on.fail?.(list.shift(), new Error("full"));
      if (held) on.wait?.(x, held);
      change(); run(); return x;
    },
    waiting: () => list.length, get busy() { return busy; }, clear() { list.length = 0; change(); },
  };
}
