/* 易經結構與梅花易數排盤。爻序一律由下而上：初爻在前。 */
(function (root) {
  const TRIGRAMS = [
    { id: "qian", name: "乾", xiang: "天", lines: [1, 1, 1], number: 1, wuxing: "金", nature: "剛健", family: "父", body: "首", direction: "西北", animal: "馬" },
    { id: "dui", name: "兌", xiang: "澤", lines: [1, 1, 0], number: 2, wuxing: "金", nature: "喜悅", family: "少女", body: "口", direction: "西", animal: "羊" },
    { id: "li", name: "離", xiang: "火", lines: [1, 0, 1], number: 3, wuxing: "火", nature: "光明", family: "中女", body: "目", direction: "南", animal: "雉" },
    { id: "zhen", name: "震", xiang: "雷", lines: [1, 0, 0], number: 4, wuxing: "木", nature: "震動", family: "長男", body: "足", direction: "東", animal: "龍" },
    { id: "xun", name: "巽", xiang: "風", lines: [0, 1, 1], number: 5, wuxing: "木", nature: "順入", family: "長女", body: "股", direction: "東南", animal: "雞" },
    { id: "kan", name: "坎", xiang: "水", lines: [0, 1, 0], number: 6, wuxing: "水", nature: "險陷", family: "中男", body: "耳", direction: "北", animal: "豕" },
    { id: "gen", name: "艮", xiang: "山", lines: [0, 0, 1], number: 7, wuxing: "土", nature: "止靜", family: "少男", body: "手", direction: "東北", animal: "狗" },
    { id: "kun", name: "坤", xiang: "地", lines: [0, 0, 0], number: 8, wuxing: "土", nature: "柔順", family: "母", body: "腹", direction: "西南", animal: "牛" }
  ];

  const TRIGRAM_BY_ID = Object.fromEntries(TRIGRAMS.map((t) => [t.id, t]));
  const TRIGRAM_BY_NUMBER = Object.fromEntries(TRIGRAMS.map((t) => [t.number, t]));
  const TRIGRAM_BY_LINES = Object.fromEntries(TRIGRAMS.map((t) => [t.lines.join(""), t]));

  const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

  const SHENG = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  const KE = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

  function mod(n, m) {
    const r = n % m;
    return r === 0 ? m : r;
  }

  function trigramFromLines(lines) {
    return TRIGRAM_BY_LINES[lines.join("")];
  }

  function hexagramLines(upperId, lowerId) {
    return TRIGRAM_BY_ID[lowerId].lines.concat(TRIGRAM_BY_ID[upperId].lines);
  }

  function mutual(lines) {
    const lower = trigramFromLines(lines.slice(1, 4));
    const upper = trigramFromLines(lines.slice(2, 5));
    return { upper: upper.id, lower: lower.id, lines: lower.lines.concat(upper.lines) };
  }

  function changed(lines, moving) {
    const next = lines.slice();
    next[moving - 1] = next[moving - 1] ? 0 : 1;
    return next;
  }

  function relation(tiWx, yongWx) {
    if (tiWx === yongWx) return { key: "bihe", label: "比和", note: "體用同一五行，傳統看作氣勢相順。" };
    if (SHENG[yongWx] === tiWx) return { key: "yongShengTi", label: "用生體", note: "用卦生助體卦，傳統看作有進益。" };
    if (KE[tiWx] === yongWx) return { key: "tiKeYong", label: "體克用", note: "體卦克制用卦，傳統看作事可成，但要用力。" };
    if (SHENG[tiWx] === yongWx) return { key: "tiShengYong", label: "體生用", note: "體卦去生用卦，傳統看作耗泄。" };
    return { key: "yongKeTi", label: "用克體", note: "用卦克制體卦，傳統看作事情受阻。" };
  }

  function castFromNumbers(year, month, day, hour) {
    const upperSum = year + month + day;
    const total = upperSum + hour;
    const upperNum = mod(upperSum, 8);
    const lowerNum = mod(total, 8);
    const moving = mod(total, 6);
    return assemble(upperNum, lowerNum, moving, {
      method: "time",
      upperSum,
      total,
      year,
      month,
      day,
      hour
    });
  }

  function castFromPair(a, b) {
    const upperNum = mod(a, 8);
    const lowerNum = mod(b, 8);
    const moving = mod(a + b, 6);
    return assemble(upperNum, lowerNum, moving, { method: "pair", a, b, total: a + b });
  }

  function assemble(upperNum, lowerNum, moving, meta) {
    const upper = TRIGRAM_BY_NUMBER[upperNum];
    const lower = TRIGRAM_BY_NUMBER[lowerNum];
    const lines = lower.lines.concat(upper.lines);
    const hu = mutual(lines);
    const bianLines = changed(lines, moving);
    const bianUpper = trigramFromLines(bianLines.slice(3, 6));
    const bianLower = trigramFromLines(bianLines.slice(0, 3));
    const movingInUpper = moving >= 4;
    const ti = movingInUpper ? lower : upper;
    const yong = movingInUpper ? upper : lower;
    return {
      meta,
      upperNum,
      lowerNum,
      moving,
      upper,
      lower,
      lines,
      huUpper: TRIGRAM_BY_ID[hu.upper],
      huLower: TRIGRAM_BY_ID[hu.lower],
      bianUpper,
      bianLower,
      bianLines,
      ti,
      yong,
      movingInUpper,
      relation: relation(ti.wuxing, yong.wuxing)
    };
  }

  root.YiJing = {
    TRIGRAMS,
    TRIGRAM_BY_ID,
    TRIGRAM_BY_NUMBER,
    BRANCHES,
    SHENG,
    KE,
    mod,
    trigramFromLines,
    hexagramLines,
    mutual,
    changed,
    relation,
    castFromNumbers,
    castFromPair
  };
})(window);
