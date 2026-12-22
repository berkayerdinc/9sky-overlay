import assert from "node:assert/strict";
import { sessionsOf, zoneKind } from "../src/session.mjs";

const L = (hms, msg) => `2026/12/18 ${hms} 1 a [INFO Client 1] ${msg}`;
{
  assert.equal(zoneKind("HideoutShoreline"), "hideout");
  assert.equal(zoneKind("G5_town", { G5_town: { town: true } }), "town");
  assert.equal(zoneKind("G6_1", { G6_1: { act: 6 } }), "story");
  assert.equal(zoneKind("MapWoodland"), "map");
  assert.equal(zoneKind("Sanctum_1"), "trial");
  assert.equal(zoneKind("Abyss_Depths"), "mechanic");
  const [s] = sessionsOf([
    "2026/12/18 10:00:00 ***** LOG FILE OPENING *****",
    L("10:00:10", 'Generating level 65 area "MapWoodland" with seed 7'),
    L("10:04:10", "[SCENE] Set Source [Woodland]"),
    L("10:05:00", ": Testchar has been slain."),
    L("10:06:00", "#Someone: global chat while we play"),
    L("10:08:00", ": Testchar (Lich) is now level 64"),
    L("10:08:05", "] Successfully allocated passive skill id: x"),
    L("10:09:00", "[WINDOW] Lost focus"),
    L("10:11:00", "[WINDOW] Gained focus"),
    // 10 minutes of silence (only chat) → AFK
    L("10:15:00", "#Someone: hello"),
    L("10:21:00", 'Generating level 65 area "HideoutShoreline" with seed 1'),
    L("10:22:00", ": AFK mode is now ON. Autoreply \"x\""),
    L("10:25:00", ": AFK mode is now OFF."),
    L("10:26:00", ": 3 Items identified"),
    L("10:27:00", "Closing game gracefully"),
  ]);
  assert.equal(s.closed, true);
  assert.equal(s.total, 27 * 60e3);
  assert.equal(s.unfocus, 2 * 60e3);
  assert.equal(s.afk, 10 * 60e3 + 3 * 60e3);
  assert.equal(s.play, s.total - s.unfocus - s.afk);
  assert.equal(s.maps, 1);
  assert.equal(s.deaths, 1);
  assert.deepEqual(s.deathZones, [["Woodland", 1]]);
  assert.equal(s.chars[0].to, 64);
  assert.equal(s.passives, 1);
  assert.equal(s.identified, 3);
  assert.ok(s.kinds.map > 8 * 60e3 && s.kinds.hideout > 0);
}
console.log("session ok");
