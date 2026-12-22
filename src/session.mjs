// Play sessions from Client.txt: one per game launch ("LOG FILE OPENING" … "Closing game gracefully" or the
// next launch). Time between two log lines goes to one bucket: AFK (a gap of IDLE or more with no line at all,
// or the game's own AFK mode), out of focus (the game window lost focus), or play — and play time is credited
// to the zone the character is in. Only what the log writes is counted: no XP, kills or loot.
import fs from "node:fs";

export const IDLE = 5 * 60e3;
const timeOf = (l) => { const m = /^(\d{4})\/(\d\d)\/(\d\d) (\d\d:\d\d:\d\d)/.exec(l); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}`) : null; };

/** Zone type of an area id. areas: data/areas.json (ana hikâye acts and towns). */
export function zoneKind(id, areas = {}) {
  if (/^Hideout/i.test(id)) return "hideout";
  if (areas[id]?.town || /_town$/i.test(id) || /^Abyss_Hub$/i.test(id)) return "town";
  if (/Uber|Pinnacle|BossRoom|Arbiter|KingInTheMists|Xesht|Citadel/i.test(id)) return "boss";
  if (/^Map/i.test(id)) return "map";
  if (/^(Sanctum|Trial|Chaos|Ultimatum)/i.test(id)) return "trial";
  if (/^(Abyss|Breach|Expedition|Delirium|Ritual|Simulacrum|Incursion|Vaal)/i.test(id)) return "mechanic";
  if (areas[id] || /^(G\d|P\d|C_G\d|Conquerors_)/i.test(id)) return "story";
  return "other";
}

const blank = (t) => ({ start: t, end: t, closed: false, play: 0, unfocus: 0, afk: 0, kinds: {}, zones: {}, instances: 0, maps: 0, mapMs: 0,
  chars: {}, deaths: [], passives: 0, trades: 0, whispersIn: 0, whispersOut: 0, identified: 0, keys: 0 });

/** Every session in the log lines, oldest first. */
export function sessionsOf(lines, areas = {}) {
  const out = [];
  let s = null, zone = null, focus = true, afkMode = false, prev = null, others = new Set();
  const seen = new Set();
  const finish = () => {
    if (!s) return;
    // A name that joined or left our area is someone else: their deaths and level-ups are not ours.
    s.deaths = s.deaths.filter((d) => !others.has(d.name));
    for (const n of others) delete s.chars[n];
    s.maps = new Set(s.mapIds).size; delete s.mapIds;
    if (s.end - s.start >= 60e3) out.push(s);
    s = null;
  };
  for (const l of lines) {
    const t = timeOf(l);
    if (t == null) continue;
    if (l.includes("***** LOG FILE OPENING")) { finish(); s = blank(t); s.mapIds = []; zone = null; focus = true; afkMode = false; prev = t; others = new Set(); seen.clear(); continue; }
    if (!s) continue;
    // Other players' chat keeps coming while we are away: it neither counts as activity nor moves the clock.
    if (/\] [#$%&]\S*?: |\] @From /.test(l)) { if (/\] @From /.test(l)) s.whispersIn++; continue; }
    // The time since the last line goes to one bucket, decided by the state before this line.
    const dt = Math.max(0, t - prev); prev = t;
    if (dt >= IDLE || afkMode) s.afk += dt;
    else if (!focus) s.unfocus += dt;
    else {
      s.play += dt;
      if (zone) { s.kinds[zone.kind] = (s.kinds[zone.kind] ?? 0) + dt; const z = (s.zones[zone.id] ??= { id: zone.id, name: zone.name, kind: zone.kind, ms: 0, n: 0 }); z.ms += dt; z.name ??= zone.name; if (zone.kind === "map") s.mapMs += dt; }
    }
    s.end = t;
    let m;
    if ((m = /Generating level (\d+) area "([^"]+)"(?: with seed (\d+))?/.exec(l))) {
      zone = { id: m[2], level: Number(m[1]), kind: zoneKind(m[2], areas), name: areas[m[2]]?.name ?? null };
      const inst = `${m[2]}#${m[3] ?? ""}`;
      if (!seen.has(inst)) { seen.add(inst); s.instances++; (s.zones[zone.id] ??= { id: zone.id, name: zone.name, kind: zone.kind, ms: 0, n: 0 }).n++; if (zone.kind === "map") s.mapIds.push(inst); }
      continue;
    }
    if ((m = /\[SCENE\] Set Source \[(.+?)\]/.exec(l))) { if (zone && !zone.name && !/^\((null|unknown)\)$/.test(m[1])) { zone.name = m[1]; if (s.zones[zone.id]) s.zones[zone.id].name ??= m[1]; } continue; }
    if (l.includes("[WINDOW] Lost focus")) { focus = false; continue; }
    if (l.includes("[WINDOW] Gained focus")) { focus = true; continue; }
    if (l.includes("Closing game gracefully")) { s.closed = true; finish(); continue; }
    if (/\] : AFK mode is now ON/.test(l)) { afkMode = true; continue; }
    if (/\] : AFK mode is now OFF/.test(l)) { afkMode = false; continue; }
    if ((m = /\] : (.+?) has (?:joined|left) the area\.$/.exec(l))) { others.add(m[1]); continue; }
    if ((m = /\] : (\S+) has been slain\./.exec(l))) { s.deaths.push({ name: m[1], zone: zone?.name ?? zone?.id ?? null, kind: zone?.kind ?? null, at: t }); continue; }
    if ((m = /\] : (.+?) \(([^)]+)\) is now level (\d+)/.exec(l))) { const c = (s.chars[m[1]] ??= { name: m[1], cls: m[2], from: Number(m[3]) - 1, to: Number(m[3]), ups: 0 }); c.cls = m[2]; c.to = Number(m[3]); c.ups++; continue; }
    if (l.includes("Successfully allocated passive skill")) { s.passives++; continue; }
    if (/\] : Trade accepted\./.test(l)) { s.trades++; continue; }
    if (/\] @To /.test(l)) { s.whispersOut++; continue; }
    if ((m = /\] : (\d+) Items? identified/.exec(l))) { s.identified += Number(m[1]); continue; }
    if (/\] : Collected an? \w+ Key/.test(l)) { s.keys++; continue; }
  }
  // The last session is still going when the log ends without a close line (or the game is running now).
  if (s) { s.open = true; finish(); }
  return out.map(shape);
}

/** Compact form for the UI: zone lists sorted, characters as a list, totals. */
function shape(s) {
  const zones = Object.values(s.zones).filter((z) => z.ms >= 1000).sort((a, b) => b.ms - a.ms);
  const chars = Object.values(s.chars).sort((a, b) => b.ups - a.ups);
  const deathZones = {};
  for (const d of s.deaths) { const k = d.zone ?? "?"; deathZones[k] = (deathZones[k] ?? 0) + 1; }
  return {
    start: s.start, end: s.end, closed: s.closed, open: !!s.open, total: s.end - s.start, play: s.play, unfocus: s.unfocus, afk: s.afk,
    kinds: s.kinds, zones: zones.slice(0, 12), zoneCount: s.instances, maps: s.maps, mapAvg: s.maps ? Math.round(s.mapMs / s.maps) : 0,
    chars, deaths: s.deaths.length, deathZones: Object.entries(deathZones).sort((a, b) => b[1] - a[1]), passives: s.passives,
    trades: s.trades, whispersIn: s.whispersIn, whispersOut: s.whispersOut, identified: s.identified, keys: s.keys,
  };
}

/** Sessions of a whole Client.txt (read once, off the main path in 4 MB pieces). */
export async function sessionsFromFile(file, areas) {
  const fd = await fs.promises.open(file, "r");
  const lines = [];
  try {
    const size = (await fd.stat()).size, chunk = 4 * 1024 * 1024;
    let rest = "";
    for (let pos = 0; pos < size; pos += chunk) {
      const buf = Buffer.alloc(Math.min(chunk, size - pos));
      await fd.read(buf, 0, buf.length, pos);
      const ls = (rest + buf.toString("utf8")).split(/\r?\n/);
      rest = ls.pop() ?? "";
      for (const x of ls) lines.push(x);
      await new Promise((r) => setImmediate(r));
    }
    if (rest) lines.push(rest);
  } finally { await fd.close(); }
  return sessionsOf(lines, areas);
}
