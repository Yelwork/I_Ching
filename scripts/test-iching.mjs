import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const code = fs.readFileSync(new URL("../js/iching.js", import.meta.url), "utf8");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const Y = sandbox.window.YiJing;

// 觀梅占：辰年十二月十七日申時 → 澤火革，初爻動，變咸，互見乾巽，體兌用離
const mei = Y.castFromNumbers(5, 12, 17, 9);
assert.equal(mei.upper.name, "兌");
assert.equal(mei.lower.name, "離");
assert.equal(mei.moving, 1);
assert.equal(mei.huUpper.name, "乾");
assert.equal(mei.huLower.name, "巽");
assert.equal(mei.bianUpper.name, "兌");
assert.equal(mei.bianLower.name, "艮");
assert.equal(mei.ti.name, "兌");
assert.equal(mei.yong.name, "離");
assert.equal(mei.relation.label, "用克體");

// 整除取滿數
assert.equal(Y.mod(8, 8), 8);
assert.equal(Y.mod(16, 8), 8);
assert.equal(Y.mod(6, 6), 6);
assert.equal(Y.mod(12, 6), 6);

// 數字：8 與 5 → 坤上巽下，地風升，初爻動
const pair = Y.castFromPair(8, 5);
assert.equal(pair.upper.name, "坤");
assert.equal(pair.lower.name, "巽");
assert.equal(pair.moving, 1);

// 六十四組上下卦都能還原
const data = fs.readFileSync(new URL("../js/data.js", import.meta.url), "utf8");
const dataBox = { window: {} };
vm.createContext(dataBox);
vm.runInContext(code, dataBox);
vm.runInContext(data, dataBox);
const hexes = dataBox.window.YI_DATA.HEXAGRAMS;
assert.equal(hexes.length, 64);
const seen = new Set();
for (const h of hexes) {
  const key = h.upper + "-" + h.lower;
  assert.equal(seen.has(key), false, key);
  seen.add(key);
  const lines = Y.hexagramLines(h.upper, h.lower);
  assert.equal(lines.length, 6);
}
assert.equal(seen.size, 64);

const lessons60 = dataBox.window.YI_DATA.lessonsFor(60);
const lessons30 = dataBox.window.YI_DATA.lessonsFor(30);
assert.equal(lessons60.length, 60);
assert.equal(lessons30.length, 30);
assert.ok(lessons60.every((d) => d.cards.length > 0 && d.title));
assert.ok(dataBox.window.YI_DATA.cardsFor(60).length > 80);

console.log("ok", {
  cards60: dataBox.window.YI_DATA.cardsFor(60).length,
  cards30: dataBox.window.YI_DATA.cardsFor(30).length
});
