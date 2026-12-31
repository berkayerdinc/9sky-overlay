// Finding Client.txt: Steam libraries on other drives (libraryfolders.vdf), Epic manifests, the game's exe.
import assert from "node:assert/strict";
const { steamLibraries, epicInstalls, logFromExe, findLog } = await import("../src/log.mjs");
const vdf = `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"F:\\\\Oyunlar\\\\SteamLibrary"\n\t}\n}`;
assert.deepEqual(steamLibraries(vdf), ["C:/Program Files (x86)/Steam", "F:/Oyunlar/SteamLibrary"]);
assert.deepEqual(epicInstalls([JSON.stringify({ DisplayName: "Path of Exile 2", InstallLocation: "G:\\Epic\\PathOfExile2" }), "{bad", JSON.stringify({ DisplayName: "Fortnite", InstallLocation: "C:\\F" })]), ["G:/Epic/PathOfExile2"]);
assert.match(logFromExe("D:/X/Path of Exile 2/PathOfExile.exe").replace(/\\/g, "/"), /D:\/X\/Path of Exile 2\/logs\/Client\.txt$/);
assert.match(logFromExe("D:/K/PathOfExile_KG.exe", () => true), /KakaoClient\.txt$/); assert.match(logFromExe("D:/K/PathOfExile_KG.exe", () => false), /[\\/]Client\.txt$/); // the Korean client
// A library on F: found through the vdf.
const files = { "C:/Program Files (x86)/Steam/steamapps/libraryfolders.vdf": vdf, "F:/Oyunlar/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt": "" };
const io = { exists: (p) => p in files, read: (p) => files[p], list: () => [] };
assert.equal(findLog(io), "F:/Oyunlar/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt");
console.log("ok   Steam vdf, Epic manifest, exe path, other-drive library");
