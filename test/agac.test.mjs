// Passives are named by the class's own nodes (player report, 26 Dec 2026).
import assert from "node:assert/strict";
import { makeBuild } from "../src/importer.mjs";
const names = (className, ascendancyId, nodes) => makeBuild({ id: "t", name: "t", source: "t", className, ascendancyId, stages: [{ name: "1", level: 10, nodes, gems: [], uniques: [], slots: [], gear: [] }] }).build.treeStages[0].notables;
assert.deepEqual(names("Witch", "Witch1", ["51184"]), ["Raw Destruction"]);
assert.deepEqual(names("Sorceress", "Sorceress1", ["51184"]), ["Raw Power"]);
assert.deepEqual(names("Huntress", "Huntress1", ["28992"]), ["Primal Instinct"]);
assert.deepEqual(names("Ranger", "Ranger1", ["28992"]), ["Honed Instincts"]);
console.log("agac: ok");
