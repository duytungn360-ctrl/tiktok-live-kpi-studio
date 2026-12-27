// server/index.ts
import express from "express";
import fs2 from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";

// src/data/seedData.ts
function distributeDailyLogs(month, currentDay, creator, pattern) {
  const days = pattern.activeDayIndices.filter((d) => d >= 1 && d <= currentDay);
  const starSet = new Set(pattern.starDayIndices ?? []);
  const intSet = new Set(pattern.activeIntIndices ?? []);
  const consSet = new Set(pattern.consistentIndices ?? []);
  const allDaySet = /* @__PURE__ */ new Set([...days, ...starSet, ...intSet, ...consSet]);
  const allDays = Array.from(allDaySet).sort((a, b) => a - b);
  if (allDays.length === 0) return [];
  const n = days.length;
  const weights = pattern.diamondWeights && pattern.diamondWeights.length === n ? pattern.diamondWeights : days.map((_, idx) => 0.7 + idx * 37 % 10 * 0.08 + (idx >= n - 5 ? 0.35 : 0));
  const wSum = weights.reduce((s, w) => s + w, 0) || 1;
  const diamondByDay = /* @__PURE__ */ new Map();
  const battleByDay = /* @__PURE__ */ new Map();
  const hoursByDay = /* @__PURE__ */ new Map();
  let remDiamonds = creator.diamonds;
  let remBattle = creator.battleDiamonds;
  let remHours = creator.liveHours;
  days.forEach((d, idx) => {
    const isLast = idx === n - 1;
    const share = weights[idx] / wSum;
    const dm = isLast ? remDiamonds : Math.round(creator.diamonds * share);
    const bt = isLast ? remBattle : Math.min(dm, Math.round(creator.battleDiamonds * share));
    const hr = isLast ? Math.max(0, Math.round(remHours * 1e3) / 1e3) : Math.round(creator.liveHours / n * 1e3) / 1e3;
    diamondByDay.set(d, Math.max(0, dm));
    battleByDay.set(d, Math.max(0, bt));
    hoursByDay.set(d, hr);
    remDiamonds -= Math.max(0, dm);
    remBattle -= Math.max(0, bt);
    remHours -= hr;
  });
  const validDaySet = new Set(days.slice(0, creator.validLiveDays));
  return allDays.map((d) => {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    return {
      id: `${date}_${creator.id}`,
      date,
      creatorId: creator.id,
      diamonds: diamondByDay.get(d) ?? 0,
      battleDiamonds: battleByDay.get(d) ?? 0,
      liveHours: hoursByDay.get(d) ?? 0,
      isValidDay: validDaySet.has(d),
      isStarDay: starSet.has(d),
      isActiveInteractionDay: intSet.has(d),
      isConsistentPresenceDay: consSet.has(d),
      isEstimated: true
    };
  });
}
function range(start, end) {
  const out = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}
function buildNov2026Dataset() {
  const creators = [
    {
      id: "nyny17087",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 17388,
      // +1160% MoM
      diamonds: 219090,
      battleDiamonds: 185857,
      validLiveDays: 27,
      liveHours: 130.0203,
      // 130h 1m exact from Backstage 28/11 15:33 UTC
      starMaintainEligible: true,
      starBreakthroughEligible: false,
      starDays: 27,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "Idol b\u1EE9t ph\xE1 #1 th\xE1ng 11 (B\u1EADc 1 -> B\u1EADc 3, C\u1EA5p 5 N\u0103ng \u0111\u1ED9ng, gi\u1EEF Nh\xE3n Ng\xF4i sao)."
    },
    {
      id: "emvixinh99",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 3,
      prevMonthDiamonds: 261130,
      // +0.41% MoM
      diamonds: 262201,
      battleDiamonds: 249815,
      validLiveDays: 17,
      liveHours: 61 + 8 / 60,
      // 61h 8m exact
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "C\u01A1 h\u1ED9i V\xC0NG: thi\u1EBFu 37.799 KC l\xEAn B\u1EADc 4 (4%) + thi\u1EBFu 1d & 8h52m l\xEAn C\u1EA5p 3 N\u0103ng \u0111\u1ED9ng!"
    },
    {
      id: "nii_yeuuu",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 1531,
      // +6084.45% MoM
      diamonds: 94684,
      battleDiamonds: 44986,
      validLiveDays: 22,
      liveHours: 84 + 24 / 60,
      // 84h 24m exact from Backstage 28/11 15:33 UTC
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "T\u0103ng tr\u01B0\u1EDFng m\u1EA1nh (B\u1EADc 1 -> B\u1EADc 2). Ch\u1EC9 thi\u1EBFu 5h36m \u0111\u1EC3 l\xEAn C\u1EA5p 4 N\u0103ng \u0111\u1ED9ng!"
    },
    {
      id: "ceeeee07",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 2,
      prevMonthDiamonds: 158730,
      // -54.43% MoM
      diamonds: 72333,
      battleDiamonds: 48733,
      validLiveDays: 22,
      liveHours: 136 + 35 / 60,
      // 136h 35m exact
      starMaintainEligible: true,
      starBreakthroughEligible: false,
      starDays: 27,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "C\u01A1 h\u1ED9i V\xC0NG #1 v\u1EC1 ROI: ch\u1EC9 thi\u1EBFu 7,667 KC \u0111\u1EC3 duy tr\xEC B\u1EADc 2 -> m\u1EDF ngay +$20.00!"
    },
    {
      id: "ubb3008",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 2,
      prevMonthDiamonds: 133554,
      // -77.69% MoM
      diamonds: 29796,
      battleDiamonds: 9480,
      // exact Card 3 PK from Backstage 28/11 15:33 UTC
      validLiveDays: 20,
      liveHours: 76 + 46 / 60,
      // 76h 46m exact
      starMaintainEligible: true,
      starBreakthroughEligible: false,
      starDays: 11,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "R\u1EDBt b\u1EADc t\u1EEB B\u1EADc 2 (-77.7% MoM) v\xE0 tr\u01B0\u1EE3t nh\xE3n Ng\xF4i sao (11/20d). \u01AFu ti\xEAn ph\u1EE5c h\u1ED3i T12."
    },
    {
      id: "miu6868__",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 2,
      prevMonthDiamonds: 103824,
      // exact LastMonthTotalDiamonds from Backstage
      diamonds: 13571,
      battleDiamonds: 7937,
      // exact Card 3 PK
      validLiveDays: 8,
      // exact 8d/8d from Backstage 28/11 15:33 UTC
      liveHours: 24.055,
      // exact 24h 3m (24.055h) -> only needs 57m to hit Cấp 1!
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "\u0110\xE3 \u0111\u1EE7 8 ng\xE0y & 24h3m LIVE -> ch\u1EC9 c\u1EA7n th\xEAm \u0111\xFAng 57 ph\xFAt n\u1EEFa l\xE0 l\xEAn C\u1EA5p 1 N\u0103ng \u0111\u1ED9ng!"
    },
    {
      id: "camtuu511",
      manager: "samedia2312",
      eligibleDays: 18,
      prevMonthTier: 1,
      prevMonthDiamonds: 0,
      diamonds: 7730,
      battleDiamonds: 2825,
      // exact Card 3 PK
      validLiveDays: 8,
      liveHours: 23 + 14 / 60,
      // 23h 14m exact
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "Idol m\u1EDBi (18 ng\xE0y \u0111\u1EE7 \u0110K): thi\u1EBFu 1d & 3h46m \u0111\u1EC3 l\xEAn C\u1EA5p 2 N\u0103ng \u0111\u1ED9ng."
    },
    {
      id: "cobecuoito26",
      manager: "samedia2312",
      eligibleDays: 11,
      prevMonthTier: 1,
      prevMonthDiamonds: 0,
      diamonds: 4600,
      battleDiamonds: 2384,
      // exact Card 3 PK
      validLiveDays: 8,
      liveHours: 29.9714,
      // 29h 58m exact
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "Idol m\u1EDBi (11 ng\xE0y \u0111\u1EE7 \u0110K): \u0111\xE3 \u0111\u1EE7 8d/8d, thi\u1EBFu 3h02m \u0111\u1EC3 l\xEAn C\u1EA5p 4 N\u0103ng \u0111\u1ED9ng."
    },
    {
      id: "bupbebangbonh",
      manager: "samedia2312",
      eligibleDays: 10,
      prevMonthTier: 1,
      prevMonthDiamonds: 0,
      diamonds: 3118,
      battleDiamonds: 891,
      // exact Card 3 PK
      validLiveDays: 4,
      liveHours: 14 + 10 / 60,
      // 14h 10m exact
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "Idol m\u1EDBi (10 ng\xE0y \u0111\u1EE7 \u0110K): thi\u1EBFu 1 ng\xE0y h\u1EE3p l\u1EC7 (\u22651h) & 50m \u0111\u1EC3 l\xEAn C\u1EA5p 2 N\u0103ng \u0111\u1ED9ng."
    },
    {
      id: "leofox8765",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 1682,
      diamonds: 626,
      battleDiamonds: 371,
      // exact Card 3 PK
      validLiveDays: 11,
      // exact 11d/8d from Backstage
      liveHours: 16 + 38 / 60,
      // exact 16h 38m from Backstage
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false
    },
    {
      id: "luckhongnhau",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 1851,
      diamonds: 329,
      battleDiamonds: 257,
      // exact Card 3 PK
      validLiveDays: 2,
      // exact 2d from Backstage
      liveHours: 4 + 32 / 60,
      // exact 4h 32m from Backstage
      starMaintainEligible: false,
      starBreakthroughEligible: true,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 12,
      longSessionRatePct: 33.3,
      syncFromDaily: false,
      notes: "\u0110\u1EE7 \u0110K 3 qu\u1EF9 Ng\xF4i sao \u0111\u1ED9t ph\xE1 (Hi\u1EC7n di\u1EC7n 12/20 ng\xE0y)."
    },
    {
      id: "hoangquynhnhi97",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 3200,
      diamonds: 64,
      battleDiamonds: 0,
      validLiveDays: 0,
      // exact 0d from Backstage
      liveHours: 2 + 52 / 60,
      // exact 2h 52m from Backstage
      starMaintainEligible: false,
      starBreakthroughEligible: true,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      longSessionRatePct: 22.22,
      syncFromDaily: false,
      notes: "\u0110\u1EE7 \u0110K 3 qu\u1EF9 Ng\xF4i sao \u0111\u1ED9t ph\xE1 (Phi\xEAn >=25p: 22.22%/50%)."
    },
    {
      id: "thuy23071973",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 382,
      diamonds: 41,
      battleDiamonds: 0,
      validLiveDays: 3,
      // exact 3d from Backstage
      liveHours: 10 + 17 / 60,
      // exact 10h 17m from Backstage
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false
    },
    {
      id: "ch.xala",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 2,
      diamonds: 7,
      battleDiamonds: 0,
      validLiveDays: 1,
      // exact 1d from Backstage
      liveHours: 3 + 19 / 60,
      // exact 3h 19m from Backstage
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false
    },
    {
      id: "chanhno17",
      manager: "samedia2312",
      eligibleDays: 30,
      prevMonthTier: 1,
      prevMonthDiamonds: 12,
      diamonds: 1,
      battleDiamonds: 0,
      validLiveDays: 0,
      // exact 0d from Backstage
      liveHours: 27 / 60,
      // exact 27m from Backstage
      starMaintainEligible: false,
      starBreakthroughEligible: true,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: false,
      notes: "\u0110\u1EE7 \u0110K 3 qu\u1EF9 Ng\xF4i sao \u0111\u1ED9t ph\xE1."
    },
    // 6 additional Star-breakthrough eligible creators at 0 Diamonds (with exact live Backstage hours/days)
    ...[
      { id: "pi_luxurry47", eligibleDays: 27, validLiveDays: 1, liveHours: 5 + 30 / 60 },
      { id: "linhlinh.138", eligibleDays: 30, validLiveDays: 0, liveHours: 56 / 60 },
      { id: "nhatloipro3", eligibleDays: 30, validLiveDays: 0, liveHours: 53 / 60 },
      { id: "llinhhoang1310", eligibleDays: 30, validLiveDays: 0, liveHours: 18 / 60 },
      { id: "_mayyy2610", eligibleDays: 30, validLiveDays: 0, liveHours: 0 },
      { id: "tii14th4", eligibleDays: 30, validLiveDays: 0, liveHours: 0 }
    ].map(
      (c) => ({
        id: c.id,
        manager: "samedia2312",
        eligibleDays: c.eligibleDays,
        prevMonthTier: 1,
        prevMonthDiamonds: 0,
        diamonds: 0,
        battleDiamonds: 0,
        validLiveDays: c.validLiveDays,
        liveHours: c.liveHours,
        starMaintainEligible: false,
        starBreakthroughEligible: true,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
        notes: "\u0110\u1EE7 \u0110K 3 qu\u1EF9 Ng\xF4i sao \u0111\u1ED9t ph\xE1."
      })
    ),
    // 5 additional 0-diamond creators with LIVE activity or mid-month proration on Backstage
    ...[
      { id: "nguyn.trang6656", eligibleDays: 30, validLiveDays: 1, liveHours: 10 + 43 / 60 },
      { id: "ngoctrinh.tran55", eligibleDays: 6, validLiveDays: 0, liveHours: 37 / 60 },
      { id: "tramanh.beui", eligibleDays: 30, validLiveDays: 0, liveHours: 25 / 60 },
      { id: "hura92", eligibleDays: 30, validLiveDays: 0, liveHours: 7 / 60 },
      { id: "jennybolero", eligibleDays: 6, validLiveDays: 0, liveHours: 0 }
    ].map(
      (c) => ({
        id: c.id,
        manager: "samedia2312",
        eligibleDays: c.eligibleDays,
        prevMonthTier: 1,
        prevMonthDiamonds: 0,
        diamonds: 0,
        battleDiamonds: 0,
        validLiveDays: c.validLiveDays,
        liveHours: c.liveHours,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false
      })
    )
  ];
  const dayPatterns = {
    nyny17087: { activeDayIndices: range(1, 27), starDayIndices: range(1, 27) },
    emvixinh99: {
      activeDayIndices: [2, 4, 6, 8, 10, 12, 14, 15, 17, 19, 20, 21, 23, 24, 25, 26, 28]
    },
    nii_yeuuu: {
      activeDayIndices: [
        1,
        2,
        3,
        5,
        6,
        8,
        9,
        10,
        12,
        13,
        14,
        16,
        17,
        18,
        20,
        21,
        22,
        24,
        25,
        26,
        27,
        28
      ]
    },
    ceeeee07: {
      activeDayIndices: [
        1,
        2,
        3,
        4,
        6,
        7,
        8,
        10,
        11,
        12,
        14,
        15,
        16,
        18,
        19,
        20,
        22,
        23,
        24,
        25,
        26,
        28
      ],
      starDayIndices: range(1, 27)
    },
    ubb3008: {
      activeDayIndices: [
        1,
        2,
        4,
        5,
        6,
        8,
        9,
        11,
        12,
        13,
        15,
        16,
        18,
        19,
        20,
        22,
        23,
        25,
        26,
        28
      ],
      starDayIndices: [1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15]
    },
    miu6868__: { activeDayIndices: [3, 6, 9, 12, 16, 20, 24, 27] },
    camtuu511: { activeDayIndices: [13, 15, 17, 19, 21, 23, 25, 27] },
    cobecuoito26: { activeDayIndices: [19, 20, 21, 22, 24, 25, 26, 28] },
    bupbebangbonh: { activeDayIndices: [21, 23, 25, 28] },
    leofox8765: { activeDayIndices: [2, 5, 8, 10, 13, 16, 18, 21, 23, 25, 27] },
    luckhongnhau: {
      activeDayIndices: [10, 22],
      consistentIndices: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 23, 25]
    },
    hoangquynhnhi97: { activeDayIndices: [8, 16, 24] },
    thuy23071973: { activeDayIndices: [9, 18, 25] },
    "ch.xala": { activeDayIndices: [14] },
    chanhno17: { activeDayIndices: [17] }
  };
  const dailyLogs = [];
  for (const c of creators) {
    const pat = dayPatterns[c.id];
    if (pat) {
      dailyLogs.push(...distributeDailyLogs("2026-11", 28, c, pat));
    }
  }
  return {
    month: "2026-11",
    label: "Th\xE1ng 11/2026",
    agencyName: "samedia2312",
    region: "VN",
    daysInMonth: 30,
    currentDay: 28,
    lastUpdated: "28/11/2026 15:33:12 (UTC+0)",
    diamondBenchmark: 933410,
    validLiveRatePct: 10.54,
    totalEligibleCount: 56,
    activeCreatorsCountOverride: 24,
    creators,
    dailyLogs,
    dataSourceNote: "S\u1ED1 li\u1EC7u t\u1ED5ng th\xE1ng kh\u1EDBp 100% TikTok LIVE Backstage t\u1EA1i 28/11/2026 15:33:12 UTC+0 ($509.96 | 708,191 KC | 553,536 KC PK)."
  };
}
function buildOct2026Dataset() {
  const creators = [
    {
      id: "emvixinh99",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 2,
      prevMonthDiamonds: 185e3,
      diamonds: 261130,
      battleDiamonds: 21e4,
      validLiveDays: 20,
      liveHours: 74,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    },
    {
      id: "ceeeee07",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 2,
      prevMonthDiamonds: 14e4,
      diamonds: 158730,
      battleDiamonds: 95e3,
      validLiveDays: 24,
      liveHours: 120,
      starMaintainEligible: false,
      starBreakthroughEligible: true,
      starDays: 23,
      activeInteractionDays: 22,
      consistentPresenceDays: 24,
      syncFromDaily: true
    },
    {
      id: "ubb3008",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 65e3,
      diamonds: 133554,
      battleDiamonds: 72e3,
      validLiveDays: 23,
      liveHours: 98,
      starMaintainEligible: false,
      starBreakthroughEligible: true,
      starDays: 21,
      activeInteractionDays: 20,
      consistentPresenceDays: 22,
      syncFromDaily: true
    },
    {
      id: "miu6868__",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 52e3,
      diamonds: 103754,
      battleDiamonds: 58e3,
      validLiveDays: 19,
      liveHours: 76,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    },
    {
      id: "nyny17087",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 9e3,
      diamonds: 17388,
      battleDiamonds: 10500,
      validLiveDays: 21,
      liveHours: 72,
      starMaintainEligible: false,
      starBreakthroughEligible: true,
      starDays: 22,
      activeInteractionDays: 21,
      consistentPresenceDays: 22,
      syncFromDaily: true
    },
    {
      id: "hoangquynhnhi97",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 2800,
      diamonds: 3200,
      battleDiamonds: 500,
      validLiveDays: 10,
      liveHours: 28,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    },
    {
      id: "luckhongnhau",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 1200,
      diamonds: 1851,
      battleDiamonds: 0,
      validLiveDays: 9,
      liveHours: 24,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    },
    {
      id: "leofox8765",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 1100,
      diamonds: 1682,
      battleDiamonds: 0,
      validLiveDays: 8,
      liveHours: 18,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    },
    {
      id: "nii_yeuuu",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 400,
      diamonds: 1531,
      battleDiamonds: 300,
      validLiveDays: 10,
      liveHours: 26,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    },
    {
      id: "thuy23071973",
      manager: "samedia2312",
      eligibleDays: 31,
      prevMonthTier: 1,
      prevMonthDiamonds: 500,
      diamonds: 382,
      battleDiamonds: 0,
      validLiveDays: 5,
      liveHours: 9,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true
    }
  ];
  const dailyLogs = [];
  for (const c of creators) {
    const activeDays = range(1, Math.min(31, Math.max(1, c.validLiveDays)));
    dailyLogs.push(
      ...distributeDailyLogs("2026-10", 31, c, {
        activeDayIndices: activeDays,
        starDayIndices: c.starDays > 0 ? range(1, c.starDays) : [],
        activeIntIndices: c.activeInteractionDays > 0 ? range(1, c.activeInteractionDays) : [],
        consistentIndices: c.consistentPresenceDays > 0 ? range(1, c.consistentPresenceDays) : []
      })
    );
  }
  return {
    month: "2026-10",
    label: "Th\xE1ng 10/2026",
    agencyName: "samedia2312",
    region: "VN",
    daysInMonth: 31,
    currentDay: 31,
    lastUpdated: "31/10/2026 23:59 (UTC+0)",
    diamondBenchmark: 89e4,
    validLiveRatePct: 11.21,
    totalEligibleCount: 52,
    activeCreatorsCountOverride: 20,
    creators,
    dailyLogs,
    isBaselineEstimate: true,
    dataSourceNote: "D\u1EEF li\u1EC7u n\u1EC1n th\xE1ng 10/2026 \u0111\u01B0\u1EE3c t\xE1i l\u1EADp t\u1EEB t\u1EF7 l\u1EC7 MoM th\u1EF1c t\u1EBF tr\xEAn Backstage (683.43K KC, T\u1EF7 l\u1EC7 LIVE 11.21%, 20 Idol hi\u1EC7n ho\u1EA1t). C\xF3 th\u1EC3 ch\u1EC9nh s\u1EEDa ho\u1EB7c import file Backstage T10."
  };
}
function createNextMonthFromPrevious(prev, nextMonth) {
  const [y, m] = nextMonth.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const prevTotal = prev.creators.reduce((s, c) => s + c.diamonds, 0);
  const nextCreators = prev.creators.map((c) => {
    let endingTier = 1;
    if (c.diamonds >= 5e6) endingTier = 10;
    else if (c.diamonds >= 25e5) endingTier = 9;
    else if (c.diamonds >= 16e5) endingTier = 8;
    else if (c.diamonds >= 1e6) endingTier = 7;
    else if (c.diamonds >= 7e5) endingTier = 6;
    else if (c.diamonds >= 5e5) endingTier = 5;
    else if (c.diamonds >= 3e5) endingTier = 4;
    else if (c.diamonds >= 2e5) endingTier = 3;
    else if (c.diamonds >= 8e4) endingTier = 2;
    return {
      ...c,
      eligibleDays: daysInMonth,
      prevMonthTier: endingTier,
      prevMonthDiamonds: c.diamonds,
      diamonds: 0,
      battleDiamonds: 0,
      validLiveDays: 0,
      liveHours: 0,
      starMaintainEligible: c.starDays >= 20,
      starBreakthroughEligible: c.starDays < 20 && c.starBreakthroughEligible,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true,
      notes: endingTier < c.prevMonthTier ? `Th\xE1ng tr\u01B0\u1EDBc h\u1EA1 xu\u1ED1ng B\u1EADc ${endingTier} -> C\u01A1 h\u1ED9i b\u1EADt l\u1EA1i B\u1EADc ${c.prevMonthTier} nh\u1EADn 4%!` : ""
    };
  });
  return {
    month: nextMonth,
    label: `Th\xE1ng ${m}/${y}`,
    agencyName: prev.agencyName,
    region: prev.region,
    daysInMonth,
    currentDay: 1,
    lastUpdated: `01/${String(m).padStart(2, "0")}/${y}`,
    diamondBenchmark: Math.max(prev.diamondBenchmark, Math.round(prevTotal * 1.15)),
    validLiveRatePct: prev.validLiveRatePct,
    totalEligibleCount: prev.totalEligibleCount,
    creators: nextCreators,
    dailyLogs: [],
    dataSourceNote: `K\u1EBF ho\u1EA1ch th\xE1ng ${m}/${y} (t\u1EF1 \u0111\u1ED9ng chuy\u1EC3n b\u1EADc n\u1EC1n t\u1EEB ${prev.label}). S\u1EB5n s\xE0ng nh\u1EADp s\u1ED1 li\u1EC7u t\u1EEBng ng\xE0y t\u1EEB 01/${String(m).padStart(2, "0")}.`
  };
}
function getInitialDatasets() {
  const oct = buildOct2026Dataset();
  const nov = buildNov2026Dataset();
  const dec = createNextMonthFromPrevious(nov, "2026-12");
  return [oct, nov, dec];
}

// src/engine/kpiEngine.ts
var DIAMOND_TO_USD = 0.01;
var TIER_THRESHOLDS = [
  { tier: 1, minDiamonds: 0 },
  { tier: 2, minDiamonds: 8e4 },
  { tier: 3, minDiamonds: 2e5 },
  { tier: 4, minDiamonds: 3e5 },
  { tier: 5, minDiamonds: 5e5 },
  { tier: 6, minDiamonds: 7e5 },
  { tier: 7, minDiamonds: 1e6 },
  { tier: 8, minDiamonds: 16e5 },
  { tier: 9, minDiamonds: 25e5 },
  { tier: 10, minDiamonds: 5e6 }
];
var TIER_UP_RATE = 0.04;
var TIER_MAINTAIN_RATE = 0.025;
var TIER_MIN_VALID_DAYS = 7;
var TIER_MIN_LIVE_HOURS = 15;
var ACTIVITY_TIERS = [
  { level: 1, minDiamonds: 100, days: 8, hours: 25, rate: 5e-3 },
  { level: 2, minDiamonds: 100, days: 15, hours: 45, rate: 0.01 },
  { level: 3, minDiamonds: 100, days: 18, hours: 70, rate: 0.015 },
  { level: 4, minDiamonds: 100, days: 20, hours: 90, rate: 0.02 },
  { level: 5, minDiamonds: 100, days: 22, hours: 110, rate: 0.025 }
];
var REVENUE_TIERS = [
  { level: 1, pct: 0.7, rate: 0.02 },
  { level: 2, pct: 0.8, rate: 0.04 },
  { level: 3, pct: 0.9, rate: 0.07 },
  { level: 4, pct: 1, rate: 0.1 },
  { level: 5, pct: 1.1, rate: 0.12 },
  { level: 6, pct: 1.2, rate: 0.13 },
  { level: 7, pct: 1.4, rate: 0.15 }
];
var STAR_MAINTAIN_RATE = 0.02;
var ACTIVE_INTERACTION_RATE = 0.01;
var CONSISTENT_PRESENCE_RATE = 5e-3;
var STAR_BREAKTHROUGH_RATE = 0.01;
var STAR_REQUIRED_DAYS = 20;
function floorCents(value) {
  return Math.floor(value * 100 + 1e-9) / 100;
}
function getTierForDiamonds(diamonds) {
  let tier = 1;
  for (const t of TIER_THRESHOLDS) {
    if (diamonds >= t.minDiamonds) {
      tier = t.tier;
    }
  }
  return tier;
}
function getMinDiamondsForTier(tier) {
  const found = TIER_THRESHOLDS.find((t) => t.tier === tier);
  return found ? found.minDiamonds : 0;
}
function getProratedTierActivityGate(eligibleDays, daysInMonth = 30) {
  const ratio = Math.min(1, Math.max(0, eligibleDays) / Math.max(1, daysInMonth));
  if (ratio >= 0.999) {
    return { days: TIER_MIN_VALID_DAYS, hours: TIER_MIN_LIVE_HOURS };
  }
  return {
    days: Math.max(1, Math.ceil(TIER_MIN_VALID_DAYS * ratio - 1e-9)),
    hours: Math.round(TIER_MIN_LIVE_HOURS * 60 * ratio) / 60
  };
}
function getProratedActivityThresholds(eligibleDays, daysInMonth = 30) {
  const ratio = Math.min(1, Math.max(0, eligibleDays) / Math.max(1, daysInMonth));
  return ACTIVITY_TIERS.map((t) => {
    if (ratio >= 0.999) {
      return { level: t.level, days: t.days, hours: t.hours, rate: t.rate };
    }
    return {
      level: t.level,
      days: Math.max(1, Math.ceil(t.days * ratio - 1e-9)),
      hours: Math.round(t.hours * 60 * ratio) / 60,
      rate: t.rate
    };
  });
}
function getRemainingDaysUtc(dataset, now = /* @__PURE__ */ new Date()) {
  const utcYear = now.getUTCFullYear();
  const utcMonth = String(now.getUTCMonth() + 1).padStart(2, "0");
  const utcMonthKey = `${utcYear}-${utcMonth}`;
  if (dataset.month < utcMonthKey) return 0;
  if (dataset.month > utcMonthKey) return dataset.daysInMonth;
  const utcDay = now.getUTCDate();
  const utcHour = now.getUTCHours();
  if (utcHour < 16) {
    return Math.max(1, dataset.daysInMonth - utcDay + 1);
  }
  return Math.max(1, dataset.daysInMonth - utcDay);
}
function getRevenueTier(totalDiamonds, benchmark) {
  const pct = benchmark > 0 ? totalDiamonds / benchmark : 0;
  let currentLevel = 0;
  let currentRate = 0;
  for (const rt of REVENUE_TIERS) {
    if (pct >= rt.pct - 1e-9) {
      currentLevel = rt.level;
      currentRate = rt.rate;
    }
  }
  const nextTier = REVENUE_TIERS.find((rt) => rt.level === currentLevel + 1) ?? null;
  const nextThresholdDiamonds = nextTier ? Math.ceil(benchmark * nextTier.pct) : null;
  const diamondsToNext = nextThresholdDiamonds !== null ? Math.max(0, nextThresholdDiamonds - totalDiamonds) : 0;
  return {
    pct,
    currentLevel,
    currentRate,
    nextTier,
    nextThresholdDiamonds,
    diamondsToNext
  };
}
function aggregateCreatorFromDailyLogs(creator, dailyLogs) {
  const logs = dailyLogs.filter((l) => l.creatorId === creator.id);
  if (logs.length === 0 || creator.syncFromDaily === false) {
    return creator;
  }
  const diamonds = logs.reduce((s, l) => s + l.diamonds, 0);
  const battleDiamonds = logs.reduce((s, l) => s + l.battleDiamonds, 0);
  const liveHours = Math.round(logs.reduce((s, l) => s + l.liveHours, 0) * 1e3) / 1e3;
  const validLiveDays = logs.filter((l) => l.isValidDay).length;
  const starDays = logs.filter((l) => l.isStarDay).length;
  const activeInteractionDays = logs.filter((l) => l.isActiveInteractionDay).length;
  const consistentPresenceDays = logs.filter((l) => l.isConsistentPresenceDay).length;
  return {
    ...creator,
    diamonds,
    battleDiamonds,
    liveHours,
    validLiveDays,
    starDays,
    activeInteractionDays,
    consistentPresenceDays
  };
}
function evaluateCreator(creator, agencyRevenueRate, daysInMonth = 30) {
  const grossUsd = creator.diamonds * DIAMOND_TO_USD;
  const currentTier = getTierForDiamonds(creator.diamonds);
  const tierGate = getProratedTierActivityGate(creator.eligibleDays, daysInMonth);
  const meetsActivityGate = creator.validLiveDays >= tierGate.days && creator.liveHours >= tierGate.hours - 1e-6;
  let tierStatus = "tier1_base";
  let tierRate = 0;
  if (!meetsActivityGate) {
    tierStatus = creator.prevMonthTier >= 2 ? "ineligible_activity" : "tier1_base";
    tierRate = 0;
  } else if (currentTier > creator.prevMonthTier) {
    tierStatus = "upgraded";
    tierRate = TIER_UP_RATE;
  } else if (currentTier === creator.prevMonthTier && currentTier >= 2) {
    if (currentTier === 10 && creator.prevMonthDiamonds > 0) {
      const maintained80 = creator.diamonds >= creator.prevMonthDiamonds * 0.8;
      tierStatus = maintained80 ? "maintained" : "dropped";
      tierRate = maintained80 ? TIER_MAINTAIN_RATE : 0;
    } else {
      tierStatus = "maintained";
      tierRate = TIER_MAINTAIN_RATE;
    }
  } else if (currentTier < creator.prevMonthTier) {
    tierStatus = "dropped";
    tierRate = 0;
  } else {
    tierStatus = "tier1_base";
    tierRate = 0;
  }
  const tierBonusExact = grossUsd * tierRate;
  const nextTier = currentTier < 10 ? currentTier + 1 : null;
  const nextTierTargetDiamonds = nextTier ? getMinDiamondsForTier(nextTier) : null;
  const diamondsToNextTier = nextTierTargetDiamonds !== null ? Math.max(0, nextTierTargetDiamonds - creator.diamonds) : 0;
  const maintainTarget = creator.prevMonthTier >= 2 ? getMinDiamondsForTier(creator.prevMonthTier) : 0;
  const diamondsToMaintainTier = creator.prevMonthTier >= 2 ? Math.max(0, maintainTarget - creator.diamonds) : 0;
  const proratedActivityThresholds = getProratedActivityThresholds(creator.eligibleDays, daysInMonth);
  let activityLevel = 0;
  let activityRate = 0;
  if (creator.diamonds >= 100) {
    for (const th of proratedActivityThresholds) {
      if (creator.validLiveDays >= th.days && creator.liveHours >= th.hours - 1e-6) {
        activityLevel = th.level;
        activityRate = th.rate;
      }
    }
  }
  const activityBonusExact = grossUsd * activityRate;
  const nextAct = proratedActivityThresholds.find((th) => th.level === activityLevel + 1) ?? null;
  const daysToNextActivity = nextAct ? Math.max(0, nextAct.days - creator.validLiveDays) : 0;
  const hoursToNextActivity = nextAct ? Math.max(0, Math.round((nextAct.hours - creator.liveHours) * 3600) / 3600) : 0;
  const revenueRate = creator.excludedFromRevenueCard ? 0 : agencyRevenueRate;
  const revenueBonusExact = grossUsd * revenueRate;
  const starMaintainRate = creator.starMaintainEligible && creator.starDays >= STAR_REQUIRED_DAYS ? STAR_MAINTAIN_RATE : 0;
  const starMaintainBonusExact = grossUsd * starMaintainRate;
  const activeInteractionRate = creator.starBreakthroughEligible && creator.activeInteractionDays >= STAR_REQUIRED_DAYS ? ACTIVE_INTERACTION_RATE : 0;
  const activeInteractionBonusExact = grossUsd * activeInteractionRate;
  const consistentPresenceRate = creator.starBreakthroughEligible && creator.consistentPresenceDays >= STAR_REQUIRED_DAYS ? CONSISTENT_PRESENCE_RATE : 0;
  const consistentPresenceBonusExact = grossUsd * consistentPresenceRate;
  const starBreakthroughRate = creator.starBreakthroughEligible && creator.starDays >= STAR_REQUIRED_DAYS ? STAR_BREAKTHROUGH_RATE : 0;
  const starBreakthroughBonusExact = grossUsd * starBreakthroughRate;
  const totalEffectiveRate = tierRate + activityRate + revenueRate + starMaintainRate + activeInteractionRate + consistentPresenceRate + starBreakthroughRate;
  const totalBonusExact = tierBonusExact + activityBonusExact + revenueBonusExact + starMaintainBonusExact + activeInteractionBonusExact + consistentPresenceBonusExact + starBreakthroughBonusExact;
  const momDiamondsPct = creator.prevMonthDiamonds > 0 ? (creator.diamonds - creator.prevMonthDiamonds) / creator.prevMonthDiamonds * 100 : null;
  return {
    creator,
    currentTier,
    tierStatus,
    tierRate,
    tierBonusExact,
    tierBonus: floorCents(tierBonusExact),
    nextTierTargetDiamonds,
    diamondsToNextTier,
    diamondsToMaintainTier,
    requiredTierDays: tierGate.days,
    requiredTierHours: tierGate.hours,
    meetsActivityGate,
    activityLevel,
    activityRate,
    activityBonusExact,
    activityBonus: floorCents(activityBonusExact),
    proratedActivityThresholds,
    nextActivityLevel: nextAct ? nextAct.level : null,
    daysToNextActivity,
    hoursToNextActivity,
    revenueRate,
    revenueBonusExact,
    revenueBonus: floorCents(revenueBonusExact),
    starMaintainRate,
    starMaintainBonusExact,
    starMaintainBonus: floorCents(starMaintainBonusExact),
    activeInteractionRate,
    activeInteractionBonusExact,
    activeInteractionBonus: floorCents(activeInteractionBonusExact),
    consistentPresenceRate,
    consistentPresenceBonusExact,
    consistentPresenceBonus: floorCents(consistentPresenceBonusExact),
    starBreakthroughRate,
    starBreakthroughBonusExact,
    starBreakthroughBonus: floorCents(starBreakthroughBonusExact),
    totalEffectiveRate,
    totalBonusExact,
    totalBonus: floorCents(totalBonusExact),
    momDiamondsPct
  };
}
function evaluateMonth(dataset) {
  const syncedCreators = dataset.creators.map(
    (c) => aggregateCreatorFromDailyLogs(c, dataset.dailyLogs)
  );
  const revenueEligibleDiamonds = syncedCreators.filter((c) => !c.excludedFromRevenueCard).reduce((sum, c) => sum + c.diamonds, 0);
  const totalDiamonds = syncedCreators.reduce((sum, c) => sum + c.diamonds, 0);
  const totalBattleDiamonds = syncedCreators.reduce((sum, c) => sum + c.battleDiamonds, 0);
  const rev = getRevenueTier(revenueEligibleDiamonds, dataset.diamondBenchmark);
  const creatorEvaluations = syncedCreators.map((c) => evaluateCreator(c, rev.currentRate, dataset.daysInMonth)).sort((a, b) => b.totalBonusExact - a.totalBonusExact || b.creator.diamonds - a.creator.diamonds);
  const card1Exact = creatorEvaluations.reduce((s, e) => s + e.tierBonusExact, 0);
  const card2Exact = creatorEvaluations.reduce((s, e) => s + e.activityBonusExact, 0);
  const card3Exact = creatorEvaluations.reduce((s, e) => s + e.revenueBonusExact, 0);
  const card4Exact = creatorEvaluations.reduce((s, e) => s + e.starMaintainBonusExact, 0);
  const card5Exact = creatorEvaluations.reduce((s, e) => s + e.activeInteractionBonusExact, 0);
  const card6Exact = creatorEvaluations.reduce((s, e) => s + e.consistentPresenceBonusExact, 0);
  const card7Exact = creatorEvaluations.reduce((s, e) => s + e.starBreakthroughBonusExact, 0);
  const totalBonusExact = card1Exact + card2Exact + card3Exact + card4Exact + card5Exact + card6Exact + card7Exact;
  const totalEligibleCreators = Math.max(dataset.totalEligibleCount, syncedCreators.length);
  const diamondGeneratingCount = syncedCreators.filter((c) => c.diamonds > 0).length;
  const zeroDiamondCount = Math.max(0, totalEligibleCreators - diamondGeneratingCount);
  const computedActiveCount = syncedCreators.filter(
    (c) => c.diamonds > 0 || c.validLiveDays > 0 || c.liveHours > 0
  ).length;
  const activeCreatorsCount = dataset.activeCreatorsCountOverride !== void 0 && dataset.activeCreatorsCountOverride > 0 ? dataset.activeCreatorsCountOverride : computedActiveCount;
  const sortedByDiamonds = [...creatorEvaluations].sort(
    (a, b) => b.creator.diamonds - a.creator.diamonds
  );
  const top4Diamonds = sortedByDiamonds.slice(0, 4).reduce((s, e) => s + e.creator.diamonds, 0);
  const top4Bonus = creatorEvaluations.slice(0, 4).reduce((s, e) => s + e.totalBonusExact, 0);
  const paceFactor = dataset.currentDay > 0 ? dataset.daysInMonth / Math.min(dataset.currentDay, dataset.daysInMonth) : 1;
  const projectedMonthEndDiamonds = Math.round(totalDiamonds * paceFactor);
  let projectedMonthEndBonus = floorCents(totalBonusExact);
  if (dataset.currentDay < dataset.daysInMonth && dataset.currentDay > 0) {
    const projectedCreators = syncedCreators.map((c) => ({
      ...c,
      syncFromDaily: false,
      diamonds: Math.round(c.diamonds * paceFactor),
      validLiveDays: Math.min(dataset.daysInMonth, Math.round(c.validLiveDays * paceFactor)),
      liveHours: Math.round(c.liveHours * paceFactor * 10) / 10,
      starDays: Math.min(dataset.daysInMonth, Math.round(c.starDays * paceFactor))
    }));
    const projRev = getRevenueTier(
      projectedCreators.filter((c) => !c.excludedFromRevenueCard).reduce((s, c) => s + c.diamonds, 0),
      dataset.diamondBenchmark
    );
    const projBonusExact = projectedCreators.map((c) => evaluateCreator(c, projRev.currentRate, dataset.daysInMonth)).reduce((s, e) => s + e.totalBonusExact, 0);
    projectedMonthEndBonus = floorCents(projBonusExact);
  }
  const upgraded = creatorEvaluations.filter((e) => e.tierStatus === "upgraded").length;
  const maintained = creatorEvaluations.filter((e) => e.tierStatus === "maintained").length;
  const droppedOrBase = Math.max(0, totalEligibleCreators - upgraded - maintained);
  return {
    month: dataset.month,
    totalDiamonds,
    totalBattleDiamonds,
    diamondBenchmark: dataset.diamondBenchmark,
    benchmarkProgressPct: rev.pct * 100,
    revenueLevel: rev.currentLevel,
    revenueRate: rev.currentRate,
    nextRevenueLevel: rev.nextTier ? rev.nextTier.level : null,
    nextRevenueThresholdDiamonds: rev.nextThresholdDiamonds,
    diamondsToNextRevenueLevel: rev.diamondsToNext,
    nextRevenueRate: rev.nextTier ? rev.nextTier.rate : null,
    card1TierBonus: floorCents(card1Exact),
    card2ActivityBonus: floorCents(card2Exact),
    card3RevenueBonus: floorCents(card3Exact),
    card4StarMaintainBonus: floorCents(card4Exact),
    card5ActiveInteractionBonus: floorCents(card5Exact),
    card6ConsistentPresenceBonus: floorCents(card6Exact),
    card7StarBreakthroughBonus: floorCents(card7Exact),
    card1Exact,
    card2Exact,
    card3Exact,
    card4Exact,
    totalBonusExact,
    totalBonus: floorCents(totalBonusExact),
    projectedMonthEndDiamonds,
    projectedMonthEndBonus,
    effectiveAgencyRatePct: totalDiamonds > 0 ? totalBonusExact / (totalDiamonds * DIAMOND_TO_USD) * 100 : 0,
    totalEligibleCreators,
    activeCreatorsCount,
    diamondGeneratingCount,
    zeroDiamondCount,
    validLiveRatePct: dataset.validLiveRatePct,
    top4DiamondSharePct: totalDiamonds > 0 ? top4Diamonds / totalDiamonds * 100 : 0,
    top4BonusSharePct: totalBonusExact > 0 ? top4Bonus / totalBonusExact * 100 : 0,
    tierCounts: {
      upgraded,
      maintained,
      droppedOrBase
    },
    creatorEvaluations
  };
}
function formatDiamonds(val) {
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e4) return `${(val / 1e3).toFixed(2)}K`;
  return val.toLocaleString("vi-VN");
}
function formatUsd(val) {
  return `$${val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function formatHours(hours) {
  const totalMins = Math.max(0, Math.floor(hours * 60 + 1e-6));
  const wholeH = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${wholeH}h${mins}m`;
}
function formatHoursCeil(hours) {
  const totalMins = Math.max(0, Math.ceil(hours * 60 - 1e-6));
  const wholeH = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${wholeH}h${mins}m`;
}

// src/engine/realtimeOverlay.ts
function getDefaultIdolWebRealtimeConfig() {
  return {
    enabled: false,
    baseUrl: "http://127.0.0.1:8080",
    username: "",
    pin: "",
    companyId: "",
    pollIntervalSeconds: 120,
    alertShortLiveDrop: true,
    shortLiveMinMinutes: 20,
    shortLiveGraceSeconds: 180,
    alertNearTierInLive: true,
    nearTierGapDiamonds: 5e3,
    primeTimeCheckEnabled: true,
    primeTimeCheckTime: "21:30",
    quietHoursStart: "00:30",
    quietHoursEnd: "07:00"
  };
}
function getInitialIdolWebRealtimeState() {
  return {
    lastStatus: "never",
    lastMessage: "Ch\u01B0a k\u1EBFt n\u1ED1i TikTok Idol Web (Port 8080). Nh\u1EADp t\xE0i kho\u1EA3n \u0111\u1EC3 b\u1EADt nh\u1EAFc nh\u1EDF Realtime.",
    lastFetchAtVn: null,
    lastFetchTs: 0,
    matchedCreatorsCount: 0,
    liveNowCount: 0,
    doneTodayCount: 0,
    shortLiveRiskCount: 0,
    alertDate: null,
    alertedShortLiveIds: [],
    alertedNearTierKeys: [],
    lastPrimeTimeCheckDate: null,
    dailyLedger: {},
    alertHistory: []
  };
}
function normalizeIdolHandle(raw) {
  return String(raw || "").trim().replace(/^@+/, "").toLowerCase();
}
function parseIdolWebPayload(rawPayload) {
  let list = [];
  if (Array.isArray(rawPayload)) {
    list = rawPayload;
  } else if (rawPayload && typeof rawPayload === "object") {
    const obj = rawPayload;
    if (Array.isArray(obj.idols)) list = obj.idols;
    else if (Array.isArray(obj.data)) list = obj.data;
    else if (Array.isArray(obj.items)) list = obj.items;
  }
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const r = item;
    const rawUid = String(r.tiktok_unique_id || r.unique_id || r.username || "").trim();
    const displayId = rawUid.replace(/^@+/, "");
    const creatorId = displayId.toLowerCase();
    if (!creatorId || seen.has(creatorId)) continue;
    seen.add(creatorId);
    const statusStr = String(r.status || "").toUpperCase();
    const isLive = Boolean(r.is_live) || statusStr === "LIVE";
    const liveDurationMinutes = Math.max(0, Math.round(Number(r.live_duration_minutes || 0) || 0));
    const todayLiveMinutes = Math.max(
      liveDurationMinutes,
      Math.round(Number(r.today_live_minutes || 0) || 0)
    );
    const reqMins = Math.max(30, Math.round(Number(r.required_live_minutes || 60) || 60));
    const viewers = Math.max(0, Math.round(Number(r.viewers || 0) || 0));
    const diamondsToday = Math.max(0, Math.round(Number(r.diamonds_today || 0) || 0));
    const diamondsMonth = Math.max(0, Math.round(Number(r.diamonds_month || 0) || 0));
    const monthLiveMinutes = Math.max(0, Math.round(Number(r.month_live_minutes || 0) || 0));
    const monthLiveDays = Math.max(0, Math.round(Number(r.month_live_days || 0) || 0));
    const rawEndTs = Number(r.last_live_end_ts);
    const lastLiveEndTs = Number.isFinite(rawEndTs) && rawEndTs > 0 ? Math.floor(rawEndTs) : null;
    const rawBaseDate = String(r.backstage_baseline_date || "").trim();
    const backstageBaselineDate = /^\d{4}-\d{2}-\d{2}$/.test(rawBaseDate) ? rawBaseDate : void 0;
    const offlineText = String(r.offline_text || "").trim();
    let offlineDays;
    const offMatch = /off\s+(\d+)\s*ng[aà]y/i.exec(offlineText);
    if (offMatch) {
      offlineDays = parseInt(offMatch[1], 10);
    } else if (/h[oô]m qua/i.test(offlineText)) {
      offlineDays = 1;
    }
    let zaloGroupId = String(
      r.own_zalo_group_id || r.zalo_group_id || r.effective_zalo_group_id || ""
    ).trim();
    let zaloGroupName = String(
      r.own_zalo_group_name || r.zalo_group_name || r.effective_zalo_group_name || ""
    ).trim();
    if (!zaloGroupId && Array.isArray(r.linked_zalo_groups) && r.linked_zalo_groups.length > 0) {
      const firstGrp = r.linked_zalo_groups[0];
      if (firstGrp && typeof firstGrp === "object") {
        zaloGroupId = String(firstGrp.group_id || firstGrp.id || "").trim();
        zaloGroupName = String(firstGrp.group_name || firstGrp.name || "").trim();
      }
    }
    const rawContractDays = r.contract_days_left;
    const parsedContractDays = rawContractDays !== null && rawContractDays !== void 0 && rawContractDays !== "" && Number.isFinite(Number(rawContractDays)) ? Math.round(Number(rawContractDays)) : null;
    const contractStart = String(r.contract_start || "").trim() || void 0;
    const contractEnd = String(r.contract_end || "").trim() || void 0;
    const agent = String(r.agent || r.agent_email || "").trim() || void 0;
    out.push({
      creatorId,
      displayId,
      nickname: String(r.nickname || displayId).trim(),
      isLive,
      liveDurationMinutes,
      viewers,
      todayLiveMinutes,
      requiredLiveMinutes: reqMins,
      diamondsToday,
      diamondsMonth,
      monthLiveMinutes,
      monthLiveDays,
      backstageBaselineDate,
      lastLiveEndTs,
      offlineText,
      offlineDays,
      groupName: String(r.group_name || "").trim() || void 0,
      agent,
      contractStart,
      contractEnd,
      contractDaysLeft: parsedContractDays,
      zaloGroupId: zaloGroupId || void 0,
      zaloGroupName: zaloGroupName || void 0
    });
  }
  return out;
}
function indexRealtimeRecords(snapshot, maxAgeMs = 15 * 6e4, nowMs = Date.now()) {
  const byId = /* @__PURE__ */ new Map();
  if (!snapshot || !Array.isArray(snapshot.records) || snapshot.records.length === 0) {
    return { fresh: false, byId };
  }
  const fresh = nowMs - snapshot.fetchedAtTs <= maxAgeMs;
  if (!fresh) return { fresh: false, byId };
  for (const rec of snapshot.records) {
    byId.set(normalizeIdolHandle(rec.creatorId), rec);
  }
  return { fresh: true, byId };
}
function parseBackstageCutoffUtc(dataset) {
  const raw = String(dataset.lastUpdated || "").trim();
  const dmyMatch = /(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw);
  if (dmyMatch && /utc\+00|utc\+0\b|\(utc\)/i.test(raw)) {
    const [, dd, mm, yyyy, hh, min, ss = "00"] = dmyMatch;
    const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}Z`;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) {
      return {
        cutoffUtcMs: ms,
        cutoffUtcDate: `${yyyy}-${mm}-${dd}`,
        label: `${dd}/${mm} ${hh}:${min} UTC`
      };
    }
  }
  const ymdMatch = /(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw);
  if (ymdMatch && /utc\+00|utc\+0\b|\(utc\)/i.test(raw)) {
    const [, yyyy, mm, dd, hh, min, ss = "00"] = ymdMatch;
    const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}Z`;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) {
      return {
        cutoffUtcMs: ms,
        cutoffUtcDate: `${yyyy}-${mm}-${dd}`,
        label: `${dd}/${mm} ${hh}:${min} UTC`
      };
    }
  }
  if (dataset.syncSnapshots && typeof dataset.syncSnapshots === "object") {
    const dates = Object.keys(dataset.syncSnapshots).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    if (dates.length > 0) {
      const latest = dates[dates.length - 1];
      const [, m, d] = latest.split("-");
      return {
        cutoffUtcMs: Date.parse(`${latest}T23:59:59Z`),
        cutoffUtcDate: latest,
        label: `h\u1EBFt ${d}/${m} UTC`
      };
    }
  }
  if (/^\d{4}-\d{2}$/.test(dataset.month) && dataset.currentDay >= 1) {
    const dd = String(Math.min(31, dataset.currentDay)).padStart(2, "0");
    const cutoffDate = `${dataset.month}-${dd}`;
    const mm = dataset.month.split("-")[1];
    return {
      cutoffUtcMs: Date.parse(`${cutoffDate}T23:59:59Z`),
      cutoffUtcDate: cutoffDate,
      label: `h\u1EBFt ${dd}/${mm} UTC`
    };
  }
  return { cutoffUtcMs: null, cutoffUtcDate: null, label: "ch\u01B0a r\xF5 m\u1ED1c" };
}
function getUtcDateStr(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function diffIsoDays(fromYmd, toYmd) {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  return Math.round((b - a) / 864e5);
}
function updateDailyRealtimeLedger(prevLedger, snapshot, vnNow) {
  const next = {};
  const todayKey = vnNow.dateStr;
  if (prevLedger && typeof prevLedger === "object") {
    const keptDates = Object.keys(prevLedger).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-4);
    for (const d of keptDates) {
      next[d] = { ...prevLedger[d] };
    }
  }
  if (!next[todayKey]) next[todayKey] = {};
  const isBeforeTikTokUtcRollover = vnNow.minutesSinceMidnight < 7 * 60;
  for (const rec of snapshot.records) {
    const cid = normalizeIdolHandle(rec.creatorId);
    const prev = next[todayKey][cid];
    const maxTodayMinutes = Math.max(prev?.maxTodayMinutes ?? 0, rec.todayLiveMinutes);
    const maxTodayDiamonds = Math.max(prev?.maxTodayDiamonds ?? 0, rec.diamondsToday);
    const preUtcCutoffMinutes = isBeforeTikTokUtcRollover ? Math.max(prev?.preUtcCutoffMinutes ?? 0, rec.todayLiveMinutes) : prev?.preUtcCutoffMinutes ?? 0;
    const preUtcCutoffDiamonds = isBeforeTikTokUtcRollover ? Math.max(prev?.preUtcCutoffDiamonds ?? 0, rec.diamondsToday) : prev?.preUtcCutoffDiamonds ?? 0;
    const netPostUtcMins = Math.max(0, maxTodayMinutes - preUtcCutoffMinutes);
    next[todayKey][cid] = {
      maxTodayMinutes,
      maxTodayDiamonds,
      preUtcCutoffMinutes,
      preUtcCutoffDiamonds,
      completedValidDay: netPostUtcMins >= 60,
      updatedAtIso: snapshot.fetchedAtIso
    };
  }
  const finalDates = Object.keys(next).sort().slice(-4);
  const pruned = {};
  for (const d of finalDates) pruned[d] = next[d];
  return pruned;
}
function reconcileDatasetWithRealtime(dataset, realtimeById, options) {
  const nowDate = options?.nowDate ?? /* @__PURE__ */ new Date();
  const vnNow = getVnTimeParts(nowDate);
  const nowUtcDate = getUtcDateStr(nowDate);
  const cutoff = parseBackstageCutoffUtc(dataset);
  const rawLag = cutoff.cutoffUtcDate ? diffIsoDays(cutoff.cutoffUtcDate, nowUtcDate) : 1;
  const lagDays = Math.max(0, Math.min(5, rawLag));
  const ledger = options?.dailyLedger || {};
  const netTodayById = /* @__PURE__ */ new Map();
  if (realtimeById.size === 0) {
    return {
      dataset,
      meta: {
        backstageCutoffUtcDate: cutoff.cutoffUtcDate,
        backstageCutoffLabel: cutoff.label,
        nowUtcDate,
        lagDays,
        reconciledDaysAdded: [],
        usedMonthCrossCheck: false,
        summaryLine: `Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u Realtime 8080 (\u0111ang d\xF9ng m\u1ED1c Backstage ${cutoff.label})`
      },
      netTodayById
    };
  }
  const isAfterTikTokUtcRollover = vnNow.minutesSinceMidnight >= 7 * 60;
  const todayLedgerMap = ledger[vnNow.dateStr] || {};
  const completedPastLedgerDates = [];
  let activeUtcPrevVnDate = null;
  if (lagDays >= 1 && cutoff.cutoffUtcDate) {
    for (const d of Object.keys(ledger).sort()) {
      if (d <= cutoff.cutoffUtcDate || d >= vnNow.dateStr || !d.startsWith(dataset.month)) {
        continue;
      }
      if (!isAfterTikTokUtcRollover && d === nowUtcDate) {
        activeUtcPrevVnDate = d;
      } else {
        completedPastLedgerDates.push(d);
      }
    }
  }
  const reconciledDaysAdded = [...completedPastLedgerDates];
  if (activeUtcPrevVnDate && !reconciledDaysAdded.includes(activeUtcPrevVnDate)) {
    reconciledDaysAdded.push(activeUtcPrevVnDate);
  }
  if (lagDays >= 1 && !reconciledDaysAdded.includes(vnNow.dateStr)) {
    reconciledDaysAdded.push(vnNow.dateStr);
  }
  let usedMonthCrossCheck = false;
  let prevDayBackstageSnap = null;
  if (lagDays === 0 && dataset.syncSnapshots && typeof dataset.syncSnapshots === "object") {
    const earlierSnapDates = Object.keys(dataset.syncSnapshots).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < nowUtcDate && k.startsWith(dataset.month)).sort();
    if (earlierSnapDates.length > 0) {
      prevDayBackstageSnap = dataset.syncSnapshots[earlierSnapDates[earlierSnapDates.length - 1]] || null;
    }
  }
  const adjustedCreators = dataset.creators.map((c) => {
    const cid = normalizeIdolHandle(c.id);
    const rec = realtimeById.get(cid);
    if (!rec) return c;
    const todayEntry = todayLedgerMap[cid];
    const preOverlapMins = lagDays <= 1 && isAfterTikTokUtcRollover ? Math.max(0, todayEntry?.preUtcCutoffMinutes ?? 0) : 0;
    const preOverlapDias = lagDays <= 1 && isAfterTikTokUtcRollover ? Math.max(0, todayEntry?.preUtcCutoffDiamonds ?? 0) : 0;
    let activeDayBaseMins = 0;
    let activeDayBaseDias = 0;
    if (activeUtcPrevVnDate) {
      const prevHalf = ledger[activeUtcPrevVnDate]?.[cid];
      if (prevHalf) {
        activeDayBaseMins = Math.max(
          0,
          prevHalf.maxTodayMinutes - (prevHalf.preUtcCutoffMinutes ?? 0)
        );
        activeDayBaseDias = Math.max(
          0,
          prevHalf.maxTodayDiamonds - (prevHalf.preUtcCutoffDiamonds ?? 0)
        );
      }
    }
    const netTodayMins = activeDayBaseMins + Math.max(0, rec.todayLiveMinutes - preOverlapMins);
    const netTodayDias = activeDayBaseDias + Math.max(0, rec.diamondsToday - preOverlapDias);
    const doneToday = netTodayMins >= 60;
    netTodayById.set(cid, {
      netMinutes: netTodayMins,
      netDiamonds: netTodayDias,
      preUtcOverlapMinutes: preOverlapMins,
      doneToday
    });
    let extraMins = 0;
    let extraDias = 0;
    let extraValidDays = 0;
    if (lagDays >= 1) {
      extraMins += netTodayMins;
      extraDias += netTodayDias;
      if (doneToday) extraValidDays += 1;
      for (const pastDate of completedPastLedgerDates) {
        const pastEntry = ledger[pastDate]?.[cid];
        if (!pastEntry) continue;
        const pastNetMins = Math.max(
          0,
          pastEntry.maxTodayMinutes - (pastEntry.preUtcCutoffMinutes ?? 0)
        );
        const pastNetDias = Math.max(
          0,
          pastEntry.maxTodayDiamonds - (pastEntry.preUtcCutoffDiamonds ?? 0)
        );
        extraMins += pastNetMins;
        extraDias += pastNetDias;
        if (pastNetMins >= 60 || pastEntry.completedValidDay) extraValidDays += 1;
      }
    } else if (prevDayBackstageSnap) {
      const prevRec = prevDayBackstageSnap[cid] || prevDayBackstageSnap[c.id] || Object.entries(prevDayBackstageSnap).find(([k]) => normalizeIdolHandle(k) === cid)?.[1];
      if (prevRec) {
        const bsAlreadyDias = Math.max(0, c.diamonds - prevRec.diamonds);
        const bsAlreadyMins = Math.max(0, Math.round((c.liveHours - prevRec.liveHours) * 60));
        const bsAlreadyDays = Math.max(0, c.validLiveDays - prevRec.validLiveDays);
        extraDias += Math.max(0, netTodayDias - bsAlreadyDias);
        extraMins += Math.max(0, netTodayMins - bsAlreadyMins);
        if (doneToday && bsAlreadyDays === 0) {
          extraValidDays += 1;
        }
      }
    }
    let nextDiamonds = c.diamonds + extraDias;
    let nextHours = Number((c.liveHours + extraMins / 60).toFixed(4));
    let nextValidDays = Math.min(dataset.daysInMonth, c.validLiveDays + extraValidDays);
    const hasSameMonth8080Baseline = Boolean(
      rec.backstageBaselineDate && rec.backstageBaselineDate.startsWith(dataset.month)
    );
    const maxPlausibleMonthDays = Math.min(dataset.daysInMonth, Math.max(dataset.currentDay, vnNow.dayOfMonth));
    if (hasSameMonth8080Baseline) {
      if (rec.diamondsMonth > nextDiamonds) {
        nextDiamonds = rec.diamondsMonth;
        usedMonthCrossCheck = true;
      }
      if (rec.monthLiveMinutes > 0 && rec.monthLiveMinutes / 60 > nextHours) {
        nextHours = Number((rec.monthLiveMinutes / 60).toFixed(4));
        usedMonthCrossCheck = true;
      }
      if (rec.monthLiveDays > nextValidDays && rec.monthLiveDays <= maxPlausibleMonthDays) {
        nextValidDays = rec.monthLiveDays;
        usedMonthCrossCheck = true;
      }
    }
    const addedDaysActual = Math.max(0, nextValidDays - c.validLiveDays);
    const nextStarDays = addedDaysActual > 0 && (c.starMaintainEligible || c.starBreakthroughEligible) ? Math.min(dataset.daysInMonth, c.starDays + addedDaysActual) : c.starDays;
    return {
      ...c,
      diamonds: nextDiamonds,
      liveHours: nextHours,
      validLiveDays: nextValidDays,
      starDays: nextStarDays
    };
  });
  const liveClock = options?.fetchedAtVn || `${vnNow.timeStr} ${vnNow.displayDate}`;
  let summaryLine;
  if (lagDays === 0) {
    summaryLine = prevDayBackstageSnap ? `\u0110\u1ED1i chi\u1EBFu b\xF9 tr\u1EC5 th\u1EDDi gian th\u1EF1c: Backstage ${cutoff.label} + b\xF9 ph\u1EA7n ch\xEAnh ch\u01B0a c\u1EADp nh\u1EADt t\u1EEB 8080 l\xFAc ${liveClock}` : `\u0110\u1ED1i chi\u1EBFu chu\u1EA9n: Backstage ${cutoff.label} + ki\u1EC3m ch\xE9o Realtime 8080 l\xFAc ${liveClock}`;
  } else if (lagDays === 1) {
    summaryLine = `\u0110\u1ED1i chi\u1EBFu b\xF9 tr\u1EC5 1 ng\xE0y: Backstage ch\u1ED1t ${cutoff.label} + Realtime 8080 h\xF4m nay l\xFAc ${liveClock}`;
  } else {
    const shortDays = reconciledDaysAdded.map((d) => d.slice(5).split("-").reverse().join("/")).join(", ");
    summaryLine = `\u0110\u1ED1i chi\u1EBFu b\xF9 tr\u1EC5 ${lagDays} ng\xE0y: Backstage m\u1EDBi ch\u1ED1t ${cutoff.label} \u2192 t\u1EF1 b\xF9 ${shortDays || "d\u1EEF li\u1EC7u m\u1EDBi"}${usedMonthCrossCheck ? " + l\u0169y k\u1EBF th\xE1ng 8080" : ""} l\xFAc ${liveClock}`;
  }
  return {
    dataset: {
      ...dataset,
      creators: adjustedCreators
    },
    meta: {
      backstageCutoffUtcDate: cutoff.cutoffUtcDate,
      backstageCutoffLabel: cutoff.label,
      nowUtcDate,
      lagDays,
      reconciledDaysAdded,
      usedMonthCrossCheck,
      summaryLine
    },
    netTodayById
  };
}
function formatMinutesShort(mins) {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}p`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h${rem}p`;
}
function evaluateRealtimeEventAlerts(params) {
  const { dataset, snapshot, config, state, vnNow } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1e3);
  const isSameDay = state.alertDate === vnNow.dateStr;
  const alertedShortSet = new Set(isSameDay ? state.alertedShortLiveIds : []);
  const alertedNearSet = new Set(state.alertedNearTierKeys || []);
  const byId = /* @__PURE__ */ new Map();
  for (const r of snapshot.records) {
    byId.set(normalizeIdolHandle(r.creatorId), r);
  }
  const baseSummary = evaluateMonth(dataset);
  const reconciled = reconcileDatasetWithRealtime(dataset, byId, {
    nowDate: new Date(nowMs),
    dailyLedger: state.dailyLedger,
    fetchedAtVn: snapshot.fetchedAtVn
  });
  const adjustedSummary = evaluateMonth(reconciled.dataset);
  const adjustedEvalById = /* @__PURE__ */ new Map();
  for (const ev of adjustedSummary.creatorEvaluations) {
    adjustedEvalById.set(normalizeIdolHandle(ev.creator.id), ev);
  }
  let matchedCreatorsCount = 0;
  let liveNowCount = 0;
  let doneTodayCount = 0;
  let shortLiveRiskCount = 0;
  const alerts = [];
  for (const baseEv of baseSummary.creatorEvaluations) {
    const key = normalizeIdolHandle(baseEv.creator.id);
    const rec = byId.get(key);
    if (!rec) continue;
    const netToday = reconciled.netTodayById.get(key);
    const effectiveTodayMins = netToday ? netToday.netMinutes : rec.todayLiveMinutes;
    const adjEv = adjustedEvalById.get(key) ?? baseEv;
    matchedCreatorsCount += 1;
    if (rec.isLive) liveNowCount += 1;
    if (effectiveTodayMins >= 60) doneTodayCount += 1;
    if (!rec.isLive && effectiveTodayMins >= config.shortLiveMinMinutes && effectiveTodayMins < 60) {
      shortLiveRiskCount += 1;
    }
    if (config.alertShortLiveDrop && !rec.isLive && rec.lastLiveEndTs !== null && effectiveTodayMins >= Math.max(10, config.shortLiveMinMinutes) && effectiveTodayMins < 60 && !alertedShortSet.has(key)) {
      const endedAgoSec = nowSec - rec.lastLiveEndTs;
      const withinRescueWindow = endedAgoSec >= Math.max(60, config.shortLiveGraceSeconds) && endedAgoSec <= 2 * 3600;
      const hasKpiStake = adjEv.nextActivityLevel !== null || adjEv.creator.starMaintainEligible || adjEv.creator.starBreakthroughEligible || adjEv.creator.diamonds >= 500 || adjEv.creator.prevMonthDiamonds >= 5e3;
      if (withinRescueWindow && hasKpiStake) {
        const missingMins = 60 - effectiveTodayMins;
        const contextParts = [];
        if (adjEv.nextActivityLevel !== null) {
          contextParts.push(
            `${adjEv.creator.validLiveDays}d \u2192 c\u1EA7n +${adjEv.daysToNextActivity}d l\xEAn C\u1EA5p ${adjEv.nextActivityLevel}`
          );
        }
        if (adjEv.creator.starMaintainEligible || adjEv.creator.starBreakthroughEligible) {
          contextParts.push(`Ng\xF4i sao ${adjEv.creator.starDays}/20d`);
        }
        const ctxLine = contextParts.length > 0 ? `\u2022 M\u1EE5c ti\xEAu KPI (\u0111\xE3 \u0111\u1ED1i chi\u1EBFu): ${contextParts.join(" \xB7 ")}` : `\u2022 \u0110\xE3 t\xEDch l\u0169y ${adjEv.creator.validLiveDays} ng\xE0y h\u1EE3p l\u1EC7 trong th\xE1ng`;
        const msg = [
          `\u{1F6A8} C\u1EE8U NG\xC0Y H\u1EE2P L\u1EC6 (REALTIME \u2014 ${vnNow.timeStr})`,
          `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
          `\u2022 @${baseEv.creator.id} v\u1EEBa t\u1EAFt LIVE khi phi\xEAn h\xF4m nay m\u1EDBi \u0111\u1EA1t ${effectiveTodayMins}/60 ph\xFAt!`,
          `\u2022 Ch\u1EC9 c\xF2n thi\u1EBFu +${missingMins} ph\xFAt n\u1EEFa l\xE0 ch\u1ED1t tr\xF2n 1 ng\xE0y h\u1EE3p l\u1EC7 (tr\u01B0\u1EDBc 06:59 s\xE1ng mai).`,
          ctxLine,
          `\u{1F449} Nh\u1EAFc @${baseEv.creator.id} m\u1EDF LIVE th\xEAm ~${missingMins + 2} ph\xFAt ngay k\u1EBBo m\u1EA5t oan 1 ng\xE0y nh\xE9!`
        ].join("\n");
        alertedShortSet.add(key);
        alerts.push({
          kind: "short_live_drop",
          creatorId: baseEv.creator.id,
          dedupKey: key,
          summary: `@${baseEv.creator.id} t\u1EAFt LIVE l\xFAc ${effectiveTodayMins}p (thi\u1EBFu +${missingMins}p)`,
          message: msg
        });
      }
    }
    if (config.alertNearTierInLive && rec.isLive) {
      let targetTier = null;
      let targetActionLabel = "";
      if (adjEv.creator.prevMonthTier >= 2 && adjEv.currentTier < adjEv.creator.prevMonthTier) {
        targetTier = adjEv.creator.prevMonthTier;
        targetActionLabel = `gi\u1EEF B\u1EADc ${targetTier} (m\u1EDF l\u1EA1i m\u1ED1c 2.5%)`;
      } else {
        const nextT = adjEv.currentTier + 1;
        if (nextT <= 10 && nextT > adjEv.creator.prevMonthTier) {
          targetTier = nextT;
          targetActionLabel = adjEv.tierRate < 0.04 ? `l\xEAn B\u1EADc ${targetTier} (nh\u1EA3y h\u1ED3i t\u1ED1 4%)` : `ch\u1EA1m B\u1EADc ${targetTier}`;
        }
      }
      const targetTierDef = targetTier ? TIER_THRESHOLDS.find((t) => t.tier === targetTier) : null;
      if (targetTierDef) {
        const gap = targetTierDef.minDiamonds - adjEv.creator.diamonds;
        const nearKey = `${dataset.month}_${key}_B${targetTierDef.tier}`;
        const legacyNearKey = `${key}_B${targetTierDef.tier}`;
        if (gap > 0 && gap <= Math.max(500, config.nearTierGapDiamonds) && !alertedNearSet.has(nearKey) && !alertedNearSet.has(legacyNearKey)) {
          const msg = [
            `\u{1F525} \u0110\u1EA8Y K\xC8O NGAY (REALTIME \u2014 ${vnNow.timeStr})`,
            `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
            `\u2022 @${baseEv.creator.id} \u0111ang ON LIVE (${formatMinutesShort(rec.liveDurationMinutes)}${rec.viewers > 0 ? ` \xB7 ${rec.viewers} m\u1EAFt xem` : ""}) \u2014 h\xF4m nay \u0111\xE3 +${formatDiamonds(rec.diamondsToday)} KC!`,
            `\u2022 L\u0169y k\u1EBF \u0111\u1ED1i chi\u1EBFu: ~${formatDiamonds(adjEv.creator.diamonds)} / ${formatDiamonds(targetTierDef.minDiamonds)} KC \u2192 CH\u1EC8 THI\u1EBEU ${formatDiamonds(gap)} KC l\xE0 ${targetActionLabel}!`,
            `\u{1F449} Qu\u1EA3n l\xFD v\xE0o h\u1ED7 tr\u1EE3 gh\xE9p k\xE8o PK / b\u01A1m th\u1EBB b\xF9ng n\u1ED5 ch\u1ED1t m\u1ED1c ngay trong phi\xEAn n\xE0y nh\xE9!`
          ].join("\n");
          alertedNearSet.add(nearKey);
          alerts.push({
            kind: "near_tier_live",
            creatorId: baseEv.creator.id,
            dedupKey: nearKey,
            summary: `@${baseEv.creator.id} \u0111ang LIVE, thi\u1EBFu ${formatDiamonds(gap)} KC ${targetActionLabel}`,
            message: msg
          });
        }
      }
    }
  }
  return {
    alerts,
    nextAlertedShortLiveIds: Array.from(alertedShortSet),
    nextAlertedNearTierKeys: Array.from(alertedNearSet),
    reconciliation: reconciled.meta,
    stats: {
      matchedCreatorsCount,
      liveNowCount,
      doneTodayCount,
      shortLiveRiskCount
    }
  };
}
function buildPrimeTimeRealtimeCheckMessage(params) {
  const { dataset, snapshot, vnNow, dailyLedger } = params;
  const nowDate = params.nowDate ?? /* @__PURE__ */ new Date();
  const remainingDays = getRemainingDaysUtc(dataset, nowDate);
  const byId = /* @__PURE__ */ new Map();
  for (const r of snapshot.records) {
    byId.set(normalizeIdolHandle(r.creatorId), r);
  }
  const reconciled = reconcileDatasetWithRealtime(dataset, byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot.fetchedAtVn
  });
  const summary = evaluateMonth(reconciled.dataset);
  const liveNowList = [];
  const doneTodayList = [];
  const shortOfflineList = [];
  const zeroTodayPriority = [];
  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    const rec = byId.get(cid);
    if (!rec) continue;
    const netToday = reconciled.netTodayById.get(cid);
    const effectiveTodayMins = netToday ? netToday.netMinutes : rec.todayLiveMinutes;
    if (rec.isLive) {
      liveNowList.push({ id: ev.creator.id, mins: rec.liveDurationMinutes, kc: rec.diamondsToday });
      continue;
    }
    if (effectiveTodayMins >= 60) {
      doneTodayList.push(ev.creator.id);
      continue;
    }
    const goalParts = [];
    let score = 0;
    if (ev.nextActivityLevel !== null && (ev.daysToNextActivity > 0 || ev.hoursToNextActivity > 0) && ev.daysToNextActivity <= Math.max(remainingDays, 1)) {
      const extraHours = ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : "";
      const dayPart = ev.daysToNextActivity > 0 ? `thi\u1EBFu +${ev.daysToNextActivity}d${extraHours}` : `thi\u1EBFu +${formatHoursCeil(ev.hoursToNextActivity)}`;
      goalParts.push(`${dayPart} l\xEAn C\u1EA5p ${ev.nextActivityLevel}`);
      score += ev.daysToNextActivity <= 2 ? 100 : 60;
    }
    if ((ev.creator.starMaintainEligible || ev.creator.starBreakthroughEligible) && ev.creator.starDays < 20) {
      goalParts.push(`Ng\xF4i sao ${ev.creator.starDays}/20d`);
      score += 80;
    }
    if (ev.creator.diamonds >= 2e4 || ev.creator.prevMonthDiamonds >= 4e4) {
      score += 40;
      if (goalParts.length === 0) goalParts.push(`gi\u1EEF nh\u1ECBp B${ev.currentTier}`);
    }
    if (goalParts.length === 0) continue;
    const goalText = goalParts.join(" \xB7 ");
    if (effectiveTodayMins > 0 && effectiveTodayMins < 60) {
      shortOfflineList.push({ id: ev.creator.id, mins: effectiveTodayMins, goal: goalText });
    } else if (effectiveTodayMins === 0) {
      zeroTodayPriority.push({
        id: ev.creator.id,
        goal: goalText,
        priorityScore: score + ev.creator.diamonds / 1e4
      });
    }
  }
  if (shortOfflineList.length === 0 && zeroTodayPriority.length === 0) {
    return null;
  }
  zeroTodayPriority.sort((a, b) => b.priorityScore - a.priorityScore);
  shortOfflineList.sort((a, b) => b.mins - a.mins);
  const lines = [];
  lines.push(`\u23F0 \u0110I\u1EC2M DANH GI\u1EDC V\xC0NG REALTIME (${vnNow.timeStr} \xB7 ${vnNow.displayDate})`);
  lines.push(`\u26A1 ${reconciled.meta.summaryLine}`);
  lines.push(
    `\u{1F4CA} Hi\u1EC7n t\u1EA1i: \u{1F534} ${liveNowList.length} \u0111ang LIVE \xB7 \u2705 ${doneTodayList.length} \u0111\xE3 xong \u2265 60p h\xF4m nay`
  );
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (shortOfflineList.length > 0) {
    lines.push("");
    lines.push(`\u{1F6A8} \u0110\xC3 LIVE D\u1EDE NH\u01AFNG CH\u01AFA \u0110\u1EE6 60 PH\xDAT (\u01B0u ti\xEAn g\u1ECDi m\u1EDF b\xF9 ngay!):`);
    shortOfflineList.slice(0, 6).forEach((item) => {
      lines.push(
        `  \u25B8 @${item.id}: m\u1EDBi ${item.mins}/60p (thi\u1EBFu +${60 - item.mins}p) \u2014 ${item.goal}`
      );
    });
  }
  if (zeroTodayPriority.length > 0) {
    lines.push("");
    lines.push(`\u{1F4E2} IDOL \u01AFU TI\xCAN CH\u01AFA L\xCAN S\xD3NG H\xD4M NAY (0 ph\xFAt):`);
    zeroTodayPriority.slice(0, 10).forEach((item) => {
      lines.push(`  \u25B8 @${item.id} \u2192 ${item.goal}`);
    });
  }
  if (liveNowList.length > 0) {
    lines.push("");
    const livePreview = liveNowList.slice(0, 6).map(
      (x) => `@${x.id} (${formatMinutesShort(x.mins)}${x.kc > 0 ? ` \xB7 +${formatDiamonds(x.kc)}` : ""})`
    ).join(", ");
    lines.push(
      `\u{1F534} \u0110ang ON LIVE (\u0111\xE3 t\u1EF1 b\u1ECF qua kh\xF4ng nh\u1EAFc): ${livePreview}${liveNowList.length > 6 ? ` (+${liveNowList.length - 6})` : ""}`
    );
  }
  lines.push("");
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push(`\u23F0 Ch\u1ED1t ng\xE0y h\u1EE3p l\u1EC7 l\xFAc 06:59 s\xE1ng mai (\u2265 60 ph\xFAt, m\u1ED7i phi\xEAn \u2265 25p).`);
  lines.push(`\u{1F916} TikTok LIVE KPI Studio \xD7 TikTok Idol Web`);
  return lines.join("\n").trim();
}

// src/engine/managementCoach.ts
function getDefaultManagementCoachConfig() {
  return {
    alertPillarAbsentEnabled: true,
    pillarAbsentDaysThreshold: 2,
    includeKeepVsBounceInMorning: true,
    sprintCountdownEnabled: true,
    sprintCountdownTimes: ["21:00", "23:00"],
    sprintStartDayFromEnd: 7,
    // Safety-first: direct per-idol private group messaging is OFF by default until user reviews & opts in!
    directIdolCoachingEnabled: false,
    enabledIdolIds: [],
    idolGroupOverrides: {},
    personalShortLiveRescue: true,
    personalDailyGoalReminder: true,
    personalReminderTime: "19:30",
    personalMilestoneCongrats: true,
    // Revenue Accelerator Features A/B/D
    liveStruggleAlertEnabled: true,
    liveStruggleMinMinutes: 45,
    liveStruggleMaxKc: 100,
    liveStruggleMinViewers: 5,
    primeStageAlertEnabled: true,
    primeStageTimes: ["20:30", "21:30"],
    leaderboardEnabled: false,
    leaderboardGroupId: "",
    leaderboardGroupName: "",
    leaderboardTime: "23:30",
    contractRenewalAlertEnabled: true,
    forwardViolationToIdolEnabled: true
  };
}
function getInitialManagementCoachState() {
  return {
    initializedMilestones: false,
    lastRunDate: null,
    lastAbsentAlertDate: {},
    completedSprintSlotsToday: [],
    personalShortLiveSentToday: [],
    personalDailyGoalSentToday: [],
    personalMilestoneSentKeys: [],
    knownCreatorMilestones: {},
    liveStruggleSentToday: [],
    completedPrimeStageSlotsToday: [],
    lastLeaderboardSentDate: null,
    contractAlertedKeys: [],
    history: []
  };
}
function stripUsdStrict(text) {
  return text.replace(/\$[\d.,]+/g, "").replace(/\$/g, "").trim();
}
function buildTierKeepVsBounceAnalysis(dataset, nowDate = /* @__PURE__ */ new Date()) {
  const summary = evaluateMonth(dataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(dataset, nowDate));
  const curRev = getRevenueTier(summary.totalDiamonds, dataset.diamondBenchmark);
  const curCard3Usd = floorCents(summary.totalDiamonds * DIAMOND_TO_USD * curRev.currentRate);
  const out = [];
  for (const ev of summary.creatorEvaluations) {
    if (ev.creator.prevMonthTier < 2) continue;
    if (ev.currentTier >= ev.creator.prevMonthTier) continue;
    const targetTier = ev.creator.prevMonthTier;
    const targetDiamonds = getMinDiamondsForTier(targetTier);
    const gapDiamonds = Math.max(0, targetDiamonds - ev.creator.diamonds);
    if (gapDiamonds <= 0) continue;
    const dailyNeededDiamonds = Math.ceil(gapDiamonds / remainingDays);
    const directCard1GainUsd = floorCents(targetDiamonds * DIAMOND_TO_USD * TIER_MAINTAIN_RATE);
    const projectedAgencyDiamonds = summary.totalDiamonds + gapDiamonds;
    const nextRev = getRevenueTier(projectedAgencyDiamonds, dataset.diamondBenchmark);
    const nextCard3Usd = floorCents(projectedAgencyDiamonds * DIAMOND_TO_USD * nextRev.currentRate);
    const dominoCard3GainUsd = nextRev.currentRate > curRev.currentRate ? Math.max(0, floorCents(nextCard3Usd - curCard3Usd)) : 0;
    const totalRescueValueUsd = floorCents(directCard1GainUsd + dominoCard3GainUsd);
    const nextMonthBounceExtraUsd = floorCents(
      targetDiamonds * DIAMOND_TO_USD * (TIER_UP_RATE - TIER_MAINTAIN_RATE)
    );
    const roiPer1kDiamonds = gapDiamonds > 0 ? Math.round(totalRescueValueUsd / (gapDiamonds / 1e3) * 100) / 100 : 0;
    let verdict;
    let verdictLabel;
    let rationale;
    if (dailyNeededDiamonds <= 2e4 || dailyNeededDiamonds <= 32e3 && dominoCard3GainUsd >= 80) {
      verdict = "PULL_HARD";
      verdictLabel = "\u{1F525} D\u1ED2N L\u1EF0C K\xC9O GI\u1EEE B\u1EACC";
      rationale = dominoCard3GainUsd > 0 ? `Kh\u1EA3 thi (~${formatDiamonds(dailyNeededDiamonds)}/ng\xE0y) \xB7 v\u1EEBa gi\u1EEF ${formatUsd(directCard1GainUsd)} Qu\u1EF9 1 v\u1EEBa k\xE9o Domino m\u1EDF th\xEAm ${formatUsd(dominoCard3GainUsd)} Qu\u1EF9 3!` : `Kh\u1EA3 thi (~${formatDiamonds(dailyNeededDiamonds)}/ng\xE0y) \xB7 gi\u1EEF tr\u1ECDn ${formatUsd(directCard1GainUsd)} Qu\u1EF9 1 (ROI ${formatUsd(roiPer1kDiamonds)}/1K KC).`;
    } else if (dailyNeededDiamonds <= 42e3 && roiPer1kDiamonds >= 0.45) {
      verdict = "SELECTIVE";
      verdictLabel = "\u2696\uFE0F C\xC2N NH\u1EAEC THEO K\xC8O PK";
      rationale = `C\u1EA7n ~${formatDiamonds(dailyNeededDiamonds)}/ng\xE0y \xB7 ch\u1EC9 \u0111\u1EA9y n\u1EBFu c\xF3 k\xE8o PK/user m\u1EA1nh, tr\xE1nh b\u01A1m m\u1ED3i t\u1ED1n chi ph\xED.`;
    } else {
      verdict = "BOUNCE_NEXT_MONTH";
      verdictLabel = "\u{1F3AF} BU\xD4NG C\xD3 CH\u1EE6 \u0110\xCDCH \u2014 B\xC0N \u0110\u1EA0P 4% TH\xC1NG SAU";
      rationale = `Thi\u1EBFu qu\xE1 xa (~${formatDiamonds(dailyNeededDiamonds)}/ng\xE0y, c\xF2n ${remainingDays}d) \xB7 kh\xF4ng n\xEAn c\u1ED1 b\u01A1m ph\xED! Gi\u1EEF \u1EDF B${ev.currentTier} \u0111\u1EC3 th\xE1ng sau b\u1EADt l\u1EA1i B${targetTier} \u0103n 4% (l\u1EDDi th\xEAm +${formatUsd(nextMonthBounceExtraUsd)} so v\u1EDBi 2.5%).`;
    }
    out.push({
      creatorId: ev.creator.id,
      prevMonthTier: targetTier,
      currentTier: ev.currentTier,
      currentDiamonds: ev.creator.diamonds,
      targetDiamonds,
      gapDiamonds,
      dailyNeededDiamonds,
      directCard1GainUsd,
      dominoCard3GainUsd,
      totalRescueValueUsd,
      nextMonthBounceExtraUsd,
      roiPer1kDiamonds,
      verdict,
      verdictLabel,
      rationale
    });
  }
  return out.sort((a, b) => b.totalRescueValueUsd - a.totalRescueValueUsd);
}
function detectPillarAbsentAlerts(params) {
  const { dataset, snapshot, config, state, vnNow } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1e3);
  const minDays = Math.max(2, config.pillarAbsentDaysThreshold || 2);
  const byId = /* @__PURE__ */ new Map();
  for (const r of snapshot.records) byId.set(normalizeIdolHandle(r.creatorId), r);
  const summary = evaluateMonth(dataset);
  const allAbsentPillars = [];
  const alertsToSend = [];
  for (const ev of summary.creatorEvaluations) {
    const isPillar = ev.creator.diamonds >= 2e4 || ev.creator.prevMonthTier >= 2 || ev.creator.prevMonthDiamonds >= 15e3 || ev.creator.starMaintainEligible;
    if (!isPillar) continue;
    const cid = normalizeIdolHandle(ev.creator.id);
    const rec = byId.get(cid);
    if (!rec) continue;
    if (rec.isLive || rec.todayLiveMinutes > 0) continue;
    let absentDays = 0;
    if (rec.lastLiveEndTs && rec.lastLiveEndTs > 0) {
      const hoursOff = (nowSec - rec.lastLiveEndTs) / 3600;
      if (hoursOff >= minDays * 24 - 4) {
        absentDays = Math.max(minDays, Math.floor((hoursOff + 4) / 24));
      }
    }
    if (absentDays === 0 && typeof rec.offlineDays === "number" && rec.offlineDays >= minDays) {
      absentDays = rec.offlineDays;
    }
    if (absentDays < minDays) continue;
    const stakeParts = [];
    if (ev.creator.prevMonthTier >= 2 && ev.currentTier < ev.creator.prevMonthTier) {
      const riskUsd = floorCents(
        getMinDiamondsForTier(ev.creator.prevMonthTier) * DIAMOND_TO_USD * TIER_MAINTAIN_RATE
      );
      stakeParts.push(`\u0111ang t\u1EE5t B${ev.creator.prevMonthTier} \u2192 B${ev.currentTier} (nguy c\u01A1 m\u1EA5t ${formatUsd(riskUsd)} Qu\u1EF9 1)`);
    } else if (ev.nextActivityLevel !== null && ev.daysToNextActivity > 0) {
      stakeParts.push(`c\xF2n thi\u1EBFu +${ev.daysToNextActivity}d l\xEAn C\u1EA5p ${ev.nextActivityLevel}`);
    }
    if (ev.creator.starMaintainEligible && ev.creator.starDays < 20) {
      stakeParts.push(`Ng\xF4i sao ${ev.creator.starDays}/20d`);
    }
    if (stakeParts.length === 0) {
      stakeParts.push(`\u0111\xE3 ch\u1EA1y ${formatDiamonds(ev.creator.diamonds)} KC th\xE1ng n\xE0y`);
    }
    const stakeNote = stakeParts.join(" \xB7 ");
    allAbsentPillars.push({
      creatorId: ev.creator.id,
      absentDays,
      currentTier: ev.currentTier,
      prevMonthTier: ev.creator.prevMonthTier,
      currentDiamonds: ev.creator.diamonds,
      stakeNote
    });
    if (!config.alertPillarAbsentEnabled) continue;
    const lastAlertYmd = state.lastAbsentAlertDate[cid];
    if (lastAlertYmd) {
      const daysSinceAlert = Math.round(
        (Date.parse(`${vnNow.dateStr}T00:00:00Z`) - Date.parse(`${lastAlertYmd}T00:00:00Z`)) / 864e5
      );
      if (daysSinceAlert < 2) continue;
    }
    const msg = [
      `\u26A0\uFE0F C\u1EA2NH B\xC1O R\u1EDAT NH\u1ECAP \u2014 IDOL TR\u1EE4 C\u1ED8T NGH\u1EC8 ${absentDays} NG\xC0Y (${vnNow.timeStr})`,
      `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
      `\u2022 @${ev.creator.id} \u0111\xE3 OFF ${absentDays} ng\xE0y li\xEAn ti\u1EBFp (${rec.offlineText || `tr\xEAn ${absentDays * 24}h`}).`,
      `\u2022 Hi\u1EC7n t\u1EA1i: ${formatDiamonds(ev.creator.diamonds)} KC \xB7 ${ev.creator.validLiveDays}d/${formatHoursCeil(ev.creator.liveHours)} \xB7 ${stakeNote}.`,
      `\u{1F449} Qu\u1EA3n l\xFD g\u1ECDi/nh\u1EAFn 1-1 h\u1ECFi th\u0103m s\u1EE9c kh\u1ECFe & k\xE9o l\u1ECBch m\u1EDF s\xF3ng l\u1EA1i ngay k\u1EBBo t\u1EE5t b\u1EADc cu\u1ED1i th\xE1ng nh\xE9!`
    ].join("\n");
    alertsToSend.push({
      creatorId: ev.creator.id,
      summary: `@${ev.creator.id} ngh\u1EC9 ${absentDays} ng\xE0y (${stakeNote})`,
      message: msg
    });
  }
  return { allAbsentPillars, alertsToSend };
}
function buildFinalSprintCountdownMessage(params) {
  const { dataset, snapshot, dailyLedger, vnNow } = params;
  const nowDate = params.nowDate ?? /* @__PURE__ */ new Date();
  const rtIndex = indexRealtimeRecords(snapshot, 20 * 6e4, nowDate.getTime());
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn
  }) : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effDataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(effDataset, nowDate));
  const curRev = getRevenueTier(summary.totalDiamonds, effDataset.diamondBenchmark);
  const nextCard3Tier = curRev.nextTier;
  const curCard3Usd = floorCents(summary.totalDiamonds * DIAMOND_TO_USD * curRev.currentRate);
  const lines = [];
  lines.push(`\u{1F3C1} CHI\u1EBEN L\u01AF\u1EE2C CH\u1ED0T TH\xC1NG & \u0110\u1EBEM NG\u01AF\u1EE2C QU\u1EF8 3 (${vnNow.timeStr})`);
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate} \xB7 \u23F3 C\xF2n ${remainingDays} ng\xE0y cu\u1ED1i th\xE1ng (${effDataset.label})`);
  if (reconciled) {
    lines.push(`\u26A1 ${reconciled.meta.summaryLine}`);
  }
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push("");
  lines.push(`\u{1F48E} 1. \u0110\u1EBEM NG\u01AF\u1EE2C QU\u1EF8 3 (DOANH THU TO\xC0N \u0110\u1EA0I L\xDD):`);
  lines.push(
    `\u2022 Hi\u1EC7n t\u1EA1i: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(effDataset.diamondBenchmark)} KC (${summary.benchmarkProgressPct.toFixed(1)}%) \u2192 Qu\u1EF9 3 \u0111ang \u0111\u1EA1t ${formatUsd(curCard3Usd)} (${(curRev.currentRate * 100).toFixed(0)}%)`
  );
  if (nextCard3Tier) {
    const targetKc = Math.ceil(effDataset.diamondBenchmark * nextCard3Tier.pct);
    const gapKc = Math.max(0, targetKc - summary.totalDiamonds);
    const unlockedUsd = floorCents(targetKc * DIAMOND_TO_USD * nextCard3Tier.rate);
    const gainUsd = floorCents(unlockedUsd - curCard3Usd);
    const perDay = Math.ceil(gapKc / remainingDays);
    lines.push(
      `\u2022 M\u1ED1c k\u1EBF ti\u1EBFp ${Math.round(nextCard3Tier.pct * 100)}% (${formatDiamonds(targetKc)} KC): thi\u1EBFu ${formatDiamonds(gapKc)} KC (~${formatDiamonds(perDay)}/ng\xE0y) \u2192 N\u1ED4 TH\xCAM +${formatUsd(gainUsd)} (t\u1ED5ng Qu\u1EF9 3 l\xEAn ${formatUsd(unlockedUsd)})!`
    );
  } else {
    lines.push(`\u2022 \u{1F3C6} \u0110\xE3 ch\u1EA1m tr\u1EA7n Qu\u1EF9 3 cao nh\u1EA5t (${(curRev.currentRate * 100).toFixed(0)}%)!`);
  }
  const highRoiUps = summary.creatorEvaluations.map((ev) => {
    if (ev.tierRate >= TIER_UP_RATE) return null;
    const nextTier = Math.max(ev.currentTier + 1, 2);
    if (nextTier > 10) return null;
    if (nextTier <= ev.creator.prevMonthTier) return null;
    const targetKc = getMinDiamondsForTier(nextTier);
    const gap = Math.max(0, targetKc - ev.creator.diamonds);
    if (gap <= 0 || gap > 12e4) return null;
    const newBonus = floorCents(targetKc * DIAMOND_TO_USD * TIER_UP_RATE);
    const gainUsd = Math.max(0, floorCents(newBonus - ev.tierBonus));
    const roi = gainUsd / (gap / 1e3);
    const jumpLabel = ev.tierRate === 0 ? "0%\u21924%" : "2.5%\u21924%";
    const gateNote = ev.meetsActivityGate ? "" : ` [c\u1EA7n \u0111\u1EE7 ${ev.requiredTierDays}d/${formatHoursCeil(ev.requiredTierHours)}]`;
    return { ev, nextTier, gap, gainUsd, roi, jumpLabel, gateNote };
  }).filter((x) => x !== null).sort((a, b) => b.roi - a.roi).slice(0, 3);
  if (highRoiUps.length > 0) {
    lines.push("");
    lines.push(`\u{1F680} 2. M\u1ECE V\xC0NG H\u1ED2I T\u1ED0 4% (\u0110\u1EA8Y 1 K\xC8O PK \u0102N \u0110\xD4I QU\u1EF8 1 + QU\u1EF8 3):`);
    highRoiUps.forEach((x, idx) => {
      const rt = rtIndex.fresh ? rtIndex.byId.get(normalizeIdolHandle(x.ev.creator.id)) : void 0;
      const liveTag = rt?.isLive ? " [\u{1F534} \u0110ang LIVE]" : "";
      lines.push(
        `  ${idx + 1}. @${x.ev.creator.id} \u2192 thi\u1EBFu ${formatDiamonds(x.gap)} KC l\xEAn B${x.nextTier} (${x.jumpLabel}, +${formatUsd(x.gainUsd)} \xB7 ROI ${formatUsd(x.roi)}/1K KC)${x.gateNote}${liveTag}`
      );
    });
  }
  const keepVsBounce = buildTierKeepVsBounceAnalysis(effDataset, nowDate);
  if (keepVsBounce.length > 0) {
    lines.push("");
    lines.push(`\u2696\uFE0F 3. CHI\u1EBEN THU\u1EACT K\xC9O GI\u1EEE B\u1EACC HAY BU\xD4NG L\xC0M B\xC0N \u0110\u1EA0P 4%:`);
    keepVsBounce.slice(0, 4).forEach((item) => {
      lines.push(
        `  \u25B8 @${item.creatorId} (B${item.prevMonthTier} \u2192 \u0111ang B${item.currentTier}, thi\u1EBFu ${formatDiamonds(item.gapDiamonds)} KC): ${item.verdictLabel}`
      );
      lines.push(`     ${item.rationale}`);
    });
  }
  const freeMoney = summary.creatorEvaluations.filter(
    (ev) => ev.nextActivityLevel !== null && ev.creator.diamonds >= 15e3 && ev.daysToNextActivity > 0 && ev.daysToNextActivity <= Math.min(4, remainingDays) && ev.hoursToNextActivity <= ev.daysToNextActivity * 3
  ).sort((a, b) => b.creator.diamonds - a.creator.diamonds).slice(0, 4);
  if (freeMoney.length > 0) {
    lines.push("");
    lines.push(`\u{1F4B0} 4. TI\u1EC0N MI\u1EC4N PH\xCD (CH\u1EC8 C\u1EA6N TH\xCAM NG\xC0Y LIVE \u2014 KH\xD4NG C\u1EA6N TH\xCAM KC):`);
    freeMoney.forEach((ev) => {
      const hrPart = ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : "";
      lines.push(
        `  \u25B8 @${ev.creator.id}: ch\u1EC9 thi\u1EBFu +${ev.daysToNextActivity}d${hrPart} \u2192 l\xEAn C\u1EA5p ${ev.nextActivityLevel}`
      );
    });
  }
  lines.push("");
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push(`\u{1F916} Tr\u1EE3 L\xFD Chi\u1EBFn L\u01B0\u1EE3c \xB7 TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function buildPersonalIdolGoalMessage(ev, remainingDays, netTodayMins = 0) {
  const id = ev.creator.id;
  if (netTodayMins >= 60) return null;
  if (netTodayMins > 0 && netTodayMins < 60) {
    const missing = 60 - netTodayMins;
    const goalSummary = `\u0110\xE3 live ${netTodayMins}/60p (thi\u1EBFu +${missing}p ch\u1ED1t ng\xE0y)`;
    const msg = stripUsdStrict(
      `Ch\xE0o em @${id} \u{1F44B} H\xF4m nay em \u0111\xE3 m\u1EDF LIVE \u0111\u01B0\u1EE3c ${netTodayMins}/60 ph\xFAt r\u1ED3i \u0111\xF3 \u2014 c\u1ED1 m\u1EDF th\xEAm kho\u1EA3ng ${missing + 2} ph\xFAt n\u1EEFa tr\u01B0\u1EDBc 06:59 s\xE1ng mai \u0111\u1EC3 ch\u1ED1t tr\xF2n 1 ng\xE0y h\u1EE3p l\u1EC7 k\u1EBBo ph\xED bu\u1ED5i LIVE h\xF4m nay nh\xE9! \u{1F4AA}`
    );
    return { goalSummary, message: msg };
  }
  if (ev.nextActivityLevel !== null && (ev.daysToNextActivity > 0 || ev.hoursToNextActivity > 0) && ev.daysToNextActivity <= Math.max(remainingDays, 1) && (ev.creator.diamonds >= 1e3 || ev.creator.prevMonthDiamonds >= 1e4)) {
    const daysText = ev.daysToNextActivity === 1 ? "\u0111\xFAng 1 bu\u1ED5i LIVE \u0111\u1EE7 1 ti\u1EBFng n\u1EEFa" : ev.daysToNextActivity > 1 ? `${ev.daysToNextActivity} ng\xE0y LIVE n\u1EEFa` : `${formatHoursCeil(ev.hoursToNextActivity)} LIVE n\u1EEFa`;
    const extraHr = ev.daysToNextActivity > 0 && ev.hoursToNextActivity > ev.daysToNextActivity ? ` (t\u1ED5ng thi\u1EBFu ${formatHoursCeil(ev.hoursToNextActivity)})` : "";
    const goalSummary = `Thi\u1EBFu +${ev.daysToNextActivity}d${ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : ""} l\xEAn C\u1EA5p ${ev.nextActivityLevel}`;
    const msg = stripUsdStrict(
      `Ch\xE0o em @${id} \u{1F31F} H\xF4m nay c\u1ED1 g\u1EAFng m\u1EDF LIVE \u0111\u1EE7 1 ti\u1EBFng nh\xE9 \u2014 ch\u1EC9 c\xF2n ${daysText}${extraHr} l\xE0 em \u0111\u1EA1t m\u1ED1c C\u1EA5p ${ev.nextActivityLevel} N\u0103ng \u0111\u1ED9ng r\u1ED3i! C\u1EA7n team h\u1ED7 tr\u1EE3 gh\xE9p k\xE8o PK hay th\u1EBB \u0111\u1EA9y view c\u1EE9 nh\u1EAFn anh nh\xE9 \u{1F4AA}`
    );
    return { goalSummary, message: msg };
  }
  if ((ev.creator.starMaintainEligible || ev.creator.starBreakthroughEligible) && ev.creator.starDays < 20) {
    const leftDays = 20 - ev.creator.starDays;
    const goalSummary = `Ng\xF4i sao ${ev.creator.starDays}/20d (thi\u1EBFu +${leftDays}d)`;
    const msg = stripUsdStrict(
      `Ch\xE0o em @${id} \u2B50 H\xF4m nay l\xEAn s\xF3ng \u0111\u1EE7 1 ti\u1EBFng (m\u1ED7i phi\xEAn \u2265 25 ph\xFAt) \u0111\u1EC3 gi\u1EEF m\u1EA1ch Nh\xE3n Ng\xF4i sao nh\xE9 \u2014 hi\u1EC7n em \u0111\u1EA1t ${ev.creator.starDays}/20 ng\xE0y r\u1ED3i, c\u1ED1 l\xEAn nha! \u{1F525}`
    );
    return { goalSummary, message: msg };
  }
  if (ev.creator.diamonds >= 2e4 || ev.creator.prevMonthTier >= 2) {
    const targetTier = Math.max(ev.creator.prevMonthTier, ev.currentTier + 1, 2);
    const targetKc = getMinDiamondsForTier(targetTier);
    const gap = Math.max(0, targetKc - ev.creator.diamonds);
    const dailyKc = Math.ceil(gap / Math.max(1, remainingDays));
    const goalSummary = gap > 0 ? `M\u1EE5c ti\xEAu B${targetTier} (c\xF2n ${formatDiamonds(gap)} KC \xB7 ~${formatDiamonds(dailyKc)}/ng\xE0y)` : `Gi\u1EEF v\u1EEFng phong \u0111\u1ED9 B${ev.currentTier}`;
    const msg = stripUsdStrict(
      gap > 0 ? `Ch\xE0o em @${id} \u{1F525} T\u1ED1i nay l\xEAn s\xF3ng khung gi\u1EDD v\xE0ng (20h\u201323h30) c\xF9ng team nh\xE9 \u2014 m\u1EE5c ti\xEAu nh\u1EB9 kho\u1EA3ng +${formatDiamonds(dailyKc)} KC m\u1ED7i ng\xE0y l\xE0 ch\u1EA1m \u0111\u1EB9p m\u1ED1c B\u1EADc ${targetTier} th\xE1ng n\xE0y! C\u1EA7n gh\xE9p k\xE8o PK b\xE1o anh h\u1ED7 tr\u1EE3 ngay nha \u{1F4AA}` : `Ch\xE0o em @${id} \u{1F525} T\u1ED1i nay l\xEAn s\xF3ng gi\u1EEF nhi\u1EC7t khung gi\u1EDD v\xE0ng c\xF9ng team nh\xE9 \u2014 c\u1EA7n gh\xE9p k\xE8o PK hay th\u1EBB \u0111\u1EA9y view c\u1EE9 b\xE1o anh h\u1ED7 tr\u1EE3 ngay!`
    );
    return { goalSummary, message: msg };
  }
  return null;
}
function resolveMappedIdolPrivateGroups(params) {
  const { dataset, snapshot, dailyLedger, coachConfig, managementGroupId } = params;
  const nowDate = params.nowDate ?? /* @__PURE__ */ new Date();
  const mgmtGid = String(managementGroupId || "").trim();
  const rtIndex = indexRealtimeRecords(snapshot, 60 * 6e4, nowDate.getTime());
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn
  }) : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effDataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(effDataset, nowDate));
  const groupShareCount = /* @__PURE__ */ new Map();
  for (const r of rtIndex.byId.values()) {
    const gid = String(r.zaloGroupId || "").trim();
    if (gid) groupShareCount.set(gid, (groupShareCount.get(gid) || 0) + 1);
  }
  const optedInSet = new Set((coachConfig.enabledIdolIds || []).map(normalizeIdolHandle));
  const list = [];
  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    const rt = rtIndex.byId.get(cid);
    const override = coachConfig.idolGroupOverrides?.[cid];
    const isRelevant = ev.creator.diamonds > 0 || ev.creator.validLiveDays > 0 || ev.creator.prevMonthDiamonds >= 5e3 || Boolean(override?.groupId) || Boolean(rt?.zaloGroupId);
    if (!isRelevant) continue;
    let groupId = "";
    let groupName = "";
    let source = "none";
    if (override && override.groupId.trim()) {
      groupId = override.groupId.trim();
      groupName = override.groupName.trim() || groupId;
      source = "override";
    } else if (rt && rt.zaloGroupId) {
      groupId = rt.zaloGroupId.trim();
      groupName = rt.zaloGroupName?.trim() || groupId;
      source = "idol_web";
    }
    let isSafePrivateGroup = false;
    let unsafeReason;
    if (!groupId) {
      unsafeReason = "Ch\u01B0a c\xF3 nh\xF3m Zalo ri\xEAng (c\xF3 th\u1EC3 nh\u1EADp Group ID ri\xEAng b\xEAn c\u1EA1nh)";
    } else if (mgmtGid && groupId === mgmtGid) {
      unsafeReason = "Tr\xF9ng nh\xF3m qu\u1EA3n l\xFD chung (\u0111\xE3 kh\xF3a an to\xE0n)";
    } else if (source === "idol_web" && (groupShareCount.get(groupId) || 0) > 1) {
      unsafeReason = `Nh\xF3m chung (${groupShareCount.get(groupId)} Idol) \u2014 kh\xF3a an to\xE0n, h\xE3y g\xE1n nh\xF3m ri\xEAng 1-1`;
    } else {
      isSafePrivateGroup = true;
    }
    const netMins = reconciled?.netTodayById.get(cid)?.netMinutes ?? rt?.todayLiveMinutes ?? 0;
    const goalInfo = buildPersonalIdolGoalMessage(ev, remainingDays, netMins);
    list.push({
      creatorId: cid,
      displayId: ev.creator.id,
      groupId,
      groupName,
      source,
      isSafePrivateGroup,
      unsafeReason,
      optedIn: isSafePrivateGroup && optedInSet.has(cid),
      goalSummary: goalInfo?.goalSummary || (netMins >= 60 ? `\u2705 \u0110\xE3 \u0111\u1EE7 ${netMins}p h\xF4m nay` : `B${ev.currentTier} \xB7 ${ev.creator.validLiveDays}d`),
      sampleMessage: goalInfo?.message || stripUsdStrict(
        `Ch\xE0o em @${ev.creator.id} \u{1F31F} H\xF4m nay c\u1ED1 g\u1EAFng m\u1EDF LIVE \u0111\u1EC1u l\u1ECBch c\xF9ng team nh\xE9, c\u1EA7n h\u1ED7 tr\u1EE3 gh\xE9p k\xE8o PK hay th\u1EBB \u0111\u1EA9y view c\u1EE9 nh\u1EAFn anh!`
      )
    });
  }
  return list.sort((a, b) => {
    if (a.isSafePrivateGroup !== b.isSafePrivateGroup) return a.isSafePrivateGroup ? -1 : 1;
    const evA = summary.creatorEvaluations.find((e) => normalizeIdolHandle(e.creator.id) === a.creatorId);
    const evB = summary.creatorEvaluations.find((e) => normalizeIdolHandle(e.creator.id) === b.creatorId);
    return (evB?.creator.diamonds ?? 0) - (evA?.creator.diamonds ?? 0);
  });
}
function evaluateDirectIdolCoaching(params) {
  const {
    dataset,
    snapshot,
    dailyLedger,
    coachConfig,
    coachState,
    managementGroupId,
    vnNow,
    allowDailyReminderNow
  } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1e3);
  const nowDate = new Date(nowMs);
  const rtIndex = indexRealtimeRecords(snapshot, 15 * 6e4, nowMs);
  const reconciled = reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot.fetchedAtVn
  });
  const summary = evaluateMonth(reconciled.dataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(reconciled.dataset, nowDate));
  const nextKnownMilestones = {
    ...coachState.knownCreatorMilestones || {}
  };
  const wasBaselineInit = !coachState.initializedMilestones;
  const evalById = /* @__PURE__ */ new Map();
  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    evalById.set(cid, ev);
  }
  const mapped = resolveMappedIdolPrivateGroups({
    dataset,
    snapshot,
    dailyLedger,
    coachConfig,
    managementGroupId,
    nowDate
  });
  const isSameDay = coachState.lastRunDate === vnNow.dateStr;
  const shortSent = new Set(isSameDay ? coachState.personalShortLiveSentToday : []);
  const dailySent = new Set(isSameDay ? coachState.personalDailyGoalSentToday : []);
  const milestoneSent = new Set(coachState.personalMilestoneSentKeys || []);
  const messages = [];
  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    const prevKnown = nextKnownMilestones[cid];
    const prevSameMonth = prevKnown && prevKnown.month === dataset.month;
    const targetMap = mapped.find((m) => m.creatorId === cid);
    const canSendToThisIdol = coachConfig.directIdolCoachingEnabled && Boolean(targetMap && targetMap.isSafePrivateGroup && targetMap.optedIn);
    if (!wasBaselineInit && prevSameMonth && canSendToThisIdol && coachConfig.personalMilestoneCongrats && targetMap) {
      if (ev.currentTier > prevKnown.tier && ev.currentTier >= 2) {
        const mKey = `${dataset.month}_${cid}_tier${ev.currentTier}`;
        if (!milestoneSent.has(mKey)) {
          milestoneSent.add(mKey);
          messages.push({
            kind: "personal_milestone_win",
            creatorId: ev.creator.id,
            targetGroupId: targetMap.groupId,
            targetGroupName: targetMap.groupName,
            dedupKey: mKey,
            summary: `\u{1F389} Ch\xFAc m\u1EEBng @${ev.creator.id} l\xEAn B\u1EADc ${ev.currentTier} (nh\xF3m ri\xEAng)`,
            message: stripUsdStrict(
              `\u{1F389} Ch\xFAc m\u1EEBng @${ev.creator.id} v\u1EEBa ch\xEDnh th\u1EE9c chinh ph\u1EE5c m\u1ED1c B\u1EADc ${ev.currentTier} th\xE1ng n\xE0y nh\xE9! Qu\xE1 \u0111\u1EC9nh lu\xF4n \u2014 ti\u1EBFp t\u1EE5c gi\u1EEF l\u1EEDa \u0111\u1EC3 b\u1EE9t ph\xE1 ti\u1EBFp nha em! \u{1F525}\u{1F44F}`
            )
          });
        }
      } else if (ev.activityLevel > prevKnown.activityLevel && ev.activityLevel >= 1) {
        const mKey = `${dataset.month}_${cid}_act${ev.activityLevel}`;
        if (!milestoneSent.has(mKey)) {
          milestoneSent.add(mKey);
          messages.push({
            kind: "personal_milestone_win",
            creatorId: ev.creator.id,
            targetGroupId: targetMap.groupId,
            targetGroupName: targetMap.groupName,
            dedupKey: mKey,
            summary: `\u{1F389} Ch\xFAc m\u1EEBng @${ev.creator.id} \u0111\u1EA1t C\u1EA5p ${ev.activityLevel} N\u0103ng \u0111\u1ED9ng (nh\xF3m ri\xEAng)`,
            message: stripUsdStrict(
              `\u{1F389} Ch\xFAc m\u1EEBng @${ev.creator.id} v\u1EEBa ch\u1ED1t th\xE0nh c\xF4ng m\u1ED1c C\u1EA5p ${ev.activityLevel} N\u0103ng \u0111\u1ED9ng th\xE1ng n\xE0y nh\xE9! Ch\u0103m ch\u1EC9 qu\xE1 tuy\u1EC7t v\u1EDDi \u2014 gi\u1EEF \u0111\u1EC1u l\u1ECBch LIVE \u0111\u1EC3 ti\u1EBFn ti\u1EBFp m\u1ED1c m\u1EDBi nha em! \u{1F31F}\u{1F44F}`
            )
          });
        }
      }
    }
    nextKnownMilestones[cid] = {
      month: dataset.month,
      tier: prevSameMonth ? Math.max(prevKnown.tier, ev.currentTier) : ev.currentTier,
      activityLevel: prevSameMonth ? Math.max(prevKnown.activityLevel, ev.activityLevel) : ev.activityLevel
    };
    if (!canSendToThisIdol || !targetMap) continue;
    const rec = rtIndex.byId.get(cid);
    if (!rec) continue;
    const netMins = reconciled.netTodayById.get(cid)?.netMinutes ?? rec.todayLiveMinutes;
    if (coachConfig.personalShortLiveRescue && !rec.isLive && rec.lastLiveEndTs !== null && netMins >= 20 && netMins < 60 && !shortSent.has(cid)) {
      const endedAgoSec = nowSec - rec.lastLiveEndTs;
      if (endedAgoSec >= 180 && endedAgoSec <= 2 * 3600) {
        const missing = 60 - netMins;
        shortSent.add(cid);
        messages.push({
          kind: "personal_short_live",
          creatorId: ev.creator.id,
          targetGroupId: targetMap.groupId,
          targetGroupName: targetMap.groupName,
          dedupKey: cid,
          summary: `\u{1F6A8} Nh\u1EAFc ri\xEAng @${ev.creator.id} m\u1EDF b\xF9 +${missing}p (\u0111ang ${netMins}/60p)`,
          message: stripUsdStrict(
            `Ch\xE0o em @${ev.creator.id} \u{1F44B} Phi\xEAn LIVE h\xF4m nay em m\u1EDBi \u0111\u1EA1t ${netMins}/60 ph\xFAt th\xF4i \u0111\xF3 \u2014 m\u1EDF LIVE th\xEAm kho\u1EA3ng ${missing + 2} ph\xFAt n\u1EEFa tr\u01B0\u1EDBc 06:59 s\xE1ng mai \u0111\u1EC3 ch\u1ED1t tr\xF2n 1 ng\xE0y h\u1EE3p l\u1EC7 k\u1EBBo ph\xED bu\u1ED5i LIVE h\xF4m nay nh\xE9! \u{1F4AA}`
          )
        });
      }
    }
    if (allowDailyReminderNow && coachConfig.personalDailyGoalReminder && !rec.isLive && netMins < 60 && !shortSent.has(cid) && !dailySent.has(cid)) {
      const goalInfo = buildPersonalIdolGoalMessage(ev, remainingDays, netMins);
      if (goalInfo) {
        dailySent.add(cid);
        messages.push({
          kind: "personal_daily_goal",
          creatorId: ev.creator.id,
          targetGroupId: targetMap.groupId,
          targetGroupName: targetMap.groupName,
          dedupKey: cid,
          summary: `\u{1F3AF} Nh\u1EAFc m\u1EE5c ti\xEAu ng\xE0y ri\xEAng @${ev.creator.id} (${goalInfo.goalSummary})`,
          message: goalInfo.message
        });
      }
    }
  }
  return {
    messages,
    nextKnownMilestones,
    wasBaselineInit
  };
}

// src/engine/roadmapEngine.ts
function buildRoadmapForRevenueLevel(dataset, baseSummary, targetLevel, label, remainingDaysInput) {
  const tierObj = REVENUE_TIERS.find((t) => t.level === targetLevel);
  if (!tierObj) return null;
  const remainingDays = Math.max(1, remainingDaysInput);
  const elapsedDays = Math.max(1, dataset.currentDay);
  const targetAgencyDiamonds = Math.ceil(dataset.diamondBenchmark * tierObj.pct);
  const minAgencyGap = Math.max(0, targetAgencyDiamonds - baseSummary.totalDiamonds);
  const simMap = /* @__PURE__ */ new Map();
  for (const ev of baseSummary.creatorEvaluations) {
    simMap.set(ev.creator.id, { ...ev.creator, syncFromDaily: false });
  }
  const taskMap = /* @__PURE__ */ new Map();
  let allocatedDiamonds = 0;
  const addCreatorTask = (id, extraDiamonds, extraDays, extraHours, reason, multPct) => {
    const rec = simMap.get(id);
    if (!rec) return;
    rec.diamonds += extraDiamonds;
    rec.validLiveDays += extraDays;
    rec.liveHours = Math.round((rec.liveHours + extraHours) * 1e4) / 1e4;
    allocatedDiamonds += extraDiamonds;
    const prev = taskMap.get(id);
    if (prev) {
      prev.extraDiamonds += extraDiamonds;
      prev.dailyDiamonds = Math.ceil(prev.extraDiamonds / remainingDays);
      prev.extraDays += extraDays;
      prev.extraHours = Math.round((prev.extraHours + extraHours) * 1e4) / 1e4;
      prev.targetDiamonds = rec.diamonds;
      if (!prev.reason.includes(reason)) prev.reason = `${prev.reason} + ${reason}`;
    } else {
      taskMap.set(id, {
        creatorId: id,
        extraDiamonds,
        dailyDiamonds: Math.ceil(extraDiamonds / remainingDays),
        extraDays,
        extraHours: Math.round(extraHours * 1e4) / 1e4,
        reason,
        targetDiamonds: rec.diamonds,
        effectiveMultiplierPct: multPct
      });
    }
  };
  const retroCandidates = [];
  for (const ev of baseSummary.creatorEvaluations) {
    if (!ev.meetsActivityGate) continue;
    const realDailyPace = ev.creator.diamonds / elapsedDays;
    const maxRealisticDaily = Math.max(12e3, realDailyPace * 5);
    if (ev.tierStatus === "dropped" && ev.diamondsToMaintainTier > 0) {
      const gap = ev.diamondsToMaintainTier;
      const dailyNeed = gap / remainingDays;
      if (gap <= Math.max(25e3, minAgencyGap * 0.55) && gap <= minAgencyGap + 15e3 && dailyNeed <= maxRealisticDaily) {
        const targetDm = getMinDiamondsForTier(ev.creator.prevMonthTier);
        const gainUsd = floorCents(targetDm * 0.01 * 0.025);
        retroCandidates.push({
          creatorId: ev.creator.id,
          gap,
          card1GainUsd: gainUsd,
          roiPer1k: gainUsd / (gap / 1e3),
          reason: `Gi\u1EEF B\u1EADc ${ev.creator.prevMonthTier} (0% \u2192 2.5%)`,
          mult: (0.025 + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100
        });
      }
      continue;
    }
    if (ev.nextTierTargetDiamonds !== null && ev.diamondsToNextTier > 0) {
      const nextTier = ev.currentTier + 1;
      const gap = ev.diamondsToNextTier;
      if (nextTier <= ev.creator.prevMonthTier || gap > minAgencyGap + 15e3) continue;
      const eligibleMaintainUp = ev.tierStatus === "maintained" && gap <= Math.max(95e3, minAgencyGap);
      const eligibleB1Up = ev.tierStatus === "tier1_base" && ev.currentTier === 1 && ev.creator.diamonds >= 25e3 && gap <= 55e3 && gap / remainingDays <= maxRealisticDaily;
      if (eligibleMaintainUp || eligibleB1Up) {
        const newC1 = ev.nextTierTargetDiamonds * 0.01 * 0.04;
        const gainUsd = Math.max(0, floorCents(newC1 - ev.tierBonusExact));
        const jumpDesc = ev.tierRate === 0 ? "0% \u2192 4%" : "2.5% \u2192 4%";
        retroCandidates.push({
          creatorId: ev.creator.id,
          gap,
          card1GainUsd: gainUsd,
          roiPer1k: gainUsd / (gap / 1e3),
          reason: `L\xEAn B\u1EADc ${nextTier} (${jumpDesc})`,
          mult: (0.04 + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100
        });
      }
    }
  }
  retroCandidates.sort((a, b) => b.roiPer1k - a.roiPer1k || a.gap - b.gap);
  for (const cand of retroCandidates) {
    if (allocatedDiamonds >= minAgencyGap) break;
    const remaining = minAgencyGap - allocatedDiamonds;
    if (cand.gap > remaining + 25e3 && cand.roiPer1k < 1.2) continue;
    addCreatorTask(cand.creatorId, cand.gap, 0, 0, cand.reason, cand.mult);
  }
  if (allocatedDiamonds < minAgencyGap) {
    const remainingGap = () => Math.max(0, minAgencyGap - allocatedDiamonds);
    const eligibleVolumeCreators = baseSummary.creatorEvaluations.filter(
      (ev) => ev.creator.diamonds >= 4e4 && ev.meetsActivityGate && (ev.tierStatus === "upgraded" || ev.tierStatus === "maintained")
    );
    const fallbackVolumeCreators = eligibleVolumeCreators.length > 0 ? eligibleVolumeCreators : baseSummary.creatorEvaluations.filter((ev) => ev.creator.diamonds >= 2e4 && ev.meetsActivityGate);
    const highMultCreators = fallbackVolumeCreators.map((ev) => {
      const currentRec = simMap.get(ev.creator.id);
      const projectedTierRate = ev.tierStatus === "upgraded" || currentRec.diamonds >= getMinDiamondsForTier(ev.creator.prevMonthTier + 1) ? 0.04 : ev.tierStatus === "maintained" ? 0.025 : 0;
      const totalMult = (projectedTierRate + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100;
      const nextTier = ev.currentTier + 1;
      const isSafeNextTier = nextTier > ev.creator.prevMonthTier;
      const nextTierGap = isSafeNextTier && ev.nextTierTargetDiamonds !== null ? Math.max(0, ev.nextTierTargetDiamonds - currentRec.diamonds) : 0;
      return { ev, totalMult, nextTierGap };
    }).sort((a, b) => b.totalMult - a.totalMult || b.ev.creator.diamonds - a.ev.creator.diamonds);
    for (const item of highMultCreators) {
      const rem = remainingGap();
      if (rem <= 0) break;
      const curRec = simMap.get(item.ev.creator.id);
      if (taskMap.has(item.ev.creator.id) && highMultCreators.length > 2) continue;
      if (item.nextTierGap > 0 && item.nextTierGap <= rem + 15e3 && item.nextTierGap <= 11e4) {
        const pushAmt = Math.min(item.nextTierGap, rem <= item.nextTierGap ? item.nextTierGap : rem);
        addCreatorTask(
          item.ev.creator.id,
          pushAmt,
          0,
          0,
          `L\xEAn B\u1EADc ${item.ev.currentTier + 1} (h\u1EC7 s\u1ED1 cao ${item.totalMult.toFixed(1)}%)`,
          item.totalMult
        );
      } else {
        const cap = Math.min(rem, Math.max(25e3, Math.round(curRec.diamonds * 0.45)));
        if (cap > 0) {
          addCreatorTask(
            item.ev.creator.id,
            cap,
            0,
            0,
            `\u0110\xF3ng tr\xF2n m\u1ED1c ${Math.round(tierObj.pct * 100)}% (h\u1EC7 s\u1ED1 ${item.totalMult.toFixed(1)}%)`,
            item.totalMult
          );
        }
      }
    }
    const tail = remainingGap();
    if (tail > 0 && baseSummary.creatorEvaluations.length > 0) {
      const anchor = highMultCreators[0]?.ev ?? baseSummary.creatorEvaluations[0];
      const mult = (anchor.tierRate + anchor.activityRate + tierObj.rate + anchor.starMaintainRate) * 100;
      addCreatorTask(
        anchor.creator.id,
        tail,
        0,
        0,
        `B\u1ED5 sung ch\u1ED1t \u0111\u1EE7 m\u1ED1c ${Math.round(tierObj.pct * 100)}%`,
        mult
      );
    }
  }
  const pureHourTasks = [];
  for (const ev of baseSummary.creatorEvaluations) {
    if (ev.nextActivityLevel === null || ev.creator.diamonds < 1e3) continue;
    const dNeed = ev.daysToNextActivity;
    const hNeed = ev.hoursToNextActivity;
    if (dNeed <= remainingDays && hNeed / remainingDays <= 6) {
      const rec = simMap.get(ev.creator.id);
      rec.validLiveDays += dNeed;
      rec.liveHours = Math.round((rec.liveHours + hNeed + (hNeed > 0 ? 1e-3 : 0)) * 1e4) / 1e4;
      const existing = taskMap.get(ev.creator.id);
      if (existing) {
        existing.extraDays += dNeed;
        existing.extraHours = Math.round((existing.extraHours + hNeed) * 3600) / 3600;
        existing.reason += ` + L\xEAn C\u1EA5p ${ev.nextActivityLevel} N\u0103ng \u0111\u1ED9ng`;
      } else {
        pureHourTasks.push({
          creatorId: ev.creator.id,
          extraDiamonds: 0,
          dailyDiamonds: 0,
          extraDays: dNeed,
          extraHours: Math.round(hNeed * 3600) / 3600,
          reason: `L\xEAn C\u1EA5p ${ev.nextActivityLevel} N\u0103ng \u0111\u1ED9ng`,
          targetDiamonds: rec.diamonds,
          effectiveMultiplierPct: 0.5
        });
      }
    }
  }
  const projectedSummary = evaluateMonth({
    ...dataset,
    creators: Array.from(simMap.values()),
    dailyLogs: []
  });
  return {
    name: label,
    targetRevenueLevel: tierObj.level,
    targetRevenuePct: Math.round(tierObj.pct * 100),
    targetRevenueRate: tierObj.rate,
    targetAgencyDiamonds,
    totalExtraDiamonds: allocatedDiamonds,
    dailyExtraDiamonds: Math.ceil(allocatedDiamonds / remainingDays),
    projectedSummary,
    bonusGain: floorCents(projectedSummary.totalBonus - baseSummary.totalBonus),
    tasks: Array.from(taskMap.values()),
    pureHourTasks
  };
}
function buildAgencyBonusRoadmaps(dataset, baseSummary, now) {
  const summary = baseSummary ?? evaluateMonth(dataset);
  const remainingDays = now ? getRemainingDaysUtc(dataset, now) : Math.max(0, dataset.daysInMonth - dataset.currentDay);
  const curLevel = summary.revenueLevel;
  const level1Target = Math.min(7, curLevel + 1);
  const level2Target = Math.min(7, curLevel + 2);
  const level3Target = Math.min(7, curLevel + 3);
  const milestone1Safe = curLevel < 7 ? buildRoadmapForRevenueLevel(
    dataset,
    summary,
    level1Target,
    `M\u1ED1c Ch\u1EAFc Tay (C\u1EA5p ${level1Target})`,
    remainingDays
  ) : null;
  const milestone2Stretch = level2Target > level1Target && level2Target <= 7 ? buildRoadmapForRevenueLevel(
    dataset,
    summary,
    level2Target,
    `M\u1ED1c \u0110\u1ED9t Ph\xE1 (C\u1EA5p ${level2Target})`,
    remainingDays
  ) : null;
  const milestone3Max = level3Target > level2Target && level3Target <= 7 ? buildRoadmapForRevenueLevel(
    dataset,
    summary,
    level3Target,
    `M\u1ED1c Max Th\u01B0\u1EDFng (C\u1EA5p ${level3Target})`,
    remainingDays
  ) : null;
  const trapWarnings = [];
  for (const ev of summary.creatorEvaluations) {
    if (ev.creator.prevMonthTier - ev.currentTier >= 2 && ev.nextTierTargetDiamonds !== null) {
      const gapToTrap = Math.max(0, ev.nextTierTargetDiamonds - ev.creator.diamonds);
      if (gapToTrap > 0 && gapToTrap <= 25e3) {
        const nextZeroTier = ev.currentTier + 1;
        const targetMaintainDiamonds = getMinDiamondsForTier(ev.creator.prevMonthTier);
        const gapToMaintain = Math.max(0, targetMaintainDiamonds - ev.creator.diamonds);
        trapWarnings.push({
          creatorId: ev.creator.id,
          currentDiamonds: ev.creator.diamonds,
          currentTier: ev.currentTier,
          prevMonthTier: ev.creator.prevMonthTier,
          nextZeroPayoutTier: nextZeroTier,
          gapToZeroTrap: gapToTrap,
          targetMaintainDiamonds,
          gapToMaintain,
          message: `@${ev.creator.id} (B${ev.creator.prevMonthTier} \u2192 \u0111ang B${ev.currentTier}) ch\u1EC9 c\xE1ch B${nextZeroTier} \u0111\xFAng ${gapToTrap.toLocaleString("vi-VN")} KC! Tr\xE1nh ch\u1EA1m B${nextZeroTier} r\u1ED3i d\u1EEBng (v\u1EABn 0% Qu\u1EF9 1 & l\xE0m t\u0103ng n\u1EC1n th\xE1ng sau) \u2014 HO\u1EB6C \u0111\u1EA9y h\u1EB3n +${gapToMaintain.toLocaleString("vi-VN")} KC l\xEAn B${ev.creator.prevMonthTier} (2.5%), HO\u1EB6C gi\u1EEF d\u01B0\u1EDBi m\u1ED1c B${nextZeroTier} \u0111\u1EC3 th\xE1ng sau nh\u1EA3y 4%!`
        });
      }
    }
  }
  return {
    currentBonus: summary.totalBonus,
    currentDiamonds: summary.totalDiamonds,
    remainingDays,
    milestone1Safe,
    milestone2Stretch,
    milestone3Max,
    trapWarnings
  };
}

// src/engine/reportBuilder.ts
function computeDailyLiveRecommendation(daysNeeded, hoursNeeded, effectiveRemDays) {
  const singleSession = daysNeeded <= 1 && hoursNeeded <= 2;
  const minValidDayHours = daysNeeded > 0 ? 1 : 0;
  if (singleSession) {
    const hrs = Math.max(minValidDayHours, hoursNeeded);
    return {
      targetHours: hrs,
      singleSession: true,
      label: `\u2265 ${formatHoursCeil(hrs)} h\xF4m nay (ch\u1ED1t 1 bu\u1ED5i)`
    };
  }
  const perDay = Math.max(minValidDayHours, hoursNeeded / Math.max(1, effectiveRemDays));
  return {
    targetHours: perDay,
    singleSession: false,
    label: `\u2265 ${formatHoursCeil(perDay)}/ng\xE0y`
  };
}
function getVnTimeParts(now = /* @__PURE__ */ new Date()) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
  const parts = formatter.formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour") === "24" ? "00" : get("hour");
  const minute = get("minute");
  const second = get("second");
  const hNum = parseInt(hour, 10) || 0;
  const mNum = parseInt(minute, 10) || 0;
  return {
    dateStr: `${year}-${month}-${day}`,
    displayDate: `${day}/${month}/${year}`,
    timeStr: `${hour}:${minute}`,
    fullTimeStr: `${hour}:${minute}:${second}`,
    monthKey: `${year}-${month}`,
    dayOfMonth: parseInt(day, 10) || 1,
    minutesSinceMidnight: hNum * 60 + mNum
  };
}
function getDefaultZaloConfig() {
  return {
    enabled: true,
    scheduleTime: "08:00",
    timezone: "Asia/Ho_Chi_Minh",
    zaloGatewayUrl: "http://127.0.0.1:5055",
    zaloGatewayAuthHeader: "X-Internal-Token",
    companyId: "comp_default",
    targetGroupId: "",
    targetGroupName: "",
    reportMonth: "auto",
    includeHealth: true,
    includeAlerts: true,
    includeOpportunities: true,
    includeTopYesterday: true,
    includeActionChecklist: true,
    autoMonthlyWrapOnDay1: true,
    eveningLiveReminderEnabled: true,
    eveningLiveReminderTime: "19:00",
    dashboardUrl: ""
  };
}
function buildZaloGatewayAuthHeaders(authHeader, token) {
  const cleanToken = String(token || "").trim();
  if (!cleanToken) return {};
  const rawHeader = String(authHeader || "X-Internal-Token").trim();
  const lower = rawHeader.toLowerCase();
  if (lower === "authorization-bearer" || lower === "authorization" || lower === "bearer") {
    const val = /^bearer\s+/i.test(cleanToken) ? cleanToken : `Bearer ${cleanToken}`;
    return { Authorization: val };
  }
  const safeHeaderName = /^[A-Za-z0-9-]+$/.test(rawHeader) ? rawHeader : "X-Internal-Token";
  return { [safeHeaderName]: cleanToken };
}
function maskSecretToken(token) {
  const clean = String(token || "").trim();
  if (!clean) return "";
  if (clean.length <= 4) return "\u2022\u2022\u2022\u2022";
  return `\u2022\u2022\u2022\u2022${clean.slice(-4)}`;
}
function selectTargetDataset(datasets, reportMonth, vnNow, isDay1Wrap = false) {
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  let idx = -1;
  if (reportMonth !== "auto") {
    idx = sorted.findIndex((d) => d.month === reportMonth);
  }
  if (idx === -1 && isDay1Wrap) {
    const [yStr, mStr] = vnNow.monthKey.split("-");
    let py = parseInt(yStr, 10) || 2026;
    let pm = (parseInt(mStr, 10) || 1) - 1;
    if (pm < 1) {
      pm = 12;
      py -= 1;
    }
    const prevKey = `${py}-${String(pm).padStart(2, "0")}`;
    idx = sorted.findIndex((d) => d.month === prevKey);
  }
  if (idx === -1) {
    const exactIdx = sorted.findIndex((d) => d.month === vnNow.monthKey);
    if (exactIdx !== -1) {
      const exactHasActivity = sorted[exactIdx].creators.some((c) => c.diamonds > 0 || c.liveHours > 0) || sorted[exactIdx].dailyLogs.length > 0;
      if (exactHasActivity || vnNow.dayOfMonth >= 2) {
        idx = exactIdx;
      }
    }
  }
  if (idx === -1) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i].creators.some((c) => c.diamonds > 0) || sorted[i].dailyLogs.length > 0) {
        idx = i;
        break;
      }
    }
  }
  if (idx === -1) idx = sorted.length - 1;
  return {
    current: sorted[idx],
    previous: idx > 0 ? sorted[idx - 1] : null
  };
}
function buildZaloReportMessage(datasets, config, options) {
  const nowDate = options?.now ?? /* @__PURE__ */ new Date();
  const vnNow = getVnTimeParts(nowDate);
  if (options?.forceReportType === "evening_live") {
    const { current: current2 } = selectTargetDataset(datasets, config.reportMonth, vnNow, false);
    const msg = buildEveningLiveReminderMessage(
      current2,
      config,
      vnNow,
      nowDate,
      options?.realtimeSnapshot,
      options?.realtimeDailyLedger
    );
    return {
      reportType: "evening_live",
      datasetMonth: current2.month,
      message: msg,
      messages: [msg]
    };
  }
  const isDay1Wrap = options?.forceReportType === "monthly_wrap" || options?.forceReportType !== "daily" && config.autoMonthlyWrapOnDay1 && vnNow.dayOfMonth === 1;
  const { current, previous } = selectTargetDataset(datasets, config.reportMonth, vnNow, isDay1Wrap);
  if (isDay1Wrap) {
    const msg = buildMonthlyWrapMessage(current, previous, config, vnNow);
    return {
      reportType: "monthly_wrap",
      datasetMonth: current.month,
      message: msg,
      messages: [msg]
    };
  }
  const messages = buildDailyBriefingMessages(
    current,
    previous,
    config,
    vnNow,
    nowDate,
    options?.watchdogSummary,
    options?.trialStuckUsernames,
    options?.realtimeSnapshot,
    options?.realtimeDailyLedger
  );
  return {
    reportType: "daily",
    datasetMonth: current.month,
    message: messages.map((m, i) => messages.length > 1 ? `\u2500\u2500 [TIN NH\u1EAEN ${i + 1}/${messages.length}] \u2500\u2500
${m}` : m).join("\n\n"),
    messages
  };
}
function buildDailyBriefingMessages(rawDataset, prevDataset, config, vnNow, nowDate, watchdogSummary, trialStuckUsernames, realtimeSnapshot, realtimeDailyLedger) {
  const rawSummary = evaluateMonth(rawDataset);
  const rtIndex = indexRealtimeRecords(realtimeSnapshot, 60 * 6e4, nowDate.getTime());
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(rawDataset, rtIndex.byId, {
    nowDate,
    dailyLedger: realtimeDailyLedger,
    fetchedAtVn: realtimeSnapshot?.fetchedAtVn
  }) : null;
  const dataset = reconciled ? reconciled.dataset : rawDataset;
  const summary = evaluateMonth(dataset);
  const prevSummary = prevDataset ? evaluateMonth(prevDataset) : null;
  const remainingDays = getRemainingDaysUtc(dataset, nowDate);
  const effectiveRemDays = Math.max(1, remainingDays);
  const rtDeltaKc = reconciled ? Math.max(0, summary.totalDiamonds - rawSummary.totalDiamonds) : 0;
  const rtDeltaUsd = reconciled ? Math.max(0, floorCents(summary.totalBonus - rawSummary.totalBonus)) : 0;
  const rtBannerLine = reconciled ? rtDeltaKc > 0 ? `\u26A1 \u0110\u1ED1i chi\u1EBFu Realtime 8080 (${realtimeSnapshot?.fetchedAtVn || vnNow.timeStr}): Backstage ${formatDiamonds(rawSummary.totalDiamonds)} + b\xF9 +${formatDiamonds(rtDeltaKc)} KC ch\u01B0a ch\u1ED1t = ${formatDiamonds(summary.totalDiamonds)} KC${rtDeltaUsd > 0 ? ` (+${formatUsd(rtDeltaUsd)})` : ""}` : `\u26A1 ${reconciled.meta.summaryLine}` : null;
  const avgDailyDiamonds = Math.round(summary.totalDiamonds / Math.max(1, dataset.currentDay));
  const pkSharePct = summary.totalDiamonds > 0 ? summary.totalBattleDiamonds / summary.totalDiamonds * 100 : 0;
  const momPct = prevSummary && prevSummary.totalDiamonds > 0 ? (summary.totalDiamonds - prevSummary.totalDiamonds) / prevSummary.totalDiamonds * 100 : null;
  const shortMonth = `T${parseInt(dataset.month.split("-")[1] || "1", 10)}/${dataset.month.split("-")[0]}`;
  const m1 = [];
  m1.push(`\u{1F4CA} PH\xC2N T\xCDCH 3 QU\u1EF8 KPI & NH\u1EAEC IDOL`);
  m1.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F0 ${config.scheduleTime}`);
  m1.push(`\u{1F3E2} ${dataset.agencyName} (${shortMonth}) \xB7 Ng\xE0y ${dataset.currentDay}/${dataset.daysInMonth} (c\xF2n ${remainingDays}d)`);
  if (dataset.lastUpdated) {
    m1.push(`\u{1F504} D\u1EEF li\u1EC7u Backstage: ${dataset.lastUpdated}`);
  }
  if (rtBannerLine) {
    m1.push(rtBannerLine);
  }
  m1.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (config.includeHealth) {
    m1.push("");
    m1.push(`\u{1F4B0} T\u1ED4NG TH\u01AF\u1EDENG T\u1EA0M T\xCDNH: ${formatUsd(summary.totalBonus)} (${summary.effectiveAgencyRatePct.toFixed(2)}%)`);
    m1.push(
      `\u{1F48E} Kim c\u01B0\u01A1ng: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}%)${momPct !== null ? ` \xB7 MoM ${momPct >= 0 ? "+" : ""}${momPct.toFixed(1)}%` : ""}`
    );
    m1.push(
      `\u{1F465} \u0110\u1ED9i ng\u0169: ${summary.diamondGeneratingCount}/${summary.totalEligibleCreators} c\xF3 KC (${summary.activeCreatorsCount} ho\u1EA1t \u0111\u1ED9ng) \xB7 LIVE: ${summary.validLiveRatePct.toFixed(2)}%`
    );
  }
  m1.push("");
  m1.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
  m1.push(`\u{1F3C6} 1. TH\u01AF\u1EDENG KH\xCDCH L\u1EC6 T\u0102NG B\u1EACC: ${formatUsd(summary.card1TierBonus)}`);
  m1.push(
    `\u2022 \u0110\u1EA1t th\u01B0\u1EDFng: ${summary.tierCounts.upgraded} t\u0103ng b\u1EADc (4%) \xB7 ${summary.tierCounts.maintained} duy tr\xEC c\xF3 th\u01B0\u1EDFng (2.5%)`
  );
  m1.push(`\u2022 \u0110K ho\u1EA1t \u0111\u1ED9ng: \u2265 ${TIER_MIN_VALID_DAYS} ng\xE0y & \u2265 ${TIER_MIN_LIVE_HOURS} gi\u1EDD (t\xEDnh t\u1EF7 l\u1EC7 v\u1EDBi Idol m\u1EDBi)`);
  const tierReminders = [];
  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    if (c.diamonds < 5e3 && c.prevMonthTier <= 1) continue;
    if (ev.tierStatus === "dropped" || ev.tierStatus === "ineligible_activity") {
      const targetDm = getMinDiamondsForTier(c.prevMonthTier);
      const gapDm = Math.max(0, targetDm - c.diamonds);
      const dailyDm = Math.ceil(gapDm / effectiveRemDays);
      const gain = floorCents(targetDm * DIAMOND_TO_USD * 0.025);
      const gateMiss = [];
      if (c.validLiveDays < ev.requiredTierDays) gateMiss.push(`+${ev.requiredTierDays - c.validLiveDays}d`);
      if (c.liveHours < ev.requiredTierHours - 1e-6) {
        gateMiss.push(`+${formatHoursCeil(ev.requiredTierHours - c.liveHours)}`);
      }
      const gateStr = gateMiss.length > 0 ? ` \xB7 \u26A0\uFE0F Thi\u1EBFu \u0110K ho\u1EA1t \u0111\u1ED9ng: ${gateMiss.join(" & ")}` : ` \xB7 \u0110\u1EE7 \u0110K (${c.validLiveDays}d/${formatHours(c.liveHours)})`;
      tierReminders.push({
        priority: gapDm <= 2e4 ? 1 : gapDm <= 6e4 ? 3 : 5,
        text: [
          `  \u25B8 @${c.id} (B${c.prevMonthTier} \u2192 t\u1EE5t B${ev.currentTier}): ${formatDiamonds(c.diamonds)}/${formatDiamonds(targetDm)}`,
          `    \u2192 Nh\u1EAFc \u0111\u1EA9y +${formatDiamonds(gapDm)} KC (~${formatDiamonds(dailyDm)}/ng\xE0y) gi\u1EEF B${c.prevMonthTier} (+${formatUsd(gain)})${gateStr}`
        ]
      });
    } else if (ev.nextTierTargetDiamonds !== null && ev.diamondsToNextTier > 0 && ev.diamondsToNextTier <= 115e3 && ev.currentTier + 1 > c.prevMonthTier) {
      const nextT = ev.currentTier + 1;
      const dailyDm = Math.ceil(ev.diamondsToNextTier / effectiveRemDays);
      const newCard1 = ev.nextTierTargetDiamonds * DIAMOND_TO_USD * 0.04;
      const gain = floorCents(newCard1 - ev.tierBonusExact);
      const rateJump = ev.tierRate === 0 ? "0% \u2192 4%" : ev.tierRate < 0.04 ? "2.5% \u2192 4%" : "gi\u1EEF 4%";
      tierReminders.push({
        priority: ev.tierRate === 0.025 ? 2 : ev.tierRate === 0.04 ? 4 : 6,
        text: [
          `  \u25B8 @${c.id} (B${ev.currentTier} \u2192 B${nextT}): ${formatDiamonds(c.diamonds)}/${formatDiamonds(ev.nextTierTargetDiamonds)}`,
          `    \u2192 Nh\u1EAFc \u0111\u1EA9y +${formatDiamonds(ev.diamondsToNextTier)} KC (~${formatDiamonds(dailyDm)}/ng\xE0y) l\xEAn B${nextT} (${rateJump}, +${formatUsd(gain)})`
        ]
      });
    }
  }
  tierReminders.sort((a, b) => a.priority - b.priority);
  if (tierReminders.length > 0) {
    m1.push(`\u{1F4CC} Idol c\u1EA7n nh\u1EAFc T\u0103ng/Gi\u1EEF b\u1EADc h\xF4m nay:`);
    tierReminders.slice(0, 6).forEach((item) => item.text.forEach((l) => m1.push(l)));
  }
  const activeTierCount = summary.creatorEvaluations.filter((e) => e.activityLevel > 0).length;
  const maxedCreators = summary.creatorEvaluations.filter((e) => e.activityLevel === 5).map((e) => `@${e.creator.id}`);
  m1.push("");
  m1.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
  m1.push(`\u23F1\uFE0F 2. TH\u01AF\u1EDENG KH\xCDCH L\u1EC6 N\u0102NG \u0110\u1ED8NG: ${formatUsd(summary.card2ActivityBonus)}`);
  m1.push(
    `\u2022 ${activeTierCount} Idol \u0111\u1EA1t C\u1EA5p 1\u20135${maxedCreators.length > 0 ? ` | Max C\u1EA5p 5: ${maxedCreators.join(", ")}` : ""}`
  );
  const activityReminders = summary.creatorEvaluations.filter((ev) => ev.nextActivityLevel !== null && ev.creator.diamonds >= 1e3).map((ev) => {
    const nextTh = ev.proratedActivityThresholds.find((t) => t.level === ev.nextActivityLevel);
    const rateDelta = nextTh ? nextTh.rate - ev.activityRate : 5e-3;
    const gain = floorCents(ev.creator.diamonds * DIAMOND_TO_USD * rateDelta);
    const rec = computeDailyLiveRecommendation(
      ev.daysToNextActivity,
      ev.hoursToNextActivity,
      effectiveRemDays
    );
    const doable = ev.daysToNextActivity <= remainingDays && rec.targetHours <= 7;
    const tight = rec.targetHours > 6;
    return { ev, nextTh, gain, rec, doable, tight };
  }).filter((x) => x.doable || x.ev.creator.diamonds >= 1e4).sort((a, b) => b.gain - a.gain);
  if (activityReminders.length > 0) {
    m1.push(`\u{1F4CC} Idol c\u1EA7n nh\u1EAFc Ng\xE0y & Gi\u1EDD LIVE h\xF4m nay (0 c\u1EA7n KC):`);
    activityReminders.slice(0, 8).forEach(({ ev, gain, rec, doable, tight }) => {
      const c = ev.creator;
      const prorateTag = c.eligibleDays < dataset.daysInMonth ? ` (${c.eligibleDays}d \u0110K)` : "";
      const needParts = [
        ev.daysToNextActivity > 0 ? `+${ev.daysToNextActivity} ng\xE0y` : "\u0110\u1EE7 ng\xE0y",
        ev.hoursToNextActivity > 0 ? `+${formatHoursCeil(ev.hoursToNextActivity)}` : "\u0110\u1EE7 gi\u1EDD"
      ];
      const todayNote = ev.hoursToNextActivity > 0 || ev.daysToNextActivity > 0 ? ` \xB7 ${rec.label}` : "";
      m1.push(
        `  \u25B8 @${c.id}${prorateTag}: C\u1EA5p ${ev.activityLevel} \u2192 ${ev.nextActivityLevel} (+${formatUsd(gain)})`
      );
      m1.push(
        `    \u2192 Hi\u1EC7n ${c.validLiveDays}d/${formatHours(c.liveHours)} | C\u1EA7n: ${needParts.join(" & ")}${todayNote}${!doable || tight ? " \u26A0\uFE0F G\u1EA5p" : ""}`
      );
    });
  }
  m1.push("");
  m1.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
  m1.push(`\u{1F4C8} 3. GIA T\u0102NG DOANH THU: ${formatUsd(summary.card3RevenueBonus)}`);
  m1.push(
    `\u2022 Hi\u1EC7n \u0111\u1EA1t: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}% \u2014 C\u1EA5p ${summary.revenueLevel}: ${(summary.revenueRate * 100).toFixed(0)}%)`
  );
  m1.push(
    `\u2022 T\u1ED1c \u0111\u1ED9 TB: ${formatDiamonds(avgDailyDiamonds)}/ng\xE0y \xB7 T\u1EF7 tr\u1ECDng PK: ${pkSharePct.toFixed(1)}%`
  );
  const upcomingRevTiers = REVENUE_TIERS.filter((t) => t.level > summary.revenueLevel).slice(0, 3);
  upcomingRevTiers.forEach((t) => {
    const targetDm = Math.ceil(dataset.diamondBenchmark * t.pct);
    const gap = Math.max(0, targetDm - summary.totalDiamonds);
    const dailyNeed = Math.ceil(gap / effectiveRemDays);
    const newCard3Exact = targetDm * DIAMOND_TO_USD * t.rate;
    const card3Jump = floorCents(newCard3Exact - summary.card3Exact);
    m1.push(
      `  \u25B8 C\u1EA5p ${t.level} (${Math.round(t.pct * 100)}% \u2192 ${(t.rate * 100).toFixed(0)}%): thi\u1EBFu ${formatDiamonds(gap)} KC (~${formatDiamonds(dailyNeed)}/ng\xE0y) \u2192 Qu\u1EF9 3 +${formatUsd(card3Jump)}`
    );
  });
  const starMaintList = summary.creatorEvaluations.filter((e) => e.creator.starMaintainEligible);
  const starBreakZero = summary.creatorEvaluations.filter(
    (e) => e.creator.starBreakthroughEligible && e.creator.starDays === 0
  ).length;
  m1.push("");
  m1.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
  m1.push(`\u2B50 4. NG\xD4I SAO (${formatUsd(summary.card4StarMaintainBonus)}) & \u0110I\u1EC2M N\xD3NG`);
  if (starMaintList.length > 0) {
    const starText = starMaintList.map((e) => `@${e.creator.id} (${e.creator.starDays}/20d${e.creator.starDays >= 20 ? "\u2705" : "\u26A0\uFE0F"})`).join(", ");
    m1.push(`\u2022 Duy tr\xEC Ng\xF4i sao: ${starText}`);
  }
  if (starBreakZero > 0) {
    m1.push(`\u2022 Qu\u1EF9 5\u20137 ($0): ${starBreakZero} Idol \u1EDF 0/20d (c\u1EA7n \u22655d/tu\u1EA7n & phi\xEAn \u226525p)`);
  }
  m1.push(`\u2022 T\u1EADp trung r\u1EE7i ro: Top 4 g\xE1nh ${summary.top4DiamondSharePct.toFixed(1)}% KC (${summary.zeroDiamondCount} Idol 0 KC)`);
  const realDailyLogs = dataset.dailyLogs.filter((l) => !l.isEstimated);
  if (config.includeTopYesterday && realDailyLogs.length > 0) {
    const latestDate = realDailyLogs.reduce((max, l) => l.date > max ? l.date : max, "");
    const latestLogs = latestDate ? realDailyLogs.filter((l) => l.date === latestDate && (l.diamonds > 0 || l.liveHours > 0)).sort((a, b) => b.diamonds - a.diamonds) : [];
    if (latestLogs.length > 0) {
      const shortDate = `${latestDate.slice(8, 10)}/${latestDate.slice(5, 7)}`;
      const topStr = latestLogs.slice(0, 3).map((l, i) => `${i === 0 ? "\u{1F947}" : i === 1 ? "\u{1F948}" : "\u{1F949}"}@${l.creatorId} (${formatDiamonds(l.diamonds)})`).join(" \xB7 ");
      m1.push(`\u2022 Top ng\xE0y ${shortDate}: ${topStr}`);
    }
  }
  if (watchdogSummary && (watchdogSummary.healthScore !== null || watchdogSummary.unreadTotal > 0)) {
    m1.push(
      `\u2022 \u{1F6E1}\uFE0F Tu\xE2n th\u1EE7: ${watchdogSummary.healthScore ?? "N/A"}/100 \xB7 Vi ph\u1EA1m m\u1EDF KN: ${watchdogSummary.openAppealsCount} \xB7 Chu\xF4ng m\u1EDBi: ${watchdogSummary.unreadTotal}`
    );
  }
  m1.push("");
  m1.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (config.dashboardUrl.trim()) {
    m1.push(`\u{1F310} Web KPI: ${config.dashboardUrl.trim()}`);
  }
  m1.push(`\u{1F916} TikTok LIVE KPI Studio`);
  const outputMessages = [m1.join("\n").trim()];
  const sharedRoadmaps = buildAgencyBonusRoadmaps(dataset, summary, nowDate);
  if (config.includeOpportunities) {
    const m1Tier = sharedRoadmaps.milestone1Safe;
    const m2Tier = sharedRoadmaps.milestone2Stretch;
    const m3Tier = sharedRoadmaps.milestone3Max;
    const showM3 = Boolean(m3Tier && m3Tier.dailyExtraDiamonds <= 65e3);
    const headlineTarget = m2Tier ? `${formatUsd(m2Tier.projectedSummary.totalBonus)}` : m1Tier ? `${formatUsd(m1Tier.projectedSummary.totalBonus)}` : formatUsd(summary.totalBonus);
    const m2 = [];
    m2.push(`\u{1F3AF} L\u1ED8 TR\xCCNH CH\u1ED0T ${headlineTarget} TH\u01AF\u1EDENG${showM3 && m3Tier ? ` (MAX ${formatUsd(m3Tier.projectedSummary.totalBonus)})` : ""}`);
    m2.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F3 C\xF2n ${remainingDays} ng\xE0y ch\u1ED1t UTC+0`);
    m2.push(`\u{1F4CD} Hi\u1EC7n t\u1EA1i: ${formatUsd(summary.totalBonus)} (C\u1EA5p ${summary.revenueLevel} - ${(summary.revenueRate * 100).toFixed(0)}% \xB7 ${formatDiamonds(summary.totalDiamonds)} KC)`);
    if (rtBannerLine) {
      m2.push(rtBannerLine);
    }
    m2.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
    if (sharedRoadmaps.trapWarnings.length > 0) {
      m2.push("");
      m2.push(`\u26A0\uFE0F C\u1EA2NH B\xC1O B\u1EAAY T\u1EE4T B\u1EACC (TR\xC1NH M\u1EA4T OAN TH\u01AF\u1EDENG):`);
      sharedRoadmaps.trapWarnings.slice(0, 2).forEach((w) => {
        m2.push(`\u2022 ${w.message}`);
      });
    }
    if (!m1Tier && !m2Tier) {
      m2.push("");
      m2.push(`\u{1F3C6} \u0110\u1EA1i l\xFD \u0111\xE3 \u0111\u1EA1t m\u1ED1c cao nh\u1EA5t C\u1EA5p 7 (15%) \u2014 ti\u1EBFp t\u1EE5c \u0111\u1EA9y doanh s\u1ED1 t\u1ED1i \u0111a!`);
    } else {
      if (m1Tier) {
        m2.push("");
        m2.push(`\u2705 M\u1ED0C 1 (CH\u1EAEC TAY): ${formatUsd(m1Tier.projectedSummary.totalBonus)} (+${formatUsd(m1Tier.bonusGain)})`);
        m2.push(
          `M\u1EDF C\u1EA5p ${m1Tier.targetRevenueLevel} (${m1Tier.targetRevenuePct}% = ${formatDiamonds(m1Tier.targetAgencyDiamonds)} \xB7 ${(m1Tier.targetRevenueRate * 100).toFixed(0)}%)`
        );
        m2.push(
          `C\u1EA7n t\u1ED5ng: +${formatDiamonds(m1Tier.totalExtraDiamonds)} KC (~${formatDiamonds(m1Tier.dailyExtraDiamonds)}/ng\xE0y)`
        );
        m1Tier.tasks.forEach((t, idx) => {
          const timeSuffix = t.extraDays > 0 || t.extraHours > 0 ? ` + LIVE ${t.extraDays > 0 ? `${t.extraDays}d & ` : ""}${formatHoursCeil(t.extraHours)}` : "";
          m2.push("");
          m2.push(`${idx + 1}. @${t.creatorId} \u2192 +${formatDiamonds(t.extraDiamonds)} KC (${formatDiamonds(t.dailyDiamonds)}/ng\xE0y)`);
          m2.push(`   \u25B8 ${t.reason}${timeSuffix}`);
        });
      }
      if (m2Tier) {
        const m1Ids = new Set((m1Tier?.tasks ?? []).map((t) => t.creatorId));
        const extraTasks = m2Tier.tasks.filter((t) => !m1Ids.has(t.creatorId));
        const expandedTasks = m2Tier.tasks.filter((t) => {
          const prev = m1Tier?.tasks.find((p) => p.creatorId === t.creatorId);
          return prev && t.extraDiamonds > prev.extraDiamonds;
        });
        const additionalWork = [...extraTasks, ...expandedTasks];
        m2.push("");
        m2.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
        m2.push(`\u{1F680} M\u1ED0C 2 (CHINH PH\u1EE4C ${formatUsd(m2Tier.projectedSummary.totalBonus)}): +${formatUsd(m2Tier.bonusGain)}`);
        m2.push(
          `M\u1EDF C\u1EA5p ${m2Tier.targetRevenueLevel} (${m2Tier.targetRevenuePct}% = ${formatDiamonds(m2Tier.targetAgencyDiamonds)} \xB7 ${(m2Tier.targetRevenueRate * 100).toFixed(0)}%)`
        );
        m2.push(
          `C\u1EA7n t\u1ED5ng: +${formatDiamonds(m2Tier.totalExtraDiamonds)} KC (~${formatDiamonds(m2Tier.dailyExtraDiamonds)}/ng\xE0y)`
        );
        m2.push("");
        m2.push(`\u{1F4CC} L\xE0m \u0111\u1EE7 M\u1ED1c 1 + \u0111\u1EA9y th\xEAm:`);
        additionalWork.forEach((t, idx) => {
          const stepNo = (m1Tier?.tasks.length ?? 0) + idx + 1;
          const timeSuffix = t.extraDays > 0 || t.extraHours > 0 ? ` + LIVE ${t.extraDays > 0 ? `${t.extraDays}d & ` : ""}${formatHoursCeil(t.extraHours)}` : "";
          m2.push(`${stepNo}. @${t.creatorId} \u2192 +${formatDiamonds(t.extraDiamonds)} KC (${formatDiamonds(t.dailyDiamonds)}/ng\xE0y)`);
          m2.push(`   \u25B8 ${t.reason}${timeSuffix}`);
        });
        if (m2Tier.pureHourTasks.length > 0) {
          m2.push("");
          m2.push(`\u23F1\uFE0F Kh\xF3a th\xEAm gi\u1EDD LIVE (0 c\u1EA7n KC \u2014 ti\u1EC1n mi\u1EC5n ph\xED Qu\u1EF9 2):`);
          m2Tier.pureHourTasks.slice(0, 6).forEach((t) => {
            const parts = [
              t.extraDays > 0 ? `+${t.extraDays}d` : "",
              t.extraHours > 0 ? `+${formatHoursCeil(t.extraHours)}` : ""
            ].filter(Boolean);
            m2.push(`  \u2022 @${t.creatorId}: ${parts.join(" & ")} (${t.reason})`);
          });
        }
        const ps = m2Tier.projectedSummary;
        m2.push("");
        m2.push(`\u{1F4B0} C\u01A1 c\u1EA5u th\u01B0\u1EDFng khi ch\u1EA1m ${formatUsd(ps.totalBonus)}:`);
        m2.push(`  \u25B8 T\u0103ng b\u1EADc: ${formatUsd(ps.card1TierBonus)} (+${formatUsd(floorCents(ps.card1TierBonus - summary.card1TierBonus))})`);
        m2.push(`  \u25B8 N\u0103ng \u0111\u1ED9ng: ${formatUsd(ps.card2ActivityBonus)} (+${formatUsd(floorCents(ps.card2ActivityBonus - summary.card2ActivityBonus))})`);
        m2.push(`  \u25B8 Doanh thu (${(ps.revenueRate * 100).toFixed(0)}%): ${formatUsd(ps.card3RevenueBonus)} (+${formatUsd(floorCents(ps.card3RevenueBonus - summary.card3RevenueBonus))})`);
        m2.push(`  \u25B8 Ng\xF4i sao: ${formatUsd(ps.card4StarMaintainBonus)} (+${formatUsd(floorCents(ps.card4StarMaintainBonus - summary.card4StarMaintainBonus))})`);
      }
      if (showM3 && m3Tier) {
        m2.push("");
        m2.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
        m2.push(`\u{1F3C6} M\u1ED0C 3 (MAX TH\u01AF\u1EDENG ${formatUsd(m3Tier.projectedSummary.totalBonus)}): +${formatUsd(m3Tier.bonusGain)}`);
        m2.push(
          `M\u1EDF C\u1EA5p ${m3Tier.targetRevenueLevel} (${m3Tier.targetRevenuePct}% = ${formatDiamonds(m3Tier.targetAgencyDiamonds)} \xB7 ${(m3Tier.targetRevenueRate * 100).toFixed(0)}%) \xB7 C\u1EA7n +${formatDiamonds(m3Tier.totalExtraDiamonds)} KC (~${formatDiamonds(m3Tier.dailyExtraDiamonds)}/ng\xE0y)`
        );
        m3Tier.tasks.slice(0, 4).forEach((t) => {
          m2.push(`  \u25B8 @${t.creatorId}: +${formatDiamonds(t.extraDiamonds)} KC (${t.reason})`);
        });
      }
    }
    if (dataset.daysInMonth - dataset.currentDay <= 9) {
      const keepVsBounce = buildTierKeepVsBounceAnalysis(dataset, nowDate);
      if (keepVsBounce.length > 0) {
        m2.push("");
        m2.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
        m2.push(`\u2696\uFE0F CHI\u1EBEN THU\u1EACT CU\u1ED0I TH\xC1NG (K\xC9O GI\u1EEE B\u1EACC HAY BU\xD4NG B\xC0N \u0110\u1EA0P 4%):`);
        keepVsBounce.slice(0, 3).forEach((item) => {
          m2.push(`\u2022 @${item.creatorId} (B${item.prevMonthTier} \u2192 B${item.currentTier}): ${item.verdictLabel}`);
          m2.push(`  \u2192 ${item.rationale}`);
        });
      }
    }
    if (trialStuckUsernames && trialStuckUsernames.length > 0) {
      m2.push("");
      m2.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
      m2.push(`\u{1F198} \u1EE8NG VI\xCAN K\u1EB8T TH\u1EEC TH\xC1CH LIVE (${trialStuckUsernames.length} b\u1EA1n \u0111\xE3 \u0111\u1ED3ng \xFD v\xE0o team):`);
      m2.push(
        `\u2022 ${trialStuckUsernames.slice(0, 8).map((u) => `@${u.replace(/^@/, "")}`).join(", ")}`
      );
      m2.push(`  \u2192 Nh\u1EAFn/g\u1ECDi h\u01B0\u1EDBng d\u1EABn m\u1EDF LIVE th\u1EED 10\u201330p \u0111\u1EC3 TikTok duy\u1EC7t v\xE0o team ngay!`);
    }
    m2.push("");
    m2.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
    m2.push(`\u{1F4CC} Ghim ri\xEAng \u0111\u1EC3 giao KPI t\u1EEBng Idol h\xF4m nay!`);
    outputMessages.push(m2.join("\n").trim());
  }
  if (config.includeActionChecklist) {
    const m1Tier = sharedRoadmaps.milestone1Safe;
    const m2Tier = sharedRoadmaps.milestone2Stretch;
    const utcTodayStr = `${nowDate.getUTCFullYear()}-${String(nowDate.getUTCMonth() + 1).padStart(2, "0")}-${String(nowDate.getUTCDate()).padStart(2, "0")}`;
    const snapMap = dataset.syncSnapshots ?? {};
    const completedSnapDates = Object.keys(snapMap).filter((d) => d < utcTodayStr).sort();
    const absentTopCreators = [];
    if (completedSnapDates.length >= 3) {
      const d0 = snapMap[completedSnapDates[completedSnapDates.length - 3]];
      const d1 = snapMap[completedSnapDates[completedSnapDates.length - 2]];
      const d2 = snapMap[completedSnapDates[completedSnapDates.length - 1]];
      for (const ev of summary.creatorEvaluations) {
        if (ev.creator.diamonds < 3e4) continue;
        if (dataset.currentDay - ev.creator.validLiveDays < 2) continue;
        const key = ev.creator.id.toLowerCase();
        const s0 = d0?.[key];
        const s1 = d1?.[key];
        const s2 = d2?.[key];
        if (!s0 || !s1 || !s2) continue;
        const noChangeDay1 = s1.diamonds <= s0.diamonds && s1.liveHours <= s0.liveHours && s1.validLiveDays <= s0.validLiveDays;
        const noChangeDay2 = s2.diamonds <= s1.diamonds && s2.liveHours <= s1.liveHours && s2.validLiveDays <= s1.validLiveDays;
        if (noChangeDay1 && noChangeDay2) {
          absentTopCreators.push(ev.creator.id);
        }
      }
    }
    const m3 = [];
    let taskNo = 1;
    m3.push(`\u{1F4CB} VI\u1EC6C QUAN TR\u1ECCNG C\u1EA6N L\xC0M NGAY H\xD4M NAY`);
    m3.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F3 C\xF2n ${remainingDays} ng\xE0y ch\u1ED1t th\xE1ng`);
    m3.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
    m3.push("");
    m3.push(`\u{1F534} \u01AFU TI\xCAN S\u1ED0 1 \u2014 CH\u1ED0T B\u1EACC & K\xC8O PK`);
    if (watchdogSummary && watchdogSummary.openAppealsCount > 0) {
      m3.push(`[ ] ${taskNo++}. \u{1F6A8} X\u1EED l\xFD G\u1EA4P ${watchdogSummary.openAppealsCount} vi ph\u1EA1m \u0111ang m\u1EDF khi\u1EBFu n\u1EA1i`);
      m3.push(`    \u25B8 V\xE0o Trung t\xE2m vi ph\u1EA1m tr\xEAn Backstage n\u1ED9p khi\u1EBFu n\u1EA1i ngay`);
    }
    if (absentTopCreators.length > 0) {
      m3.push(
        `[ ] ${taskNo++}. \u26A0\uFE0F G\u1ECDi ngay Idol tr\u1EE5 c\u1ED9t ngh\u1EC9 \u2265 2 ng\xE0y: ${absentTopCreators.slice(0, 3).map((id) => `@${id}`).join(", ")}`
      );
      m3.push(`    \u25B8 Ki\u1EC3m tra l\xFD do ngh\u1EC9 s\xF3ng & ch\u1ED1t gi\u1EDD m\u1EDF LIVE t\u1ED1i nay`);
    }
    const p1Tasks = m1Tier?.tasks ?? [];
    for (const t of p1Tasks.slice(0, 3)) {
      const hasHours = t.extraDays > 0 || t.extraHours > 0;
      const isMainPush = t.extraDiamonds >= 2e4;
      const shortGoal = t.reason.split("+")[0].trim().replace(/\s*\([^)]*\)/g, "");
      m3.push(`[ ] ${taskNo++}. @${t.creatorId}`);
      m3.push(
        `    \u25B8 Gh\xE9p k\xE8o PK m\u1EE5c ti\xEAu: +${formatDiamonds(t.dailyDiamonds)} KC h\xF4m nay${isMainPush ? " + c\u1EA5p Th\u1EBB b\xF9ng n\u1ED5" : ""}`
      );
      if (hasHours) {
        const rec = computeDailyLiveRecommendation(t.extraDays, t.extraHours, effectiveRemDays);
        m3.push(
          `    \u25B8 Kh\xF3a l\u1ECBch LIVE ${rec.label} (t\u1ED5ng ${t.extraDays > 0 ? `+${t.extraDays}d & ` : ""}+${formatHoursCeil(t.extraHours)} \xB7 ${t.reason.includes("C\u1EA5p") ? t.reason.slice(t.reason.indexOf("L\xEAn C\u1EA5p")) : "t\u0103ng C\u1EA5p N\u0103ng \u0111\u1ED9ng"})`
        );
      } else {
        m3.push(`    \u25B8 T\u1ED5ng c\u1EA7n: +${formatDiamonds(t.extraDiamonds)} KC (${shortGoal})`);
      }
    }
    if (m1Tier || m2Tier) {
      m3.push(`[ ] ${taskNo++}. M\u1EE5c ti\xEAu KC to\xE0n \u0111\u1EA1i l\xFD h\xF4m nay:`);
      if (m1Tier) {
        m3.push(
          `    \u25B8 Ch\u1EAFc tay C\u1EA5p ${m1Tier.targetRevenueLevel} (${m1Tier.targetRevenuePct}%): \u2265 ${formatDiamonds(m1Tier.dailyExtraDiamonds)} KC`
        );
      }
      if (m2Tier) {
        const m1Set = new Set(p1Tasks.map((t) => t.creatorId));
        const extraPush = m2Tier.tasks.filter((t) => !m1Set.has(t.creatorId)).slice(0, 2).map((t) => `@${t.creatorId} ~${formatDiamonds(t.dailyDiamonds)}`).join(" & ");
        m3.push(
          `    \u25B8 Ch\u1ED1t C\u1EA5p ${m2Tier.targetRevenueLevel} (${m2Tier.targetRevenuePct}%): \u2265 ${formatDiamonds(m2Tier.dailyExtraDiamonds)} KC`
        );
        if (extraPush) {
          m3.push(`      (\u0111\u1EA9y th\xEAm ${extraPush})`);
        }
      }
    }
    const p1HourHandled = new Set(
      p1Tasks.filter((t) => t.extraHours > 0 || t.extraDays > 0).map((t) => t.creatorId)
    );
    const pureActivityList = summary.creatorEvaluations.filter(
      (ev) => ev.nextActivityLevel !== null && ev.creator.diamonds >= 1e3 && !p1HourHandled.has(ev.creator.id)
    ).map((ev) => {
      const rec = computeDailyLiveRecommendation(
        ev.daysToNextActivity,
        ev.hoursToNextActivity,
        effectiveRemDays
      );
      const doable = ev.daysToNextActivity <= remainingDays && rec.targetHours <= 7;
      const tight = rec.targetHours > 6;
      return { ev, rec, doable, tight };
    }).filter((x) => x.doable || x.ev.creator.diamonds >= 1e4).sort((a, b) => b.ev.creator.diamonds - a.ev.creator.diamonds);
    if (pureActivityList.length > 0) {
      m3.push("");
      m3.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
      m3.push(`\u{1F7E1} \u01AFU TI\xCAN S\u1ED0 2 \u2014 NH\u1EAEC GI\u1EDC LIVE (0 C\u1EA6N TH\xCAM KC)`);
      const mainHourIdols = pureActivityList.filter((x) => x.ev.creator.diamonds >= 1e4);
      const smallerHourIdols = pureActivityList.filter((x) => x.ev.creator.diamonds < 1e4);
      mainHourIdols.slice(0, 4).forEach(({ ev, rec, tight }) => {
        if (rec.singleSession) {
          m3.push(
            `[ ] ${taskNo++}. @${ev.creator.id} \u2192 Nh\u1EAFc LIVE \u2265 ${formatHoursCeil(rec.targetHours)} h\xF4m nay (ch\u1ED1t 1 bu\u1ED5i \xB7 l\xEAn C\u1EA5p ${ev.nextActivityLevel})`
          );
        } else {
          const totalStr = ev.daysToNextActivity > 0 ? `+${ev.daysToNextActivity}d & +${formatHoursCeil(ev.hoursToNextActivity)}` : `+${formatHoursCeil(ev.hoursToNextActivity)}`;
          m3.push(
            `[ ] ${taskNo++}. @${ev.creator.id} \u2192 Nh\u1EAFc LIVE ${rec.label} (t\u1ED5ng ${totalStr} \xB7 l\xEAn C\u1EA5p ${ev.nextActivityLevel}${tight ? " \xB7 g\u1EA5p" : ""})`
          );
        }
      });
      if (smallerHourIdols.length > 0) {
        m3.push(`[ ] ${taskNo++}. Nh\u1EAFc nh\xF3m Idol m\u1EDBi / h\u1EA1ng trung m\u1EDF LIVE \u0111\u1EE7 gi\u1EDD:`);
        smallerHourIdols.slice(0, 5).forEach(({ ev, rec }) => {
          const validNote = ev.daysToNextActivity > 0 ? ` \xB7 \u0111\u1EE7 +${ev.daysToNextActivity} ng\xE0y h\u1EE3p l\u1EC7` : "";
          m3.push(`    \u25B8 @${ev.creator.id}: ${rec.label}${validNote} (l\xEAn C\u1EA5p ${ev.nextActivityLevel})`);
        });
      }
    }
    m3.push("");
    m3.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
    m3.push(`\u{1F6E1}\uFE0F \u01AFU TI\xCAN S\u1ED0 3 \u2014 BACKSTAGE & CH\u0102M S\xD3C IDOL`);
    if (watchdogSummary && (watchdogSummary.unreadCreatorCount ?? 0) > 0) {
      m3.push(
        `[ ] ${taskNo++}. Duy\u1EC7t ${watchdogSummary.unreadCreatorCount} th\xF4ng b\xE1o m\u1EE5c Nh\xE0 s\xE1ng t\u1EA1o tr\xEAn Backstage`
      );
    }
    const severeDrops = summary.creatorEvaluations.filter(
      (e) => e.creator.prevMonthDiamonds >= 8e4 && e.momDiamondsPct !== null && e.momDiamondsPct <= -55
    ).slice(0, 3);
    if (severeDrops.length > 0) {
      const names = severeDrops.map((e) => `@${e.creator.id}`).join(", ");
      m3.push(`[ ] ${taskNo++}. G\u1ECDi 1-1 ${names} h\u1ED7 tr\u1EE3 l\u1ECBch & ch\u1ED1t k\u1EBF ho\u1EA1ch b\u1EADt l\u1EA1i b\u1EADc`);
    }
    const starBreakZero2 = summary.creatorEvaluations.filter(
      (e) => e.creator.starBreakthroughEligible && e.creator.starDays === 0
    ).length;
    if (dataset.currentDay <= 12 && starBreakZero2 > 0) {
      m3.push(
        `[ ] ${taskNo++}. Kh\xF3a l\u1ECBch \u2265 5d/tu\u1EA7n cho ${starBreakZero2} Idol nh\xF3m Ng\xF4i sao m\u1EDBi`
      );
    }
    if (watchdogSummary && watchdogSummary.healthScore !== null) {
      m3.push(
        `[ ] ${taskNo++}. Ki\u1EC3m tra vi ph\u1EA1m & \u0111i\u1EC3m tu\xE2n th\u1EE7 (${watchdogSummary.healthScore}/100 \xB7 ${watchdogSummary.openAppealsCount} m\u1EDF KN)`
      );
    } else {
      m3.push(`[ ] ${taskNo++}. Ki\u1EC3m tra Trung t\xE2m vi ph\u1EA1m & th\xF4ng b\xE1o m\u1EDBi tr\xEAn Backstage`);
    }
    m3.push(`[ ] ${taskNo++}. Nh\u1EAFc Idol gi\u1EEF m\u1ED7i phi\xEAn LIVE \u2265 25 ph\xFAt & \u2265 1h/ng\xE0y \u0111\u1EC3 t\xEDnh h\u1EE3p l\u1EC7`);
    m3.push("");
    m3.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
    m3.push(`\u23F0 Ch\u1ED1t ng\xE0y TikTok: 06:59 s\xE1ng mai (UTC+0)`);
    m3.push(`\u{1F4CC} Nh\xE2n vi\xEAn l\xE0m xong m\u1EE5c n\xE0o b\xE1o l\u1EA1i tr\xEAn nh\xF3m!`);
    outputMessages.push(m3.join("\n").trim());
  }
  return outputMessages;
}
function buildMonthlyWrapMessage(dataset, prevDataset, config, vnNow) {
  const summary = evaluateMonth(dataset);
  const prevSummary = prevDataset ? evaluateMonth(prevDataset) : null;
  const lines = [];
  lines.push(`\u{1F3C6} T\u1ED4NG K\u1EBET TH\xC1NG & K\u1EBE HO\u1EA0CH M\u1EDAI`);
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u{1F3E2} ${dataset.agencyName}`);
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push("");
  lines.push(`\u{1F4CA} 1. K\u1EBET QU\u1EA2 CH\u1ED0T ${dataset.label.toUpperCase()}`);
  lines.push(`\u2022 T\u1ED5ng th\u01B0\u1EDFng: ${formatUsd(summary.totalBonus)} (${summary.effectiveAgencyRatePct.toFixed(2)}%)`);
  lines.push(`  \u25B8 T\u0103ng b\u1EADc: ${formatUsd(summary.card1TierBonus)}`);
  lines.push(`  \u25B8 N\u0103ng \u0111\u1ED9ng: ${formatUsd(summary.card2ActivityBonus)}`);
  lines.push(`  \u25B8 Doanh thu: ${formatUsd(summary.card3RevenueBonus)}`);
  lines.push(`  \u25B8 Ng\xF4i sao: ${formatUsd(summary.card4StarMaintainBonus)}`);
  lines.push(
    `\u2022 Kim c\u01B0\u01A1ng: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}%)`
  );
  if (prevSummary && prevSummary.totalDiamonds > 0) {
    const diffPct = (summary.totalDiamonds - prevSummary.totalDiamonds) / prevSummary.totalDiamonds * 100;
    lines.push(
      `\u2022 So ${prevDataset?.label}: ${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(1)}% KC`
    );
  }
  const bounceBack = summary.creatorEvaluations.filter(
    (e) => e.tierStatus === "dropped" && e.creator.prevMonthTier >= 2
  );
  lines.push("");
  lines.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
  lines.push(`\u{1F680} 2. K\u1EBE HO\u1EA0CH TH\xC1NG M\u1EDAI`);
  if (bounceBack.length > 0) {
    lines.push("");
    lines.push(`\u{1F525} B\xE0n \u0111\u1EA1p \u0103n 4% (nh\xF3m v\u1EEBa h\u1EA1 b\u1EADc):`);
    bounceBack.slice(0, 5).forEach((e) => {
      lines.push(`  \u2022 @${e.creator.id}: B${e.currentTier} \u2192 b\u1EADt l\u1EA1i B${e.creator.prevMonthTier}`);
    });
  }
  const [curY, curM] = dataset.month.split("-").map(Number);
  const nextM = curM === 12 ? 1 : curM + 1;
  const nextY = curM === 12 ? curY + 1 : curY;
  lines.push("");
  lines.push(`\u2705 3 vi\u1EC7c kh\xF3a ngay ng\xE0y M\xF9ng 1\u20133:`);
  lines.push(`  1. Ch\u1ED1t l\u1ECBch \u2265 5d/tu\u1EA7n cho Top Idol & Ng\xF4i sao`);
  lines.push(`  2. Ph\xE2n nh\xF3m l\u1EA1i ${summary.zeroDiamondCount} Idol 0 KC`);
  lines.push(`  3. \u0110\xE3 t\u1EF1 \u0111\u1ED9ng t\u1EA1o Th\xE1ng ${nextM}/${nextY} \u2014 bot t\u1EF1 \u0111\u1ED3ng b\u1ED9 07:45 khi Backstage m\u1EDF b\u1EA3ng m\u1EDBi`);
  lines.push("");
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (config.dashboardUrl.trim()) {
    lines.push(`\u{1F310} Web KPI: ${config.dashboardUrl.trim()}`);
  }
  lines.push(`\u{1F916} TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function buildEveningLiveReminderMessage(dataset, config, vnNow, nowDate, realtimeSnapshot, realtimeDailyLedger) {
  const rtIndex = indexRealtimeRecords(realtimeSnapshot, 15 * 6e4, nowDate.getTime());
  const baseSummary = rtIndex.fresh ? evaluateMonth(dataset) : null;
  const baseEvalById = /* @__PURE__ */ new Map();
  if (baseSummary) {
    for (const ev of baseSummary.creatorEvaluations) {
      baseEvalById.set(normalizeIdolHandle(ev.creator.id), ev);
    }
  }
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger: realtimeDailyLedger,
    fetchedAtVn: realtimeSnapshot?.fetchedAtVn
  }) : null;
  const effectiveDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effectiveDataset);
  const remainingDays = getRemainingDaysUtc(effectiveDataset, nowDate);
  const effectiveRemDays = Math.max(1, remainingDays);
  const roadmaps = buildAgencyBonusRoadmaps(effectiveDataset, summary, nowDate);
  const baseRoadmaps = baseSummary ? buildAgencyBonusRoadmaps(dataset, baseSummary, nowDate) : null;
  const baseTaskDailyById = /* @__PURE__ */ new Map();
  for (const bt of baseRoadmaps?.milestone1Safe?.tasks ?? []) {
    baseTaskDailyById.set(normalizeIdolHandle(bt.creatorId), bt.dailyDiamonds);
  }
  const lines = [];
  lines.push(
    rtIndex.fresh ? `\u{1F4FA} NH\u1EAEC IDOL C\u1EA6N L\xCAN LIVE T\u1ED0I NAY (\u26A1 REALTIME)` : `\u{1F4FA} NH\u1EAEC IDOL C\u1EA6N L\xCAN LIVE T\u1ED0I NAY`
  );
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F0 ${config.eveningLiveReminderTime || "19:00"} (Tr\u01B0\u1EDBc khung gi\u1EDD v\xE0ng 20h\u201323h30)`);
  if (reconciled) {
    lines.push(`\u26A1 ${reconciled.meta.summaryLine}`);
  }
  lines.push(`\u23F3 C\xF2n ${remainingDays} ng\xE0y ch\u1ED1t th\xE1ng (ch\u1ED1t ng\xE0y l\xFAc 06:59 s\xE1ng mai)`);
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  const doneTodaySkippedIds = [];
  if (rtIndex.fresh) {
    const agencyIdSet = new Set(dataset.creators.map((c) => normalizeIdolHandle(c.id)));
    const currentlyLive = Array.from(rtIndex.byId.values()).filter((r) => r.isLive && agencyIdSet.has(r.creatorId)).sort((a, b) => b.diamondsToday - a.diamondsToday);
    if (currentlyLive.length > 0) {
      const liveText = currentlyLive.slice(0, 6).map(
        (r) => `@${r.displayId} (${formatMinutesShort(r.liveDurationMinutes)}${r.diamondsToday > 0 ? ` \xB7 +${formatDiamonds(r.diamondsToday)} KC` : ""})`
      ).join(", ");
      lines.push("");
      lines.push(
        `\u{1F534} \u0110ANG ON LIVE NGAY L\xDAC N\xC0Y (${currentlyLive.length} Idol): ${liveText}${currentlyLive.length > 6 ? ` (+${currentlyLive.length - 6})` : ""}`
      );
    }
  }
  const pkTasks = roadmaps.milestone1Safe?.tasks ?? [];
  if (pkTasks.length > 0) {
    lines.push("");
    lines.push(`\u{1F525} 1. IDOL C\u1EA6N L\xCAN S\xD3NG PK CH\u1ED0T B\u1EACC T\u1ED0I NAY:`);
    pkTasks.slice(0, 3).forEach((t, idx) => {
      const shortGoal = t.reason.split("+")[0].trim().replace(/\s*\([^)]*\)/g, "").replace(/\$[\d.,]+/g, "");
      const cid = normalizeIdolHandle(t.creatorId);
      const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : void 0;
      const net = reconciled?.netTodayById.get(cid);
      const netTodayKc = net ? net.netDiamonds : rt?.diamondsToday ?? 0;
      const liveBadge = rt?.isLive ? ` [\u{1F534} \u0110ang LIVE ${formatMinutesShort(rt.liveDurationMinutes)}]` : "";
      if (rtIndex.fresh && netTodayKc > 0) {
        const morningDailyQuota = baseTaskDailyById.get(cid) ?? t.dailyDiamonds;
        const remainingTonight = Math.max(0, morningDailyQuota - netTodayKc);
        if (remainingTonight === 0) {
          lines.push(
            `  ${idx + 1}. @${t.creatorId} \u2192 \u2705 \u0110\xE3 v\u01B0\u1EE3t ch\u1EC9 ti\xEAu ng\xE0y (+${formatDiamonds(netTodayKc)} KC h\xF4m nay \xB7 ${shortGoal})${liveBadge}`
          );
        } else {
          lines.push(
            `  ${idx + 1}. @${t.creatorId} \u2192 C\xF2n +${formatDiamonds(remainingTonight)} KC t\u1ED1i nay (\u0111\xE3 +${formatDiamonds(netTodayKc)} KC h\xF4m nay \xB7 ${shortGoal})${liveBadge}`
          );
        }
      } else {
        lines.push(
          `  ${idx + 1}. @${t.creatorId} \u2192 M\u1EE5c ti\xEAu +${formatDiamonds(t.dailyDiamonds)} KC t\u1ED1i nay (${shortGoal})${liveBadge}`
        );
      }
    });
  }
  const doneTodayLabels = [];
  const markDoneToday = (creatorId, ev) => {
    if (doneTodaySkippedIds.includes(creatorId)) return;
    doneTodaySkippedIds.push(creatorId);
    const baseEv = baseEvalById.get(normalizeIdolHandle(creatorId));
    const leveledUp = baseEv && ev.activityLevel > baseEv.activityLevel;
    doneTodayLabels.push(
      leveledUp ? `@${creatorId} (\u{1F389} l\xEAn C\u1EA5p ${ev.activityLevel}!)` : `@${creatorId}`
    );
  };
  const hourNeedList = summary.creatorEvaluations.filter(
    (ev) => ev.nextActivityLevel !== null && (ev.daysToNextActivity > 0 || ev.hoursToNextActivity > 0) && (ev.creator.diamonds >= 1e3 || ev.creator.prevMonthDiamonds >= 2e4)
  ).filter((ev) => {
    if (!rtIndex.fresh) return true;
    const cid = normalizeIdolHandle(ev.creator.id);
    const net = reconciled?.netTodayById.get(cid);
    const rt = rtIndex.byId.get(cid);
    const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
    if (effectiveMins >= 60) {
      markDoneToday(ev.creator.id, ev);
      return false;
    }
    return true;
  }).map((ev) => {
    const rec = computeDailyLiveRecommendation(
      ev.daysToNextActivity,
      ev.hoursToNextActivity,
      effectiveRemDays
    );
    return { ev, rec };
  }).filter((x) => x.ev.daysToNextActivity <= Math.max(remainingDays, 1) && x.rec.targetHours <= 7).sort((a, b) => b.ev.creator.diamonds - a.ev.creator.diamonds);
  if (hourNeedList.length > 0) {
    lines.push("");
    lines.push(`\u23F1\uFE0F 2. IDOL C\u1EA6N M\u1EDE LIVE \u0110\u1EE6 GI\u1EDC (T\u0102NG C\u1EA4P N\u0102NG \u0110\u1ED8NG):`);
    hourNeedList.slice(0, 8).forEach(({ ev, rec }) => {
      const totalStr = ev.daysToNextActivity > 0 ? `+${ev.daysToNextActivity}d & +${formatHoursCeil(ev.hoursToNextActivity)}` : `+${formatHoursCeil(ev.hoursToNextActivity)}`;
      const cid = normalizeIdolHandle(ev.creator.id);
      const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : void 0;
      const net = reconciled?.netTodayById.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      if (rt && rt.isLive) {
        const left = Math.max(0, 60 - effectiveMins);
        const liveStr = left > 0 ? `\u{1F534} \u0110ang LIVE ${effectiveMins}p \u2014 gi\u1EEF th\xEAm +${left}p ch\u1ED1t ng\xE0y` : `\u{1F534} \u0110ang LIVE (${formatMinutesShort(effectiveMins)})`;
        lines.push(
          `  \u25B8 @${ev.creator.id}: ${liveStr} (c\xF2n thi\u1EBFu ${totalStr} \u2192 l\xEAn C\u1EA5p ${ev.nextActivityLevel})`
        );
      } else if (rt && effectiveMins > 0 && effectiveMins < 60) {
        lines.push(
          `  \u25B8 @${ev.creator.id}: \u26A0\uFE0F C\u1EA7n th\xEAm +${60 - effectiveMins}p h\xF4m nay (\u0111\xE3 ${effectiveMins}/60p \xB7 c\xF2n thi\u1EBFu ${totalStr} \u2192 l\xEAn C\u1EA5p ${ev.nextActivityLevel})`
        );
      } else {
        lines.push(
          `  \u25B8 @${ev.creator.id}: ${rec.label} (c\xF2n thi\u1EBFu ${totalStr} \u2192 l\xEAn C\u1EA5p ${ev.nextActivityLevel})`
        );
      }
    });
  }
  const starNeedLive = summary.creatorEvaluations.filter((ev) => {
    const eligible = (ev.creator.starMaintainEligible || ev.creator.starBreakthroughEligible) && ev.creator.starDays < 20 && 20 - ev.creator.starDays <= remainingDays + 2;
    if (!eligible) return false;
    if (rtIndex.fresh) {
      const cid = normalizeIdolHandle(ev.creator.id);
      const net = reconciled?.netTodayById.get(cid);
      const rt = rtIndex.byId.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      if (effectiveMins >= 60) {
        markDoneToday(ev.creator.id, ev);
        return false;
      }
    }
    return true;
  });
  if (starNeedLive.length > 0) {
    lines.push("");
    lines.push(`\u2B50 3. NH\xD3M NG\xD4I SAO C\u1EA6N DUY TR\xCC NG\xC0Y LIVE (${starNeedLive.length} Idol):`);
    starNeedLive.slice(0, 6).forEach((ev) => {
      const cid = normalizeIdolHandle(ev.creator.id);
      const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : void 0;
      const net = reconciled?.netTodayById.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      const rtTag = rt?.isLive ? ` \xB7 \u{1F534} \u0110ang LIVE ${effectiveMins}p` : rt && effectiveMins > 0 ? ` \xB7 \u0111\xE3 ${effectiveMins}p (thi\u1EBFu +${60 - effectiveMins}p)` : "";
      lines.push(
        `  \u25B8 @${ev.creator.id} (${ev.creator.starDays}/20d) \u2192 C\u1EA7n \u2265 1h/ng\xE0y & phi\xEAn \u2265 25p${rtTag}`
      );
    });
  }
  if (rtIndex.fresh && doneTodayLabels.length > 0) {
    lines.push("");
    lines.push(
      `\u2705 \u0110\xC3 CH\u1ED0T \u2265 60p H\xD4M NAY (t\u1EF1 \u1EA9n kh\u1ECFi danh s\xE1ch nh\u1EAFc): ${doneTodayLabels.slice(0, 8).join(", ")}${doneTodayLabels.length > 8 ? ` (+${doneTodayLabels.length - 8})` : ""}`
    );
  }
  if (pkTasks.length === 0 && hourNeedList.length === 0 && starNeedLive.length === 0 && doneTodaySkippedIds.length === 0) {
    const bounceOrTop = summary.creatorEvaluations.filter((e) => e.creator.prevMonthDiamonds >= 1e4 || e.creator.starMaintainEligible).slice(0, 6);
    lines.push("");
    lines.push(`\u{1F680} KH\u1EDEI \u0110\u1ED8NG \u0110\u1EA6U TH\xC1NG \u2014 NH\u1EAEC TOP IDOL M\u1EDE S\xD3NG S\u1EDAM:`);
    bounceOrTop.forEach((ev) => {
      lines.push(
        `  \u25B8 @${ev.creator.id} (Th\xE1ng tr\u01B0\u1EDBc B${ev.creator.prevMonthTier}) \u2192 Ch\u1ED1t l\u1ECBch \u2265 5d/tu\u1EA7n & \u2265 1h/ng\xE0y`
      );
    });
  }
  lines.push("");
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push(`\u{1F4CC} L\u01B0u \xFD: 1 ng\xE0y LIVE h\u1EE3p l\u1EC7 c\u1EA7n \u2265 1 gi\u1EDD (m\u1ED7i phi\xEAn \u2265 25 ph\xFAt), ch\u1ED1t l\xFAc 06:59 s\xE1ng mai!`);
  lines.push(`\u{1F916} TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function splitMessageForZalo(rawText, maxChars = 1800) {
  const sanitized = String(rawText || "").trim().replace(/^#+/, "\u{1F4CA} ");
  if (!sanitized) return [];
  const limit = Math.max(400, maxChars);
  if (sanitized.length <= limit) return [sanitized];
  const bodyLimit = limit - 32;
  const lines = sanitized.split("\n");
  const chunks = [];
  let current = "";
  const pushChunk = (txt) => {
    const clean = txt.trim().replace(/^#+/, "\u{1F4CA} ");
    if (clean) chunks.push(clean);
  };
  for (const line of lines) {
    const candidate = current ? `${current}
${line}` : line;
    if (candidate.length <= bodyLimit) {
      current = candidate;
      continue;
    }
    if (current) {
      pushChunk(current);
      current = "";
    }
    if (line.length <= bodyLimit) {
      current = line;
    } else {
      let rest = line;
      while (rest.length > bodyLimit) {
        pushChunk(rest.slice(0, bodyLimit));
        rest = rest.slice(bodyLimit);
      }
      current = rest;
    }
  }
  if (current) pushChunk(current);
  if (chunks.length > 1) {
    return chunks.map(
      (c, idx) => idx === 0 ? c : `\u{1F4CC} (Ti\u1EBFp ${idx + 1}/${chunks.length})
${c}`
    );
  }
  return chunks;
}

// src/engine/backstageSync.ts
function resolveVerifiedDiamondBenchmark(params) {
  const {
    candidateBenchmark = 0,
    totalDiamonds,
    card3ActualBonusUsd,
    card3GapToNextDiamonds,
    existingBenchmark = 0
  } = params;
  let expectedRate = null;
  if (totalDiamonds > 1e3 && card3ActualBonusUsd !== void 0 && card3ActualBonusUsd >= 0) {
    const rawRate = card3ActualBonusUsd / (totalDiamonds * DIAMOND_TO_USD);
    if (rawRate < 0.01) {
      expectedRate = 0;
    } else {
      let bestRate = REVENUE_TIERS[0].rate;
      let bestDiff = Infinity;
      for (const t of REVENUE_TIERS) {
        const diff = Math.abs(rawRate - t.rate);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestRate = t.rate;
        }
      }
      if (bestDiff <= 4e-3) expectedRate = bestRate;
    }
  }
  const matchesExpectedRate = (bench) => {
    if (bench <= 0) return false;
    if (expectedRate === null) return true;
    const rev = getRevenueTier(totalDiamonds, bench);
    return Math.abs(rev.currentRate - expectedRate) < 1e-6;
  };
  if (candidateBenchmark > 0 && matchesExpectedRate(candidateBenchmark)) {
    return Math.round(candidateBenchmark);
  }
  if (candidateBenchmark > 0) {
    for (const tier of REVENUE_TIERS) {
      if (tier.pct === 1) continue;
      const adjusted = Math.round(candidateBenchmark / tier.pct);
      if (matchesExpectedRate(adjusted)) {
        if (card3GapToNextDiamonds && card3GapToNextDiamonds > 0) {
          const rev = getRevenueTier(totalDiamonds, adjusted);
          if (Math.abs(rev.diamondsToNext - card3GapToNextDiamonds) <= adjusted * 0.015) {
            return adjusted;
          }
        } else {
          return adjusted;
        }
      }
    }
  }
  if (expectedRate !== null && card3GapToNextDiamonds !== void 0 && card3GapToNextDiamonds > 0) {
    const curIdx = REVENUE_TIERS.findIndex((t) => Math.abs(t.rate - expectedRate) < 1e-6);
    const nextTier = expectedRate === 0 ? REVENUE_TIERS[0] : curIdx >= 0 && curIdx + 1 < REVENUE_TIERS.length ? REVENUE_TIERS[curIdx + 1] : null;
    if (nextTier) {
      const derived = Math.round((totalDiamonds + card3GapToNextDiamonds) / nextTier.pct);
      if (matchesExpectedRate(derived)) {
        if (existingBenchmark > 0 && Math.abs(existingBenchmark - derived) / derived < 2e-3) {
          return existingBenchmark;
        }
        return derived;
      }
    }
  }
  if (existingBenchmark > 0 && matchesExpectedRate(existingBenchmark)) {
    return existingBenchmark;
  }
  return candidateBenchmark > 0 ? Math.round(candidateBenchmark) : existingBenchmark || void 0;
}
function getPrevMonthKey(monthKey) {
  const [yStr, mStr] = monthKey.split("-");
  let y = parseInt(yStr, 10) || 2026;
  let m = parseInt(mStr, 10) || 1;
  m -= 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}
function ensureCurrentMonthDataset(datasets, now = /* @__PURE__ */ new Date()) {
  if (!Array.isArray(datasets) || datasets.length === 0) {
    return { datasets, changed: false, createdMonth: null };
  }
  const vn = getVnTimeParts(now);
  const currentMonthKey = vn.monthKey;
  const prevMonthKey = getPrevMonthKey(currentMonthKey);
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  const prevDs = sorted.find((d) => d.month === prevMonthKey) ?? sorted.filter((d) => d.month < currentMonthKey).slice(-1)[0] ?? null;
  const existingIdx = sorted.findIndex((d) => d.month === currentMonthKey);
  if (existingIdx === -1) {
    if (!prevDs) return { datasets: sorted, changed: false, createdMonth: null };
    const created = createNextMonthFromPrevious(prevDs, currentMonthKey);
    const nextList = [...sorted, created].sort((a, b) => a.month.localeCompare(b.month));
    return { datasets: nextList, changed: true, createdMonth: currentMonthKey };
  }
  const curDs = sorted[existingIdx];
  const curHasDiamonds = curDs.creators.some((c) => c.diamonds > 0 || c.liveHours > 0 || c.validLiveDays > 0);
  const curHasRealSync = Boolean(curDs.syncSnapshots && Object.keys(curDs.syncSnapshots).length > 0) || curDs.dailyLogs.some((l) => !l.isEstimated);
  if (!curHasDiamonds && !curHasRealSync && prevDs) {
    const prevSum = prevDs.creators.reduce((s, c) => s + c.diamonds, 0);
    const curPrevSum = curDs.creators.reduce((s, c) => s + c.prevMonthDiamonds, 0);
    if (prevSum > 0 && (prevSum !== curPrevSum || curDs.creators.length !== prevDs.creators.length)) {
      const refreshed = createNextMonthFromPrevious(prevDs, currentMonthKey);
      const nextList = sorted.map((d, idx) => idx === existingIdx ? refreshed : d);
      return { datasets: nextList, changed: true, createdMonth: null };
    }
  }
  return { datasets: sorted, changed: false, createdMonth: null };
}
function getDefaultBackstageConfig() {
  return {
    autoSyncEnabled: true,
    syncTime: "07:45",
    backstageUrl: "https://live-backstage.tiktok.com/portal/revenue/task",
    alertZaloOnAuthRequired: true,
    headless: false,
    chromeProfileDir: "data/chrome_backstage_profile"
  };
}
function parseBackstageNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  let s = String(raw || "").trim();
  if (!s) return 0;
  s = s.replace(/[$\s%]/g, "");
  let mult = 1;
  if (/[Kk]$/.test(s)) {
    mult = 1e3;
    s = s.slice(0, -1);
  } else if (/[Mm]$/.test(s)) {
    mult = 1e6;
    s = s.slice(0, -1);
  }
  if (mult > 1) {
    if (s.includes(".") && s.includes(",")) {
      s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    } else {
      s = s.replace(",", ".");
    }
    return Math.round((parseFloat(s) || 0) * mult);
  }
  if (s.includes(".") && s.includes(",")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      return parseFloat(s.replace(/\./g, "").replace(",", ".")) || 0;
    }
    return parseFloat(s.replace(/,/g, "")) || 0;
  }
  if (/^\d{1,3}(,\d{3})+$/.test(s)) {
    return parseInt(s.replace(/,/g, ""), 10) || 0;
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    return parseInt(s.replace(/\./g, ""), 10) || 0;
  }
  s = s.replace(/,/g, ".");
  return parseFloat(s) || 0;
}
function parseBackstageHours(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.round(raw * 1e4) / 1e4 : 0;
  const s = String(raw || "").trim();
  if (!s) return 0;
  const hm = s.match(/(\d+)\s*(?:h|giờ)\s*(?:(\d+)\s*(?:m|phút|p))?/i);
  if (hm) {
    const h = parseInt(hm[1], 10) || 0;
    const m = parseInt(hm[2] || "0", 10) || 0;
    return Math.round((h + m / 60) * 1e4) / 1e4;
  }
  const minsOnly = s.match(/^(\d+)\s*(?:m|phút|p)\b/i);
  if (minsOnly) {
    const m = parseInt(minsOnly[1], 10) || 0;
    return Math.round(m / 60 * 1e4) / 1e4;
  }
  const num = parseFloat(s.replace(",", "."));
  return Number.isFinite(num) ? Math.round(num * 1e4) / 1e4 : 0;
}
function resolveSyncTargetDate(month, daysInMonth, now = /* @__PURE__ */ new Date(), override, lastUpdatedText, updateTimeUnix) {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override) && override.startsWith(month)) {
    const d = Math.min(daysInMonth, Math.max(1, parseInt(override.slice(8, 10), 10) || 1));
    return { targetDate: `${month}-${String(d).padStart(2, "0")}`, dayNum: d };
  }
  if (updateTimeUnix && Number.isFinite(updateTimeUnix) && updateTimeUnix > 1e9) {
    const dt = new Date(updateTimeUnix > 1e12 ? updateTimeUnix : updateTimeUnix * 1e3);
    const utcMonth2 = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    if (utcMonth2 === month) {
      const d = Math.min(daysInMonth, Math.max(1, dt.getUTCDate()));
      return { targetDate: `${month}-${String(d).padStart(2, "0")}`, dayNum: d };
    }
  }
  if (lastUpdatedText) {
    const m = lastUpdatedText.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      const dd = parseInt(m[1], 10);
      const mm = String(parseInt(m[2], 10)).padStart(2, "0");
      const yyyy = m[3];
      if (`${yyyy}-${mm}` === month && dd >= 1 && dd <= daysInMonth) {
        return { targetDate: `${month}-${String(dd).padStart(2, "0")}`, dayNum: dd };
      }
    }
  }
  const utcMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  if (month < utcMonth) {
    return {
      targetDate: `${month}-${String(daysInMonth).padStart(2, "0")}`,
      dayNum: daysInMonth
    };
  }
  let dayNum = now.getUTCDate();
  if (month === utcMonth && now.getUTCHours() < 2 && dayNum > 1) {
    dayNum = dayNum - 1;
  }
  dayNum = Math.min(daysInMonth, Math.max(1, dayNum));
  return {
    targetDate: `${month}-${String(dayNum).padStart(2, "0")}`,
    dayNum
  };
}
function applyBackstageSnapshotToDatasets(datasets, payload, now = /* @__PURE__ */ new Date()) {
  const month = /^\d{4}-\d{2}$/.test(payload.month) ? payload.month : getVnTimeParts(now).monthKey;
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  let targetDs = sorted.find((d) => d.month === month);
  if (!targetDs) {
    const latest = sorted[sorted.length - 1];
    if (latest) {
      targetDs = createNextMonthFromPrevious(latest, month);
    } else {
      const [y, m] = month.split("-").map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      targetDs = {
        month,
        label: `Th\xE1ng ${m}/${y}`,
        agencyName: payload.agencyName || "samedia2312",
        region: "VN",
        daysInMonth,
        currentDay: 1,
        lastUpdated: new Date(payload.capturedAt || now).toLocaleString("vi-VN"),
        diamondBenchmark: payload.diamondBenchmark || 933410,
        validLiveRatePct: payload.validLiveRatePct || 0,
        totalEligibleCount: payload.totalEligibleCount || payload.creators.length,
        creators: [],
        dailyLogs: []
      };
    }
    sorted.push(targetDs);
  }
  const prevSummary = evaluateMonth(targetDs);
  const { targetDate, dayNum } = resolveSyncTargetDate(
    month,
    targetDs.daysInMonth,
    now,
    payload.targetDateOverride,
    payload.lastUpdatedText,
    payload.updateTimeUnix
  );
  const creatorMap = new Map(
    targetDs.creators.map((c) => [c.id.toLowerCase(), { ...c }])
  );
  const existingSnapshots = { ...targetDs.syncSnapshots ?? {} };
  const priorSnapDates = Object.keys(existingSnapshots).filter((d) => d < targetDate).sort();
  const prevSnapMap = priorSnapDates.length > 0 ? existingSnapshots[priorSnapDates[priorSnapDates.length - 1]] : null;
  const currentSnapRecord = { ...existingSnapshots[targetDate] ?? {} };
  const syncedCreatorIdsLower = /* @__PURE__ */ new Set();
  const newTargetDateLogs = [];
  for (const incoming of payload.creators) {
    const cleanId = String(incoming.id || "").trim().replace(/^@/, "");
    if (!cleanId) continue;
    const key = cleanId.toLowerCase();
    syncedCreatorIdsLower.add(key);
    const existing = creatorMap.get(key);
    const canonicalId = existing?.id || cleanId;
    const updatedCreator = {
      id: canonicalId,
      manager: incoming.manager || existing?.manager || targetDs.agencyName,
      eligibleDays: incoming.eligibleDays && incoming.eligibleDays > 0 && incoming.eligibleDays <= targetDs.daysInMonth ? incoming.eligibleDays : existing?.eligibleDays ?? targetDs.daysInMonth,
      prevMonthTier: incoming.prevMonthTier && incoming.prevMonthTier >= 1 ? incoming.prevMonthTier : existing?.prevMonthTier ?? 1,
      prevMonthDiamonds: incoming.prevMonthDiamonds !== void 0 && incoming.prevMonthDiamonds > 0 ? incoming.prevMonthDiamonds : existing?.prevMonthDiamonds ?? 0,
      diamonds: Math.max(0, Math.round(incoming.diamonds)),
      battleDiamonds: incoming.battleDiamonds !== void 0 ? Math.max(0, Math.round(incoming.battleDiamonds)) : existing?.battleDiamonds ?? 0,
      validLiveDays: incoming.validLiveDays !== void 0 ? Math.max(0, Math.round(incoming.validLiveDays)) : existing?.validLiveDays ?? 0,
      liveHours: incoming.liveHours !== void 0 ? Math.max(0, Math.round(incoming.liveHours * 1e4) / 1e4) : existing?.liveHours ?? 0,
      starMaintainEligible: incoming.starMaintainEligible !== void 0 ? incoming.starMaintainEligible : existing?.starMaintainEligible ?? false,
      starBreakthroughEligible: incoming.starBreakthroughEligible !== void 0 ? incoming.starBreakthroughEligible : existing?.starBreakthroughEligible ?? false,
      starDays: incoming.starDays !== void 0 ? Math.max(0, Math.round(incoming.starDays)) : existing?.starDays ?? 0,
      activeInteractionDays: incoming.activeInteractionDays !== void 0 ? Math.max(0, Math.round(incoming.activeInteractionDays)) : existing?.activeInteractionDays ?? 0,
      consistentPresenceDays: incoming.consistentPresenceDays !== void 0 ? Math.max(0, Math.round(incoming.consistentPresenceDays)) : existing?.consistentPresenceDays ?? 0,
      longSessionRatePct: incoming.longSessionRatePct !== void 0 ? incoming.longSessionRatePct : existing?.longSessionRatePct,
      excludedFromRevenueCard: existing?.excludedFromRevenueCard,
      // CRITICAL FOR 100% ACCURACY: Backstage cumulative totals are ALWAYS authoritative
      // and must NEVER be overwritten or drifted by dailyLogs summation!
      syncFromDaily: false,
      notes: existing?.notes
    };
    creatorMap.set(key, updatedCreator);
    currentSnapRecord[key] = {
      diamonds: updatedCreator.diamonds,
      battleDiamonds: updatedCreator.battleDiamonds,
      liveHours: updatedCreator.liveHours,
      validLiveDays: updatedCreator.validLiveDays,
      starDays: updatedCreator.starDays,
      activeInteractionDays: updatedCreator.activeInteractionDays,
      consistentPresenceDays: updatedCreator.consistentPresenceDays
    };
    const baseline = prevSnapMap?.[key] ?? (dayNum > targetDs.currentDay ? existing : void 0);
    if (baseline) {
      const deltaDiamonds = Math.max(0, updatedCreator.diamonds - baseline.diamonds);
      const deltaBattle = Math.max(0, updatedCreator.battleDiamonds - baseline.battleDiamonds);
      const deltaHours = Math.max(
        0,
        Math.round((updatedCreator.liveHours - baseline.liveHours) * 1e4) / 1e4
      );
      const isValidDay = updatedCreator.validLiveDays > baseline.validLiveDays;
      const isStarDay = updatedCreator.starDays > baseline.starDays;
      const isActiveInteractionDay = updatedCreator.activeInteractionDays > baseline.activeInteractionDays;
      const isConsistentPresenceDay = updatedCreator.consistentPresenceDays > baseline.consistentPresenceDays;
      if (deltaDiamonds > 0 || deltaHours > 0 || isValidDay || isStarDay || isActiveInteractionDay || isConsistentPresenceDay) {
        newTargetDateLogs.push({
          id: `${targetDate}_${canonicalId}`,
          date: targetDate,
          creatorId: canonicalId,
          diamonds: deltaDiamonds,
          battleDiamonds: Math.min(deltaDiamonds, deltaBattle),
          liveHours: deltaHours,
          isValidDay,
          isStarDay,
          isActiveInteractionDay,
          isConsistentPresenceDay,
          isEstimated: false,
          notes: `\u0110\u1ED3ng b\u1ED9 Backstage (${payload.source})`
        });
      }
    }
  }
  existingSnapshots[targetDate] = currentSnapRecord;
  const keptLogs = newTargetDateLogs.length > 0 ? targetDs.dailyLogs.filter(
    (l) => !(l.date === targetDate && syncedCreatorIdsLower.has(l.creatorId.toLowerCase()))
  ) : targetDs.dailyLogs;
  const vnNow = getVnTimeParts(now);
  const syncedCreatorsList = Array.from(creatorMap.values());
  const sumDiamonds = syncedCreatorsList.reduce((s, c) => s + c.diamonds, 0);
  const verifiedBenchmark = resolveVerifiedDiamondBenchmark({
    candidateBenchmark: payload.diamondBenchmark,
    totalDiamonds: sumDiamonds || payload.totalDiamondsReported || 0,
    card3ActualBonusUsd: payload.card3ActualBonusUsd,
    card3GapToNextDiamonds: payload.card3GapToNextDiamonds,
    existingBenchmark: targetDs.diamondBenchmark
  });
  const preliminaryDataset = {
    ...targetDs,
    agencyName: payload.agencyName || targetDs.agencyName,
    currentDay: Math.max(targetDs.currentDay, dayNum),
    lastUpdated: payload.lastUpdatedText || `${vnNow.displayDate} ${vnNow.fullTimeStr} (Sync ${payload.source})`,
    diamondBenchmark: verifiedBenchmark ?? targetDs.diamondBenchmark,
    validLiveRatePct: payload.validLiveRatePct !== void 0 && payload.validLiveRatePct >= 0 ? payload.validLiveRatePct : targetDs.validLiveRatePct,
    totalEligibleCount: payload.totalEligibleCount && payload.totalEligibleCount > 0 ? Math.max(payload.totalEligibleCount, creatorMap.size) : Math.max(targetDs.totalEligibleCount, creatorMap.size),
    activeCreatorsCountOverride: payload.activeCreatorsCount !== void 0 && payload.activeCreatorsCount > 0 ? payload.activeCreatorsCount : targetDs.activeCreatorsCountOverride,
    creators: syncedCreatorsList,
    dailyLogs: [...keptLogs, ...newTargetDateLogs],
    syncSnapshots: existingSnapshots,
    dataSourceNote: `\u0110\u1ED3ng b\u1ED9 tr\u1EF1c ti\u1EBFp t\u1EEB TikTok LIVE Backstage l\xFAc ${vnNow.displayDate} ${vnNow.fullTimeStr} (ngu\u1ED3n: ${payload.source}).`
  };
  const afterSummary = evaluateMonth(preliminaryDataset);
  let verificationNote = "";
  const reportedTotal = payload.totalBonusReported;
  if (reportedTotal !== void 0 && reportedTotal > 0) {
    const deltaUsd = Math.round((afterSummary.totalBonus - reportedTotal) * 100) / 100;
    const verified = Math.abs(deltaUsd) <= 0.15;
    preliminaryDataset.lastSyncVerification = {
      reportedTotalBonus: reportedTotal,
      computedTotalBonus: afterSummary.totalBonus,
      deltaUsd,
      reportedCard1: payload.card1ActualBonusUsd,
      reportedCard2: payload.card2ActualBonusUsd,
      reportedCard3: payload.card3ActualBonusUsd,
      reportedCard4: payload.card4ActualBonusUsd,
      verified
    };
    verificationNote = verified ? `\u2705 Kh\u1EDBp Backstage ($${afterSummary.totalBonus.toFixed(2)} vs $${reportedTotal.toFixed(2)})` : `\u26A0\uFE0F Ch\xEAnh $${Math.abs(deltaUsd).toFixed(2)} so v\u1EDBi Backstage ($${reportedTotal.toFixed(2)})`;
  }
  const finalDatasets = sorted.map((d) => d.month === month ? preliminaryDataset : d);
  return {
    datasets: finalDatasets,
    targetMonth: month,
    targetDate,
    creatorsSynced: syncedCreatorIdsLower.size,
    totalDiamonds: afterSummary.totalDiamonds,
    deltaDiamonds: afterSummary.totalDiamonds - prevSummary.totalDiamonds,
    totalBonus: afterSummary.totalBonus,
    verificationNote
  };
}

// src/engine/recruiterEngine.ts
var DEFAULT_CONTACT_ZALO_PHONE = "0965 973 222";
var DEFAULT_OUTREACH_MESSAGE = "Ch\xE0o b\u1EA1n! M\xECnh b\xEAn SA MEDIA (\u0111\u1EA1i l\xFD ch\xEDnh th\u1EE9c TikTok LIVE) \u2014 h\u1ED7 tr\u1EE3 m\u1EDF LIVE, gh\xE9p k\xE8o PK, \u0111\u1EA9y view v\xE0 x\u1EED l\xFD g\u1EADy vi ph\u1EA1m 1-1 ho\xE0n to\xE0n MI\u1EC4N PH\xCD 100%, kh\xF4ng c\u1EAFt % kim c\u01B0\u01A1ng c\u1EE7a b\u1EA1n. B\u1EA1n b\u1EA5m th\u1EBB \u0110\u0103ng k\xFD b\xEAn d\u01B0\u1EDBi ho\u1EB7c nh\u1EAFn m\xECnh h\u1ED7 tr\u1EE3 th\u1EED nh\xE9!";
function buildEffectiveOutreachMessage(config) {
  const base = (config.outreachMessageTemplate || DEFAULT_OUTREACH_MESSAGE).trim();
  const phone = (config.contactZaloPhone || "").trim();
  if (!config.includeZaloInIm || !phone) return base;
  const digits = phone.replace(/\D/g, "");
  if (digits && base.replace(/\D/g, "").includes(digits)) return base;
  const dotted = digits.length === 10 ? `${digits.slice(0, 4)}.${digits.slice(4, 7)}.${digits.slice(7)}` : phone;
  return `${base} (ZL h\u1ED7 tr\u1EE3 1-1: ${dotted})`;
}
function getDefaultRecruiterConfig() {
  return {
    enabled: false,
    dryRun: true,
    // Safe preview first until user verifies filtered candidates & switches to live
    contractYears: 2,
    language: "Ti\u1EBFng Vi\u1EC7t",
    includeExtraServices: false,
    includeMonthlyPayment: false,
    maxInvitesPerDay: 30,
    maxInvitesPerRun: 7,
    outreachDiscoveryEnabled: true,
    maxOutreachPerDay: 20,
    maxOutreachPerRun: 7,
    outreachMessageTemplate: DEFAULT_OUTREACH_MESSAGE,
    scheduleTimes: ["10:00", "14:30", "19:30"],
    requireVideos: true,
    requireLiveActivity: true,
    minFollowers: 500,
    maxFollowers: 2e5,
    allowTrialLiveChallenge: true,
    onlyStandardInvites: true,
    prioritizeAppliedLeads: true,
    autoAssignBeforeOutreach: true,
    assignToAgent: "samedia2312@gmail.com",
    alertZaloSummary: true,
    contactZaloPhone: DEFAULT_CONTACT_ZALO_PHONE,
    includeZaloInIm: true,
    imReplyWatchdogEnabled: true,
    imReplyScanIntervalMinutes: 60,
    newIdolOnboardingAlertEnabled: true,
    recruiterV3Upgraded: true
  };
}
function getInitialRecruiterState() {
  return {
    lastRunAtVn: null,
    lastRunDate: null,
    sentTodayCount: 0,
    outreachedTodayCount: 0,
    todayInvitedUsernames: [],
    todayOutreachedUsernames: [],
    todayAcceptedUsernames: [],
    todayTrialStuckUsernames: [],
    lastDailyWrapDate: null,
    completedSlotsToday: [],
    lastStatus: "never",
    lastMessage: "Ch\u01B0a ch\u1EA1y qu\xE9t tuy\u1EC3n d\u1EE5ng l\u1EA7n n\xE0o.",
    totalSentAllTime: 0,
    totalOutreachedAllTime: 0,
    standardRemainingText: "Kh\xF4ng gi\u1EDBi h\u1EA1n",
    premiumRemainingCount: null,
    processedUsernames: {},
    premiumCandidates: [],
    seenAcceptedUsernames: [],
    seenTrialStuckUsernames: [],
    latestPreviewCandidates: [],
    lastImReplyScanAtVn: null,
    lastImReplyScanTs: 0,
    seenImReplyKeys: [],
    recentImReplies: [],
    onboardingAlertedIds: [],
    history: []
  };
}
function parseNumericIndicatorValue(obj) {
  if (!obj || typeof obj !== "object") return 0;
  const o = obj;
  const dv = o.DataValue || o;
  const raw = dv.Value ?? dv.value ?? 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}
function parseGetLeadsV2Item(item, hostBaseInfoMap, fallbackTab) {
  const baseInfo = item.LeadBaseInfo || {};
  const hostId = String(baseInfo.LeadHostID || "");
  const userObj = hostId && hostBaseInfoMap[hostId] || {};
  const username = String(userObj.display_id || "").trim().replace(/^@/, "");
  if (!username) return null;
  const coll = baseInfo.LeadCollectionData || {};
  const authData = item.LeadAuthData || {};
  const dailyData = authData.LeadDailyData || {};
  const followers = Math.round(parseNumericIndicatorValue(coll.Followers));
  const likes = Math.round(parseNumericIndicatorValue(coll.Likes));
  const videos = Math.round(parseNumericIndicatorValue(coll.Videos));
  const diamonds30d = Math.round(parseNumericIndicatorValue(dailyData.Diamonds30d));
  const liveSessions30d = Math.round(parseNumericIndicatorValue(dailyData.LiveTimes30d));
  const liveDurationSec = parseNumericIndicatorValue(dailyData.LiveDuration30d);
  const liveHours30d = liveDurationSec > 300 ? Math.round(liveDurationSec / 3600 * 100) / 100 : liveDurationSec;
  const isApplied = Boolean(item.IsApplied);
  const invType = Number(authData.InvitationType ?? 0);
  const leadStage = Number(item.LeadStage ?? 0);
  const inviteCheckStatus = item.InviteCheckStatus !== void 0 ? Number(item.InviteCheckStatus) : void 0;
  const hasJoinedAgency = Number(item.HasJoinedAgency ?? 0) !== 0;
  const ownerObj = item.Owner || {};
  const rawAgentName = String(ownerObj.AgentName || "").trim();
  const ownerAgentId = String(ownerObj.AgentID || "").trim();
  const isPublicLead = Boolean(item.IsPublicLead);
  const hasRealOwner = !isPublicLead && rawAgentName !== "" && rawAgentName !== "-" && ownerAgentId !== "" && ownerAgentId !== "0";
  const ownerAgentName = hasRealOwner ? rawAgentName : "";
  let sourceTab = fallbackTab;
  if (leadStage === 2) {
    sourceTab = "contacted";
  } else if (leadStage === 1) {
    sourceTab = hasRealOwner ? "owned" : "unassigned";
  }
  return {
    username,
    userId: hostId || void 0,
    nickname: String(userObj.nickname || username),
    ownerAgentName: ownerAgentName || void 0,
    sourceTab,
    inviteCheckStatus,
    hasJoinedAgency,
    isApplied,
    followers,
    likes,
    videos,
    diamonds30d,
    liveSessions30d,
    liveHours30d,
    canUseStandard: invType === 3 ? true : void 0,
    canUsePremiumOnly: invType === 6 ? true : void 0
  };
}
function evaluateCandidateForAutoInvite(candidate, config, state) {
  const key = candidate.username.trim().toLowerCase().replace(/^@/, "");
  if (!key) {
    return { action: "skip", skipCode: "skipped_ineligible", reason: "Thi\u1EBFu username" };
  }
  const prev = state.processedUsernames[key];
  if (prev && prev.status === "invited") {
    return {
      action: "skip",
      skipCode: "already_processed",
      reason: `\u0110\xE3 g\u1EEDi l\u1EDDi m\u1EDDi ch\xEDnh th\u1EE9c tr\u01B0\u1EDBc \u0111\xF3 (${prev.atVn})`
    };
  }
  if (prev && (prev.status === "skipped_premium" || prev.status === "skipped_risk")) {
    return {
      action: "skip",
      skipCode: "already_processed",
      reason: prev.reason
    };
  }
  if (prev && prev.status === "outreached" && !candidate.isApplied) {
    return {
      action: "skip",
      skipCode: "already_processed",
      reason: `\u0110\xE3 g\u1EEDi th\u1EBB \u0111\u0103ng k\xFD (${prev.atVn}) \u2014 \u0111ang ch\u1EDD \u1EE9ng vi\xEAn b\u1EA5m \u0110\u0103ng k\xFD`
    };
  }
  if (candidate.hasBricRisk) {
    return {
      action: "skip",
      skipCode: "skipped_risk",
      reason: "TikTok g\u1EAFn c\u1EDD r\u1EE7i ro (HasBricRisk)"
    };
  }
  if ((candidate.directWithdraw15d ?? 0) > 0) {
    return {
      action: "skip",
      skipCode: "skipped_risk",
      reason: `T\u1EEBng t\u1EF1 r\xFAt \u0111\u1EA1i l\xFD trong 15 ng\xE0y (${candidate.directWithdraw15d} l\u1EA7n)`
    };
  }
  if (candidate.anchorStatus !== void 0 && candidate.anchorStatus !== 0) {
    return {
      action: "skip",
      skipCode: "skipped_ineligible",
      reason: `Kh\xF4ng s\u1EB5n s\xE0ng m\u1EDDi (AnchorStatus=${candidate.anchorStatus})`
    };
  }
  const likelyPremiumByMetrics = candidate.followers > 2e5 || candidate.diamonds30d >= 8e4;
  if (config.onlyStandardInvites) {
    if (candidate.canUsePremiumOnly || candidate.canUseStandard === void 0 && likelyPremiumByMetrics) {
      return {
        action: "skip",
        skipCode: "skipped_premium",
        reason: "Y\xEAu c\u1EA7u L\u1EDDi m\u1EDDi cao c\u1EA5p \u2014 gi\u1EEF l\u1EA1i \u0111\u1EC3 ch\u1EE7 \u0111\u1EA1i l\xFD duy\u1EC7t tay"
      };
    }
    if (candidate.canUseStandard === false) {
      return {
        action: "skip",
        skipCode: "skipped_ineligible",
        reason: "Kh\xF4ng kh\u1EA3 d\u1EE5ng v\u1EDBi L\u1EDDi m\u1EDDi th\xF4ng th\u01B0\u1EDDng"
      };
    }
  }
  if (candidate.needsTrialLive && !config.allowTrialLiveChallenge) {
    return {
      action: "skip",
      skipCode: "skipped_filter",
      reason: "Thi\u1EBFu l\u1ECBch s\u1EED ph\xE1t l\u1EA1i (c\u1EA7n th\u1EED th\xE1ch LIVE 10p/30p)"
    };
  }
  if (candidate.hasJoinedAgency) {
    return {
      action: "skip",
      skipCode: "skipped_ineligible",
      reason: "Nh\xE0 s\xE1ng t\u1EA1o \u0111\xE3 thu\u1ED9c \u0111\u1EA1i l\xFD kh\xE1c"
    };
  }
  if (candidate.inviteCheckStatus !== void 0 && candidate.inviteCheckStatus !== 0) {
    return {
      action: "skip",
      skipCode: "skipped_ineligible",
      reason: `TikTok \u0111\xE1nh d\u1EA5u Kh\xF4ng th\u1EC3 m\u1EDDi (InviteCheckStatus=${candidate.inviteCheckStatus})`
    };
  }
  if (candidate.isApplied) {
    return {
      action: "invite",
      reason: "\u0110\xE3 \u0111\u0103ng k\xFD gia nh\u1EADp \xB7 S\u1EB5n s\xE0ng g\u1EEDi L\u1EDDi m\u1EDDi th\u01B0\u1EDDng (kh\xF4ng c\u1EA7n m\xE3 6 k\xFD t\u1EF1)"
    };
  }
  if (candidate.sourceTab === "contacted") {
    return {
      action: "skip",
      skipCode: "already_processed",
      reason: "\u0110\xE3 li\xEAn h\u1EC7 tr\u01B0\u1EDBc \u0111\xF3 \u2014 ch\u1EDD nh\xE0 s\xE1ng t\u1EA1o b\u1EA5m th\u1EBB \u0110\u0103ng k\xFD"
    };
  }
  if (!config.outreachDiscoveryEnabled) {
    return {
      action: "skip",
      skipCode: "skipped_filter",
      reason: "\u0110ang t\u1EAFt t\u1EF1 \u0111\u1ED9ng nh\u1EAFn th\u1EBB \u0111\u0103ng k\xFD cho nh\xF3m Kh\xE1m ph\xE1"
    };
  }
  if (config.requireVideos && candidate.videos <= 0 && candidate.likes <= 0 && candidate.liveSessions30d <= 0) {
    return {
      action: "skip",
      skipCode: "skipped_filter",
      reason: "T\xE0i kho\u1EA3n tr\u1EAFng (0 video, 0 l\u01B0\u1EE3t th\xEDch & 0 phi\xEAn LIVE)"
    };
  }
  if (config.requireLiveActivity && candidate.liveSessions30d <= 0 && candidate.diamonds30d <= 0 && candidate.liveHours30d <= 0) {
    return {
      action: "skip",
      skipCode: "skipped_filter",
      reason: "Ch\u01B0a t\u1EEBng m\u1EDF LIVE trong 30 ng\xE0y (0 phi\xEAn LIVE & 0 KC \u2014 l\u1ECDc tinh v3 b\u1ECF qua nick kh\xF4ng LIVE)"
    };
  }
  if (config.minFollowers > 0 && candidate.followers < config.minFollowers) {
    return {
      action: "skip",
      skipCode: "skipped_filter",
      reason: `Follower (${candidate.followers}) < t\u1ED1i thi\u1EC3u (${config.minFollowers})`
    };
  }
  if (config.maxFollowers > 0 && candidate.followers > config.maxFollowers) {
    return {
      action: "skip",
      skipCode: "skipped_filter",
      reason: `Follower (${candidate.followers}) > tr\u1EA7n L\u1EDDi m\u1EDDi th\u01B0\u1EDDng (${config.maxFollowers})`
    };
  }
  return {
    action: "outreach",
    reason: `Kh\xE1m ph\xE1 \u0111\u1EA1t chu\u1EA9n (${candidate.followers.toLocaleString("vi-VN")} FL \xB7 ${candidate.liveSessions30d} phi\xEAn LIVE/30d) \xB7 G\u1EEDi th\u1EBB \u0110\u0103ng k\xFD qua IM`
  };
}
function rankRecruiterCandidates(candidates, prioritizeApplied = true) {
  return [...candidates].sort((a, b) => {
    if (prioritizeApplied && a.isApplied !== b.isApplied) {
      return a.isApplied ? -1 : 1;
    }
    if (b.diamonds30d !== a.diamonds30d) return b.diamonds30d - a.diamonds30d;
    if (b.liveSessions30d !== a.liveSessions30d) return b.liveSessions30d - a.liveSessions30d;
    if (b.videos !== a.videos) return b.videos - a.videos;
    if (b.likes !== a.likes) return b.likes - a.likes;
    return b.followers - a.followers;
  });
}
function diffRelationOutcomes(entries, prevState) {
  const isBaseline = prevState.seenAcceptedUsernames.length === 0 && prevState.seenTrialStuckUsernames.length === 0 && prevState.lastStatus === "never";
  const prevAccepted = new Set(prevState.seenAcceptedUsernames.map((u) => u.toLowerCase()));
  const prevTrial = new Set(prevState.seenTrialStuckUsernames.map((u) => u.toLowerCase()));
  const acceptedEntries = entries.filter(
    (e) => e.status.toLowerCase().includes("do \u0111\u1EA1i l\xFD qu\u1EA3n l\xFD")
  );
  const trialEntries = entries.filter(
    (e) => e.status.toLowerCase().includes("th\u1EED th\xE1ch ch\u01B0a ho\xE0n th\xE0nh")
  );
  const newlyAccepted = isBaseline ? [] : acceptedEntries.filter((e) => !prevAccepted.has(e.username.toLowerCase()));
  const newlyTrialStuck = isBaseline ? [] : trialEntries.filter((e) => !prevTrial.has(e.username.toLowerCase()));
  const nextSeenAccepted = Array.from(
    /* @__PURE__ */ new Set([...prevState.seenAcceptedUsernames, ...acceptedEntries.map((e) => e.username)])
  ).slice(-300);
  const nextSeenTrialStuck = Array.from(
    /* @__PURE__ */ new Set([...prevState.seenTrialStuckUsernames, ...trialEntries.map((e) => e.username)])
  ).slice(-300);
  return {
    newlyAccepted,
    newlyTrialStuck,
    nextSeenAccepted,
    nextSeenTrialStuck
  };
}
function buildRecruiterZaloMessage(params) {
  const { runLog, config, state, vnNow, newPremiumCandidates } = params;
  const hasNews = runLog.invitedCount > 0 || runLog.outreachedCount > 0 || runLog.newlyAccepted.length > 0 || runLog.trialStuck.length > 0 || newPremiumCandidates.length > 0;
  if (!hasNews) return null;
  const lines = [];
  lines.push(
    runLog.dryRun ? `\u{1F9EA} CH\u1EA0Y TH\u1EEC TUY\u1EC2N D\u1EE4NG IDOL (${vnNow.displayDate} ${vnNow.timeStr})` : `\u{1F91D} C\u1EACP NH\u1EACT TUY\u1EC2N D\u1EE4NG IDOL (${vnNow.displayDate} ${vnNow.timeStr})`
  );
  if (config.autoAssignBeforeOutreach && config.assignToAgent) {
    lines.push(`\u{1F3E2} Ph\xE2n b\u1ED5 \u0111\u1EA1i di\u1EC7n: ${config.assignToAgent}`);
  }
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (runLog.invitedCount > 0) {
    lines.push(
      runLog.dryRun ? `\u{1F4CB} [\u0110\xE3 \u0111\u0103ng k\xFD] S\u1EB5n s\xE0ng m\u1EDDi H\u0110 ${config.contractYears} n\u0103m: ${runLog.invitedCount} Idol (Ch\u01B0a g\u1EEDi th\u1EADt):` : `\u2705 V\u1EEBa g\u1EEDi ${runLog.invitedCount} L\u1EDDi m\u1EDDi H\u0110 ${config.contractYears} n\u0103m (${state.sentTodayCount}/${config.maxInvitesPerDay} h\xF4m nay):`
    );
    runLog.invitedUsernames.slice(0, 12).forEach((u, idx) => {
      lines.push(`  ${idx + 1}. @${u}`);
    });
  }
  if (runLog.outreachedCount > 0) {
    if (runLog.invitedCount > 0) lines.push("");
    lines.push(
      runLog.dryRun ? `\u{1F4AC} [Kh\xE1m ph\xE1] S\u1EB5n s\xE0ng g\u1EEDi Th\u1EBB \u0111\u0103ng k\xFD qua IM: ${runLog.outreachedCount} Idol (Ch\u01B0a g\u1EEDi th\u1EADt):` : `\u{1F4AC} V\u1EEBa nh\u1EAFn k\xE8m Th\u1EBB \u0110\u0103ng k\xFD cho ${runLog.outreachedCount} Idol (${state.outreachedTodayCount}/${config.maxOutreachPerDay} h\xF4m nay):`
    );
    runLog.outreachedUsernames.slice(0, 12).forEach((u, idx) => {
      lines.push(`  ${idx + 1}. @${u}`);
    });
  }
  if (runLog.newlyAccepted.length > 0) {
    lines.push("");
    lines.push(`\u{1F389} V\u1EEAA GIA NH\u1EACP TEAM TH\xC0NH C\xD4NG (${runLog.newlyAccepted.length}):`);
    runLog.newlyAccepted.slice(0, 8).forEach((u) => {
      lines.push(`  \u25B8 @${u} \u2192 K\xE8m ngay 7 ng\xE0y \u0111\u1EA7u & kh\xF3a l\u1ECBch LIVE \u2265 1h/ng\xE0y!`);
    });
  }
  if (runLog.trialStuck.length > 0) {
    lines.push("");
    lines.push(`\u{1F4FA} IDOL M\u1EDAI C\u1EA6N M\u1EDE LIVE NGAY \u2014 K\u1EB8T TH\u1EEC TH\xC1CH 10p/30p (${runLog.trialStuck.length}):`);
    runLog.trialStuck.slice(0, 8).forEach((u) => {
      lines.push(`  \u25B8 @${u} \u2192 Nh\u1EAFc m\u1EDF s\xF3ng \u0111\u1EE7 30 ph\xFAt \u0111\u1EC3 ch\xEDnh th\u1EE9c v\xE0o team!`);
    });
  }
  if (newPremiumCandidates.length > 0) {
    lines.push("");
    lines.push(`\u2B50 Ph\xE1t hi\u1EC7n ${newPremiumCandidates.length} \u1EE9ng vi\xEAn Cao c\u1EA5p (\u0111\xE3 gi\u1EEF l\u1EA1i cho anh duy\u1EC7t tay):`);
    newPremiumCandidates.slice(0, 5).forEach((p) => {
      lines.push(
        `  \u25B8 @${p.username} (${p.followers.toLocaleString("vi-VN")} FL${p.diamonds30d > 0 ? ` \xB7 ${p.diamonds30d.toLocaleString("vi-VN")} KC/30d` : ""})`
      );
    });
  }
  lines.push("");
  lines.push(`\u{1F6E1}\uFE0F \u0110\xE3 kh\xF3a b\u1EA3o v\u1EC7 v\xE9 Cao c\u1EA5p${state.premiumRemainingCount !== null ? ` (c\xF2n ${state.premiumRemainingCount} v\xE9)` : ""}`);
  lines.push(`\u{1F916} TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function buildDailyRecruiterWrapMessage(config, state, vnNow) {
  const invited = state.todayInvitedUsernames ?? [];
  const outreached = state.todayOutreachedUsernames ?? [];
  const accepted = state.todayAcceptedUsernames ?? [];
  const trialStuck = state.todayTrialStuckUsernames ?? [];
  const premCount = state.premiumCandidates.length;
  const hasActivity = state.sentTodayCount > 0 || state.outreachedTodayCount > 0 || accepted.length > 0 || trialStuck.length > 0;
  if (!hasActivity) return null;
  const lines = [];
  lines.push(`\u{1F91D} T\u1ED4NG K\u1EBET TUY\u1EC2N D\u1EE4NG IDOL H\xD4M NAY`);
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F0 20:00`);
  lines.push(`\u{1F3E2} Ph\xE2n b\u1ED5 \u0111\u1EA1i di\u1EC7n: ${config.assignToAgent || "samedia2312@gmail.com"}`);
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push("");
  lines.push(`\u{1F4CA} 1. K\u1EBET QU\u1EA2 CH\u1EA0Y T\u1EF0 \u0110\u1ED8NG H\xD4M NAY`);
  lines.push(`\u2022 G\u1EEDi Th\u1EBB \u0110\u0103ng k\xFD (IM): ${state.outreachedTodayCount} / ${config.maxOutreachPerDay} b\u1EA1n`);
  lines.push(`\u2022 G\u1EEDi L\u1EDDi m\u1EDDi H\u0110 ${config.contractYears} n\u0103m: ${state.sentTodayCount} / ${config.maxInvitesPerDay} b\u1EA1n (L\u1EDDi m\u1EDDi th\u01B0\u1EDDng)`);
  lines.push(
    `\u2022 V\xE9 Cao c\u1EA5p \u0111ang b\u1EA3o v\u1EC7: ${state.premiumRemainingCount !== null ? `C\xF2n ${state.premiumRemainingCount} v\xE9` : "\u0110ang kh\xF3a an to\xE0n"}`
  );
  if (invited.length > 0) {
    lines.push("");
    lines.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
    lines.push(`\u2705 2. \u0110\xC3 G\u1EECI L\u1EDCI M\u1EDCI CH\xCDNH TH\u1EE8C (${invited.length})`);
    invited.slice(0, 15).forEach((u, i) => lines.push(`  ${i + 1}. @${u}`));
  }
  if (accepted.length > 0) {
    lines.push("");
    lines.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
    lines.push(`\u{1F389} 3. V\u1EEAA GIA NH\u1EACP TEAM TH\xC0NH C\xD4NG (${accepted.length})`);
    accepted.slice(0, 10).forEach((u) => {
      lines.push(`  \u25B8 @${u} \u2192 K\xE8m 7 ng\xE0y \u0111\u1EA7u & nh\u1EAFc LIVE \u2265 1h/ng\xE0y (phi\xEAn \u2265 25p)`);
    });
  }
  if (trialStuck.length > 0) {
    lines.push("");
    lines.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
    lines.push(`\u26A0\uFE0F 4. C\u1EA6N NH\u1EAEC \u2014 K\u1EB8T TH\u1EEC TH\xC1CH LIVE 10p/30p (${trialStuck.length})`);
    trialStuck.slice(0, 10).forEach((u) => {
      lines.push(`  \u25B8 @${u} \u2192 Nh\u1EAFc m\u1EDF s\xF3ng \u0111\u1EE7 30p \u0111\u1EC3 ho\xE0n t\u1EA5t gia nh\u1EADp`);
    });
  }
  if (premCount > 0) {
    lines.push("");
    lines.push(`\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500`);
    lines.push(`\u2B50 5. \u1EE8NG VI\xCAN CAO C\u1EA4P CH\u1EDC ANH DUY\u1EC6T (${premCount})`);
    state.premiumCandidates.slice(0, 5).forEach((p) => {
      lines.push(
        `  \u25B8 @${p.username} (${p.followers.toLocaleString("vi-VN")} FL${p.diamonds30d > 0 ? ` \xB7 ${p.diamonds30d.toLocaleString("vi-VN")} KC/30d` : ""})`
      );
    });
  }
  if (outreached.length > 0 && invited.length === 0) {
    lines.push("");
    lines.push(`\u{1F4AC} M\u1EDBi nh\u1EAFn Th\u1EBB \u0110\u0103ng k\xFD cho: ${outreached.slice(0, 8).map((u) => `@${u}`).join(", ")}${outreached.length > 8 ? ` (+${outreached.length - 8})` : ""}`);
  }
  lines.push("");
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push(`\u{1F6E1}\uFE0F \u0110\xE3 kh\xF3a b\u1EA3o v\u1EC7 v\xE9 Cao c\u1EA5p \xB7 Kh\xF4ng m\u1EDDi tr\xF9ng`);
  lines.push(`\u{1F916} TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function diffUnreadImReplies(unreadRaw, prevState, vnNow) {
  const seen = new Set(prevState.seenImReplyKeys || []);
  const nowVn = `${vnNow.displayDate} ${vnNow.timeStr}`;
  const newReplies = [];
  for (const item of unreadRaw) {
    const sender = String(item.sender || "").trim();
    const snippet = String(item.snippet || "").trim();
    if (!sender) continue;
    const low = snippet.toLowerCase();
    if (low.startsWith("b\u1EA1n:") || low.startsWith("you:") || low.includes("ch\xE0o b\u1EA1n! m\xECnh l\xE0 \u0111\u1EA1i di\u1EC7n c\xF4ng ty sa media") || low.includes("ch\xE0o b\u1EA1n! m\xECnh b\xEAn sa media") || low === "\u0111\u0103ng k\xFD gia nh\u1EADp \u0111\u1EA1i l\xFD") {
      continue;
    }
    const dedupKey = `${sender.toLowerCase()}|${snippet.slice(0, 60).toLowerCase()}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    newReplies.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender,
      snippet: snippet || "(Tin nh\u1EAFn m\u1EDBi ch\u01B0a \u0111\u1ECDc)",
      timeText: String(item.timeText || "").trim(),
      detectedAtVn: nowVn
    });
  }
  const nextSeenKeys = Array.from(seen).slice(-400);
  const nextRecentReplies = [...newReplies, ...prevState.recentImReplies || []].slice(0, 25);
  if (newReplies.length === 0) {
    return { newReplies, nextSeenKeys, nextRecentReplies, zaloMessage: null };
  }
  const lines = [];
  lines.push(`\u{1F4AC} \u1EE8NG VI\xCAN V\u1EEAA NH\u1EAEN L\u1EA0I TR\xCAN BACKSTAGE IM (${vnNow.timeStr})`);
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate} \xB7 Ph\xE1t hi\u1EC7n ${newReplies.length} tin ch\u01B0a \u0111\u1ECDc m\u1EDBi`);
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  newReplies.slice(0, 8).forEach((r, idx) => {
    const timePart = r.timeText ? ` (${r.timeText})` : "";
    lines.push(`  ${idx + 1}. ${r.sender}${timePart}`);
    lines.push(`     \u21B3 "${r.snippet.slice(0, 120)}"`);
  });
  lines.push("");
  lines.push(`\u{1F449} V\xE0o Backstage \u2192 Tin nh\u1EAFn t\u1EE9c th\xEC tr\u1EA3 l\u1EDDi ngay trong 5 ph\xFAt (nh\u1EA5n m\u1EA1nh mi\u1EC5n ph\xED 100%, kh\xF4ng c\u1EAFt % qu\xE0 & k\xE9o v\u1EC1 Zalo ch\u1ED1t)!`);
  lines.push(`\u{1F916} TikTok LIVE KPI Studio`);
  return {
    newReplies,
    nextSeenKeys,
    nextRecentReplies,
    zaloMessage: lines.join("\n").trim()
  };
}
function buildNewIdolOnboardingTracker(datasets, activeMonth, alertedIds = []) {
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  const curIdx = sorted.findIndex((d) => d.month === activeMonth);
  const cur = curIdx >= 0 ? sorted[curIdx] : sorted[sorted.length - 1];
  if (!cur) return { items: [], atRiskUnalerted: [] };
  const prev = curIdx > 0 ? sorted[curIdx - 1] : null;
  const prevSet = new Set((prev?.creators || []).map((c) => c.id.toLowerCase()));
  const alertedSet = new Set(alertedIds.map((id) => id.toLowerCase()));
  const items = [];
  for (const c of cur.creators) {
    if (!c.id || c.id === "-") continue;
    const isNewVsPrev = prev ? !prevSet.has(c.id.toLowerCase()) : false;
    const joinedMidMonth = c.eligibleDays > 0 && c.eligibleDays < cur.daysInMonth;
    if (!isNewVsPrev && !joinedMidMonth) continue;
    const joinDayOfMonth = joinedMidMonth ? Math.max(1, cur.daysInMonth - c.eligibleDays + 1) : 1;
    const daysSinceJoinedApprox = Math.max(0, cur.currentDay - joinDayOfMonth);
    let status;
    let statusLabel;
    let note;
    if (c.validLiveDays >= 3 || c.diamonds >= 2e3) {
      status = "thriving";
      statusLabel = "\u{1F525} \u0110\xE3 m\u1EDF s\xF3ng t\u1ED1t";
      note = `\u0110\u1EA1t ${c.diamonds.toLocaleString("vi-VN")} KC \xB7 ${c.validLiveDays}d/${c.liveHours.toFixed(1)}h \u2014 \u0111\u1EA9y gh\xE9p PK gi\u1EDD v\xE0ng l\xEAn B\u1EADc 2!`;
    } else if (c.validLiveDays >= 1 || c.liveHours >= 0.5) {
      status = "warming_up";
      statusLabel = "\u{1F7E1} \u0110ang ch\u1EA1y th\u1EED";
      note = `M\u1EDBi ${c.validLiveDays}d/${c.liveHours.toFixed(1)}h (${c.diamonds.toLocaleString("vi-VN")} KC) \u2014 v\xE0o ph\xF2ng ch\u1EC9nh g\xF3c m\xE1y & gh\xE9p PK 2v2 t\u1EADp s\u1EF1!`;
    } else {
      status = "at_risk_zero";
      statusLabel = "\u{1F6A8} Ch\u01B0a m\u1EDF s\xF3ng";
      note = daysSinceJoinedApprox >= 2 ? `\u0110\xE3 v\xE0o team ~${daysSinceJoinedApprox} ng\xE0y nh\u01B0ng 0d/0h LIVE \u2014 g\u1ECDi 1-1 k\xE8m m\u1EDF bu\u1ED5i \u0111\u1EA7u ngay k\u1EBBo b\u1ECF cu\u1ED9c!` : `M\u1EDBi gia nh\u1EADp \u2014 g\u1EEDi Checklist Bootcamp ng\xE0y 0 & ch\u1ED1t l\u1ECBch bu\u1ED5i LIVE \u0111\u1EA7u ti\xEAn!`;
    }
    items.push({
      creatorId: c.id,
      eligibleDays: c.eligibleDays,
      daysSinceJoinedApprox,
      diamonds: c.diamonds,
      validLiveDays: c.validLiveDays,
      liveHours: Math.round(c.liveHours * 10) / 10,
      status,
      statusLabel,
      note
    });
  }
  const order = {
    at_risk_zero: 1,
    warming_up: 2,
    thriving: 3
  };
  items.sort((a, b) => order[a.status] - order[b.status] || b.diamonds - a.diamonds);
  const atRiskUnalerted = items.filter(
    (it) => it.status === "at_risk_zero" && it.daysSinceJoinedApprox >= 2 && !alertedSet.has(it.creatorId.toLowerCase())
  );
  return { items, atRiskUnalerted };
}
function buildNewIdolOnboardingAlertMessage(atRisk, vnNow) {
  if (atRisk.length === 0) return null;
  const lines = [];
  lines.push(`\u{1F331} C\u1EA2NH B\xC1O BOOTCAMP 7 NG\xC0Y \u2014 IDOL M\u1EDAI CH\u01AFA M\u1EDE S\xD3NG (${vnNow.displayDate})`);
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push(`C\xF3 ${atRisk.length} Idol m\u1EDBi gia nh\u1EADp th\xE1ng n\xE0y \u0111\xE3 \u2265 48 gi\u1EDD nh\u01B0ng v\u1EABn 0 ng\xE0y / 0 gi\u1EDD LIVE:`);
  atRisk.slice(0, 8).forEach((it, idx) => {
    lines.push(
      `  ${idx + 1}. @${it.creatorId} (v\xE0o ~${it.daysSinceJoinedApprox} ng\xE0y \xB7 ${it.validLiveDays}d/${it.liveHours}h \xB7 ${it.diamonds} KC)`
    );
  });
  lines.push("");
  lines.push(`\u{1F449} Qu\u1EA3n l\xFD g\u1ECDi/nh\u1EAFn 1-1 k\xE8m m\u1EDF phi\xEAn \u0111\u1EA7u + gh\xE9p 1 k\xE8o PK t\u1EADp s\u1EF1 ngay k\u1EBBo 50% Idol m\u1EDBi n\u1EA3n b\u1ECF cu\u1ED9c nh\xE9!`);
  lines.push(`\u{1F916} TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function buildReferralAnnouncementMessage(zaloPhone = DEFAULT_CONTACT_ZALO_PHONE) {
  const cleanPhone = (zaloPhone || DEFAULT_CONTACT_ZALO_PHONE).trim();
  return [
    `\u{1F381} CH\u01AF\u01A0NG TR\xCCNH TH\u01AF\u1EDENG N\xD3NG "IDOL GI\u1EDAI THI\u1EC6U IDOL" \u2014 SA MEDIA`,
    `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
    `Ch\xE0o c\u1EA3 nh\xE0! Team SA MEDIA \u0111ang m\u1EDF r\u1ED9ng \u0111\u1ED9i h\xECnh LIVE n\u0103m m\u1EDBi v\xE0 d\xE0nh ri\xEAng qu\u1EF9 th\u01B0\u1EDFng n\xF3ng cho c\xE1c b\u1EA1n gi\u1EDBi thi\u1EC7u b\u1EA1n b\xE8/ng\u01B0\u1EDDi quen th\xEDch n\xF3i chuy\u1EC7n, ca h\xE1t, gi\u1EA3i tr\xED v\xE0o team c\xF9ng ch\u1EA1y:`,
    ``,
    `\u{1F4B0} M\u1ED0C 1 \u2014 TH\u01AF\u1EDENG NGAY 300.000 VN\u0110:`,
    `  \u2022 B\u1EA1n \u0111\u01B0\u1EE3c gi\u1EDBi thi\u1EC7u v\xE0o team, ho\xE0n th\xE0nh 7 ng\xE0y LIVE h\u1EE3p l\u1EC7 (15 gi\u1EDD) v\xE0 \u0111\u1EA1t t\u1ED1i thi\u1EC3u 5.000 KC.`,
    ``,
    `\u{1F525} M\u1ED0C 2 \u2014 TH\u01AF\u1EDENG TH\xCAM 1.000.000 VN\u0110 (T\u1ED4NG 1.300.000 VN\u0110/NG\u01AF\u1EDCI):`,
    `  \u2022 B\u1EA1n \u0111\u01B0\u1EE3c gi\u1EDBi thi\u1EC7u ch\u1EA1m m\u1ED1c B\u1EADc 2 (80.000 KC) trong 2 th\xE1ng \u0111\u1EA7u!`,
    ``,
    `\u2728 Quy\u1EC1n l\u1EE3i cho ng\u01B0\u1EDDi m\u1EDBi:`,
    `  \u2022 Mi\u1EC5n ph\xED 100% \u2014 KH\xD4NG c\u1EAFt b\u1EA5t k\u1EF3 % kim c\u01B0\u01A1ng n\xE0o c\u1EE7a Idol.`,
    `  \u2022 H\u1ED7 tr\u1EE3 m\u1EDF quy\u1EC1n LIVE kh\xF4ng c\u1EA7n 1.000 FL, gh\xE9p k\xE8o PK \u0111\u1EC1u m\u1ED7i t\u1ED1i, x\u1EED l\xFD vi ph\u1EA1m 1-1.`,
    ``,
    `\u{1F4F2} Ai c\xF3 b\u1EA1n mu\u1ED1n tham gia ch\u1EC9 c\u1EA7n nh\u1EAFn th\u1EB3ng Zalo anh: ${cleanPhone} (k\xE8m ID TikTok b\u1EA1n \u0111\xF3) \u0111\u1EC3 anh h\u1ED7 tr\u1EE3 v\xE0o team & ghi nh\u1EADn th\u01B0\u1EDFng n\xF3ng ngay nh\xE9! \u{1F4AA}`
  ].join("\n");
}

// src/engine/revenueAccelerator.ts
function stripUsdStrict2(text) {
  return text.replace(/\$[\d.,]+/g, "").replace(/\$/g, "").trim();
}
function computeAgencyPaceTrend(dataset) {
  const snaps = dataset.syncSnapshots;
  if (!snaps) return { earlyDailyAvgKc: null, recentDailyAvgKc: null, paceChangePct: null };
  const dates = Object.keys(snaps).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d.startsWith(dataset.month)).sort();
  if (dates.length < 4) {
    return { earlyDailyAvgKc: null, recentDailyAvgKc: null, paceChangePct: null };
  }
  const totals = dates.map((d) => {
    let sum = 0;
    for (const rec of Object.values(snaps[d] || {})) {
      sum += Number(rec.diamonds || 0);
    }
    const dayNum = parseInt(d.slice(8, 10), 10) || 1;
    return { date: d, dayNum, sum };
  });
  const latestPoint = totals[totals.length - 1];
  const recentAnchorIdx = Math.max(0, totals.length - 5);
  const recentAnchor = totals[recentAnchorIdx];
  const targetEarlyDay = Math.min(8, Math.max(3, Math.floor(latestPoint.dayNum / 2)));
  const earlyCandidates = totals.slice(0, Math.max(1, recentAnchorIdx));
  let earlyPoint = earlyCandidates[0];
  let bestDist = Math.abs(earlyPoint.dayNum - targetEarlyDay);
  for (const pt of earlyCandidates) {
    const dist = Math.abs(pt.dayNum - targetEarlyDay);
    if (dist < bestDist) {
      bestDist = dist;
      earlyPoint = pt;
    }
  }
  const earlyDays = Math.max(1, earlyPoint.dayNum);
  const earlyDailyAvgKc = Math.round(earlyPoint.sum / earlyDays);
  const recentDays = Math.max(1, latestPoint.dayNum - recentAnchor.dayNum);
  const recentDelta = Math.max(0, latestPoint.sum - recentAnchor.sum);
  const recentDailyAvgKc = Math.round(recentDelta / recentDays);
  const paceChangePct = earlyDailyAvgKc > 0 ? Math.round((recentDailyAvgKc - earlyDailyAvgKc) / earlyDailyAvgKc * 1e3) / 10 : null;
  return { earlyDailyAvgKc, recentDailyAvgKc, paceChangePct };
}
function computeNextRetroactiveTierJump(ev) {
  const c = ev.creator;
  if (c.prevMonthTier >= 2 && ev.currentTier < c.prevMonthTier) {
    const targetKc = getMinDiamondsForTier(c.prevMonthTier);
    const gapKc = Math.max(0, targetKc - c.diamonds);
    const gainUsd = floorCents(targetKc * DIAMOND_TO_USD * TIER_MAINTAIN_RATE);
    return {
      label: `Gi\u1EEF B${c.prevMonthTier} (0%\u21922.5%)`,
      gapKc,
      gainUsd
    };
  }
  const nextTier = ev.currentTier + 1;
  if (ev.tierRate < TIER_UP_RATE && nextTier <= 10 && nextTier > c.prevMonthTier) {
    const targetKc = getMinDiamondsForTier(nextTier);
    const gapKc = Math.max(0, targetKc - c.diamonds);
    const newBonus = floorCents(targetKc * DIAMOND_TO_USD * TIER_UP_RATE);
    const gainUsd = Math.max(0, floorCents(newBonus - ev.tierBonus));
    const fromRate = ev.tierRate === 0 ? "0%" : "2.5%";
    return {
      label: `L\xEAn B${nextTier} (${fromRate}\u21924%)`,
      gapKc,
      gainUsd
    };
  }
  return { label: null, gapKc: null, gainUsd: null };
}
function buildAgencyXRayReport(params) {
  const { dataset, snapshot, dailyLedger, coachConfig } = params;
  const nowDate = params.nowDate ?? /* @__PURE__ */ new Date();
  const rtIndex = indexRealtimeRecords(snapshot, 20 * 6e4, nowDate.getTime());
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn
  }) : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effDataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(effDataset, nowDate));
  const elapsedDays = Math.max(1, effDataset.currentDay);
  const paceFactor = effDataset.daysInMonth / Math.min(elapsedDays, effDataset.daysInMonth);
  const records = [];
  const counts = {
    pillar_slump: 0,
    pk_goldmine: 0,
    low_efficiency: 0,
    churned_from_prev: 0,
    star_performer: 0,
    inactive_zero: 0
  };
  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    const cid = normalizeIdolHandle(c.id);
    const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : void 0;
    const pkSharePct = c.diamonds > 0 ? Math.round(c.battleDiamonds / c.diamonds * 100) : 0;
    const kcPerHour = c.liveHours >= 0.25 ? Math.round(c.diamonds / c.liveHours) : 0;
    const projectedKc = Math.round(c.diamonds * paceFactor);
    const retro = computeNextRetroactiveTierJump(ev);
    let category;
    let categoryLabel;
    let actionAdvice;
    if (c.prevMonthDiamonds >= 8e3 && c.diamonds < 2e3) {
      category = "churned_from_prev";
      categoryLabel = "\u{1F6A8} R\u1EDBt t\u1EEB th\xE1ng tr\u01B0\u1EDBc";
      counts.churned_from_prev += 1;
      actionAdvice = `Th\xE1ng tr\u01B0\u1EDBc ${formatDiamonds(c.prevMonthDiamonds)} KC (B${c.prevMonthTier}) \u2192 th\xE1ng n\xE0y ${formatDiamonds(c.diamonds)} KC. G\u1ECDi 1-1 ngay \u0111\u1EC3 t\xECm l\xFD do ngh\u1EC9 & k\xE9o quay l\u1EA1i!`;
    } else if (c.diamonds > 0 && (c.prevMonthTier >= 2 && ev.currentTier < c.prevMonthTier || c.prevMonthDiamonds >= 8e4 && projectedKc < c.prevMonthDiamonds * 0.8)) {
      category = "pillar_slump";
      categoryLabel = "\u{1F31F} Tr\u1EE5 c\u1ED9t gi\u1EA3m nh\u1ECBp";
      counts.pillar_slump += 1;
      const dailyNeed = retro.gapKc ? Math.ceil(retro.gapKc / remainingDays) : 0;
      const midTrap = c.prevMonthTier - ev.currentTier >= 2 ? ` (L\u01B0u \xFD: l\xEAn B${ev.currentTier + 1} v\u1EABn 0% Qu\u1EF9 1 \u2014 ph\u1EA3i ch\u1EA1m h\u1EB3n B${c.prevMonthTier} m\u1EDBi \u0103n 2.5%!)` : "";
      actionAdvice = retro.gapKc && retro.gainUsd ? `\u0110ang t\u1EE5t B${c.prevMonthTier}\u2192B${ev.currentTier} (0% Qu\u1EF9 1). C\u1EA7n ~${formatDiamonds(dailyNeed)}/ng\xE0y \u0111\u1EC3 gi\u1EEF B${c.prevMonthTier} (+${formatUsd(retro.gainUsd)}) \u2014 n\u1EBFu qu\xE1 s\u1EE9c th\xEC bu\xF4ng l\xE0m b\xE0n \u0111\u1EA1p 4% th\xE1ng sau${midTrap}.` : `Nh\u1ECBp th\xE1ng n\xE0y th\u1EA5p h\u01A1n th\xE1ng tr\u01B0\u1EDBc (${formatDiamonds(c.prevMonthDiamonds)} KC). Ch\u1ED1t 2 tr\u1EADn PK \u0110inh/tu\u1EA7n khung 21h30 & b\xE1o tr\u01B0\u1EDBc fan VIP 24h!`;
    } else if (c.diamonds >= 15e3 && pkSharePct < 50 || ev.tierRate < TIER_UP_RATE && retro.gapKc !== null && retro.gapKc > 0 && retro.gapKc <= 55e3 && c.diamonds >= 25e3) {
      category = "pk_goldmine";
      categoryLabel = "\u{1F48E} M\u1ECF v\xE0ng PK / C\u1EADn 4%";
      counts.pk_goldmine += 1;
      if (pkSharePct < 45) {
        actionAdvice = `Qu\xE0 t\u1EF1 nhi\xEAn c\u1EF1c m\u1EA1nh (${formatDiamonds(c.diamonds)} KC, ch\u1EC9 ${pkSharePct}% PK)! Gh\xE9p k\xE8o PK giao l\u01B0u \u0111\xFAng t\u1EC7p \u0111\u1EC3 \u0111\u1EA9y th\xEAm ${retro.gapKc ? formatDiamonds(retro.gapKc) : "30K"} KC ch\u1ED1t ${retro.label || "B\u1EADc m\u1EDBi 4%"}${retro.gainUsd ? ` (+${formatUsd(retro.gainUsd)})` : ""}!`;
      } else {
        actionAdvice = `C\u1EADn ng\u01B0\u1EE1ng h\u1ED3i t\u1ED1 4%! Ch\u1EC9 thi\u1EBFu ${formatDiamonds(retro.gapKc || 0)} KC l\xE0 ${retro.label} (+${formatUsd(retro.gainUsd || 0)} Qu\u1EF9 1). \u01AFu ti\xEAn 1\u20132 k\xE8o PK gi\u1EDD v\xE0ng ch\u1ED1t ngay!`;
      }
    } else if ((c.liveHours >= 5 || c.validLiveDays >= 3) && kcPerHour < 250 && c.diamonds < 1e4) {
      category = "low_efficiency";
      categoryLabel = "\u{1F6E0}\uFE0F Ch\u0103m nh\u01B0ng sai c\xE1ch";
      counts.low_efficiency += 1;
      actionAdvice = `R\u1EA5t ch\u0103m (${c.validLiveDays}d/${formatHoursCeil(c.liveHours)}) nh\u01B0ng ch\u1EC9 \u0111\u1EA1t ${kcPerHour} KC/gi\u1EDD (${pkSharePct}% PK). Ng\u1EEBng ng\u1ED3i solo \u2014 gom v\xE0o ph\xF2ng PK 2v2 t\u1EADp s\u1EF1 c\xF3 qu\u1EA3n l\xFD d\u1EABn nh\u1ECBp + \u0111\u0103ng video ng\u1EAFn tr\u01B0\u1EDBc khi m\u1EDF LIVE 30p!`;
    } else if (c.diamonds > 0 || c.liveHours > 0) {
      category = "star_performer";
      categoryLabel = "\u{1F525} \u0110ang ch\u1EA1y t\u1ED1t";
      counts.star_performer += 1;
      if (ev.tierRate >= TIER_UP_RATE) {
        actionAdvice = `\u0110ang \u0103n tr\u1ECDn 4% Qu\u1EF9 1 (${formatDiamonds(c.diamonds)} KC \xB7 ${kcPerHour} KC/h). Gi\u1EEF \u0111\u1EC1u l\u1ECBch gi\u1EDD v\xE0ng & gh\xE9p k\xE9o ch\xE9o \u0111\u1EC3 m\u1EDF Qu\u1EF9 3 to\xE0n \u0111\u1EA1i l\xFD!`;
      } else if (retro.gapKc && retro.gainUsd) {
        actionAdvice = `Phong \u0111\u1ED9 \u1ED5n (${kcPerHour} KC/h \xB7 ${pkSharePct}% PK). Thi\u1EBFu ${formatDiamonds(retro.gapKc)} KC l\xE0 ${retro.label} (+${formatUsd(retro.gainUsd)}) \u2014 l\xEAn k\xE8o PK \u0110inh cu\u1ED1i tu\u1EA7n!`;
      } else {
        actionAdvice = `Duy tr\xEC nh\u1ECBp LIVE \u0111\u1EC1u khung gi\u1EDD v\xE0ng 20h\u201323h30 (${kcPerHour} KC/h).`;
      }
    } else {
      category = "inactive_zero";
      categoryLabel = "\u{1F4A4} Ch\u01B0a m\u1EDF s\xF3ng";
      counts.inactive_zero += 1;
      actionAdvice = `0 KC / 0h th\xE1ng n\xE0y. Nh\u1EAFn ki\u1EC3m tra 1 l\u1EA7n: \u0111\u01B0a v\xE0o Bootcamp 7 ng\xE0y ho\u1EB7c l\u1ECDc kh\u1ECFi nh\xF3m \u01B0u ti\xEAn.`;
    }
    records.push({
      creatorId: c.id,
      category,
      categoryLabel,
      diamonds: c.diamonds,
      battleDiamonds: c.battleDiamonds,
      pkSharePct,
      liveHours: Math.round(c.liveHours * 100) / 100,
      validLiveDays: c.validLiveDays,
      kcPerHour,
      prevMonthTier: c.prevMonthTier,
      currentTier: ev.currentTier,
      prevMonthDiamonds: c.prevMonthDiamonds,
      tierRatePct: Math.round(ev.tierRate * 1e3) / 10,
      nextRetroJumpLabel: retro.label,
      nextRetroJumpGapKc: retro.gapKc,
      nextRetroJumpUsd: retro.gainUsd,
      actionAdvice,
      isLiveNow: Boolean(rt?.isLive),
      viewersNow: rt?.viewers ?? 0,
      todayMinutes: rt?.todayLiveMinutes ?? 0,
      todayDiamonds: rt?.diamondsToday ?? 0
    });
  }
  const catOrder = {
    pk_goldmine: 1,
    pillar_slump: 2,
    churned_from_prev: 3,
    low_efficiency: 4,
    star_performer: 5,
    inactive_zero: 6
  };
  records.sort(
    (a, b) => catOrder[a.category] - catOrder[b.category] || b.diamonds - a.diamonds || b.prevMonthDiamonds - a.prevMonthDiamonds || b.liveHours - a.liveHours
  );
  const pkPairings = buildSmartPkPairings(records);
  const liveStrugglesNow = findCurrentLiveStruggles({
    records,
    snapshot,
    minMinutes: coachConfig?.liveStruggleMinMinutes ?? 45,
    maxKc: coachConfig?.liveStruggleMaxKc ?? 100,
    minViewers: coachConfig?.liveStruggleMinViewers ?? 5,
    nowMs: nowDate.getTime()
  });
  const pace = computeAgencyPaceTrend(dataset);
  const activeCreators = records.filter((r) => r.diamonds > 0 || r.liveHours > 0).length;
  const zeroKcCreators = records.filter((r) => r.diamonds === 0).length;
  const agencyPkSharePct = summary.totalDiamonds > 0 ? Math.round(summary.totalBattleDiamonds / summary.totalDiamonds * 1e3) / 10 : 0;
  return {
    month: dataset.month,
    totalCreators: records.length,
    activeCreators,
    zeroKcCreators,
    agencyPkSharePct,
    earlyDailyAvgKc: pace.earlyDailyAvgKc,
    recentDailyAvgKc: pace.recentDailyAvgKc,
    paceChangePct: pace.paceChangePct,
    counts,
    records,
    pkPairings,
    liveStrugglesNow
  };
}
function buildSmartPkPairings(records) {
  const pairings = [];
  const pkPillars = records.filter((r) => r.diamonds >= 6e4 && r.pkSharePct >= 65 && r.kcPerHour >= 900).sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.kcPerHour - a.kcPerHour);
  const goldmines = records.filter((r) => r.category === "pk_goldmine").sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.diamonds - a.diamonds);
  if (pkPillars.length > 0 && goldmines.length > 0) {
    const pillar = pkPillars[0];
    const gem = goldmines.find((g) => g.creatorId !== pillar.creatorId);
    if (gem) {
      const pair = [pillar, gem];
      pairings.push({
        type: "cross_pull",
        typeLabel: "\u{1F91D} K\xE8o K\xE9o Ch\xE9o (Tr\u1EE5 c\u1ED9t k\xE9o M\u1ECF v\xE0ng 4%)",
        idols: pair.map((p) => p.creatorId),
        onlineCount: pair.filter((p) => p.isLiveNow).length,
        reason: `@${pillar.creatorId} (${pillar.pkSharePct}% PK, ${pillar.kcPerHour} KC/h) k\xE9o k\xE8o giao l\u01B0u cho @${gem.creatorId} (${gem.pkSharePct}% PK${gem.nextRetroJumpLabel ? ` \xB7 ${gem.nextRetroJumpLabel}` : ""}) \u0111\u1EC3 k\xE9o fan VIP ch\xE9o & b\u1EADt 4%!`,
        suggestedSlot: "21:00 \u2013 22:00"
      });
    }
  }
  const peerPool = records.filter((r) => r.diamonds >= 35e3 && r.kcPerHour >= 500).sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.diamonds - a.diamonds);
  const usedFirstPair = new Set(pairings[0]?.idols || []);
  const peerCandidates = peerPool.filter((p) => !usedFirstPair.has(p.creatorId));
  const finalPeers = peerCandidates.length >= 2 ? peerCandidates.slice(0, 2) : peerPool.slice(0, 2);
  if (finalPeers.length >= 2) {
    pairings.push({
      type: "peer_pk",
      typeLabel: "\u2694\uFE0F K\xE8o PK C\xE2n S\u1EE9c (\u0110\u1EA9y Qu\u1EF9 1 + Qu\u1EF9 3)",
      idols: finalPeers.map((p) => p.creatorId),
      onlineCount: finalPeers.filter((p) => p.isLiveNow).length,
      reason: `@${finalPeers[0].creatorId} (${finalPeers[0].kcPerHour} KC/h) \u0111\u1EA5u @${finalPeers[1].creatorId} (${finalPeers[1].kcPerHour} KC/h) \u2014 ngang t\u1EA7m d\u1EC5 l\xEAn nhi\u1EC7t, h\u1EB9n tr\u01B0\u1EDBc fan 24h \u0111\u1EC3 b\xF9ng n\u1ED5 Qu\u1EF9 3!`,
      suggestedSlot: "21:30 \u2013 22:30"
    });
  }
  const rookies = records.filter((r) => r.category === "low_efficiency").sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.liveHours - a.liveHours).slice(0, 4);
  if (rookies.length >= 2) {
    pairings.push({
      type: "rookie_2v2",
      typeLabel: "\u{1F393} Ph\xF2ng PK 2v2 T\u1EADp S\u1EF1 (C\u1EE9u nh\xF3m ch\u0103m \xEDt KC)",
      idols: rookies.map((r) => r.creatorId),
      onlineCount: rookies.filter((r) => r.isLiveNow).length,
      reason: `Gom ${rookies.map((r) => `@${r.creatorId}`).join(", ")} \u0111\xE1nh 2v2 c\xF3 qu\u1EA3n l\xFD d\u1EABn nh\u1ECBp + qu\xE0 m\u1ED3i nh\u1ECF \u0111\u1EC3 k\xE9o m\u1EAFt xem, tr\xE1nh ng\u1ED3i solo 3 ti\u1EBFng tay tr\u1EAFng!`,
      suggestedSlot: "20:30 \u2013 21:30"
    });
  }
  return pairings;
}
function findCurrentLiveStruggles(params) {
  const { records, snapshot, minMinutes, maxKc, minViewers, nowMs } = params;
  const rtIndex = indexRealtimeRecords(snapshot, 15 * 6e4, nowMs);
  if (!rtIndex.fresh) return [];
  const byId = new Map(records.map((r) => [normalizeIdolHandle(r.creatorId), r]));
  const struggles = [];
  for (const [cid, rec] of rtIndex.byId.entries()) {
    if (!rec.isLive) continue;
    const xr = byId.get(cid);
    if (!xr) continue;
    const crossedMidnight = rec.liveDurationMinutes > 0 && rec.todayLiveMinutes + 10 < rec.liveDurationMinutes;
    const durForKc = crossedMidnight ? rec.todayLiveMinutes : Math.max(rec.liveDurationMinutes || 0, rec.todayLiveMinutes || 0);
    const durForViewers = Math.max(rec.liveDurationMinutes || 0, rec.todayLiveMinutes || 0);
    const isLowKc = durForKc >= minMinutes && rec.diamondsToday < maxKc;
    const isLowViewers = !crossedMidnight && durForViewers >= 30 && rec.viewers < minViewers && rec.diamondsToday < 300;
    if (!isLowKc && !isLowViewers) continue;
    struggles.push({
      creatorId: xr.creatorId,
      liveDurationMinutes: rec.liveDurationMinutes || durForViewers,
      todayLiveMinutes: rec.todayLiveMinutes,
      diamondsToday: rec.diamondsToday,
      viewers: rec.viewers,
      reason: isLowKc && isLowViewers ? "both" : isLowKc ? "low_kc" : "low_viewers",
      kcPerHourHistorical: xr.kcPerHour,
      pkSharePct: xr.pkSharePct
    });
  }
  return struggles.sort((a, b) => b.liveDurationMinutes - a.liveDurationMinutes);
}
function detectLiveStruggleAlerts(params) {
  const { dataset, snapshot, dailyLedger, config, state, vnNow } = params;
  const nowMs = params.nowMs ?? Date.now();
  const report = buildAgencyXRayReport({
    dataset,
    snapshot,
    dailyLedger,
    coachConfig: config,
    nowDate: new Date(nowMs)
  });
  const allStruggles = report.liveStrugglesNow;
  if (!config.liveStruggleAlertEnabled || allStruggles.length === 0 || vnNow.minutesSinceMidnight < 7 * 60 + 30) {
    return { allStruggles, alertsToSend: [] };
  }
  const isSameDay = state.lastRunDate === vnNow.dateStr;
  const sentToday = new Set(isSameDay ? state.liveStruggleSentToday || [] : []);
  const alertsToSend = [];
  for (const s of allStruggles) {
    const cid = normalizeIdolHandle(s.creatorId);
    if (sentToday.has(cid)) continue;
    const issueLabel = s.reason === "both" ? `m\u1EDBi ${s.diamondsToday} KC & ch\u1EC9 ${s.viewers} m\u1EAFt xem` : s.reason === "low_kc" ? `m\u1EDBi ${s.diamondsToday} KC (ch\u01B0a c\xF3 k\xE8o PK)` : `ch\u1EC9 ${s.viewers} m\u1EAFt xem`;
    const advice = s.kcPerHourHistorical >= 700 ? `Tr\u1EE5 c\u1ED9t th\u01B0\u1EDDng \u0111\u1EA1t ${s.kcPerHourHistorical} KC/h (${s.pkSharePct}% PK) nh\u01B0ng \u0111ang ng\u1ED3i solo! V\xE0o gh\xE9p ngay 1 k\xE8o PK \u0111\u1EC3 ph\xE1 b\u0103ng!` : `V\xE0o ph\xF2ng h\u1ED7 tr\u1EE3 m\u1EDF k\xE8o PK 2v2, nh\u1EAFc ch\u1EC9nh g\xF3c m\xE1y/\xE1nh s\xE1ng & th\u1EA3 qu\xE0 m\u1ED3i nh\u1ECF k\xE9o \u0111\u1EC1 xu\u1EA5t ngay trong phi\xEAn nh\xE9!`;
    const msg = [
      `\u{1F6A8} C\u1EE8U PH\xD2NG \u0110ANG LIVE \u2014 \u0110\xD3I KC / \xCDT M\u1EAET (${vnNow.timeStr})`,
      `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
      `\u2022 @${s.creatorId} \u0111ang LIVE \u0111\u01B0\u1EE3c ${s.liveDurationMinutes} ph\xFAt (t\u1ED5ng h\xF4m nay ${s.todayLiveMinutes}p) nh\u01B0ng ${issueLabel}.`,
      `\u{1F449} ${advice}`
    ].join("\n");
    alertsToSend.push({
      creatorId: s.creatorId,
      summary: `@${s.creatorId} \u0111ang LIVE ${s.liveDurationMinutes}p (${issueLabel})`,
      message: msg
    });
  }
  return { allStruggles, alertsToSend };
}
function buildPrimeTimeStageAndPkMessage(params) {
  const { dataset, snapshot, dailyLedger, vnNow } = params;
  const nowDate = params.nowDate ?? /* @__PURE__ */ new Date();
  const xray = buildAgencyXRayReport({ dataset, snapshot, dailyLedger, nowDate });
  const pillars = xray.records.filter(
    (r) => r.diamonds >= 2e4 || r.prevMonthTier >= 2 || r.prevMonthDiamonds >= 3e4
  );
  const livePillars = pillars.filter((r) => r.isLiveNow);
  const offPillars = pillars.filter((r) => !r.isLiveNow && r.diamonds > 0);
  const liveAll = xray.records.filter((r) => r.isLiveNow);
  const isEmptyStage = pillars.length >= 2 && livePillars.length < Math.min(2, Math.ceil(pillars.length / 2));
  const lines = [];
  lines.push(
    isEmptyStage ? `\u{1F6A8} B\xC1O \u0110\u1ED8NG TR\u1ED0NG S\xC2N GI\u1EDC V\xC0NG & G\u1EE2I \xDD GH\xC9P PK (${vnNow.timeStr})` : `\u{1F525} \u0110I\u1EC2M DANH GI\u1EDC V\xC0NG & G\u1EE2I \xDD GH\xC9P PK (${vnNow.timeStr})`
  );
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate} \xB7 \u0110ang LIVE: ${liveAll.length} Idol (${livePillars.length}/${pillars.length} tr\u1EE5 c\u1ED9t)`);
  if (xray.recentDailyAvgKc !== null && xray.earlyDailyAvgKc !== null && xray.paceChangePct !== null) {
    lines.push(
      `\u{1F4C9} Nh\u1ECBp doanh thu: ${formatDiamonds(xray.recentDailyAvgKc)} KC/ng\xE0y (so v\u1EDBi \u0111\u1EA7u th\xE1ng ${formatDiamonds(xray.earlyDailyAvgKc)}/ng\xE0y: ${xray.paceChangePct >= 0 ? "+" : ""}${xray.paceChangePct}%)`
    );
  }
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (liveAll.length > 0) {
    lines.push("");
    lines.push(`\u{1F7E2} \u0110ANG M\u1EDE S\xD3NG L\xDAC N\xC0Y (${liveAll.length}):`);
    liveAll.slice(0, 6).forEach((r) => {
      lines.push(
        `  \u2022 @${r.creatorId} \u2014 ${r.todayMinutes}p \xB7 ${r.viewersNow} m\u1EAFt \xB7 ${formatDiamonds(r.todayDiamonds)} KC h\xF4m nay`
      );
    });
  } else {
    lines.push("");
    lines.push(`\u26A0\uFE0F HI\u1EC6N CH\u01AFA C\xD3 IDOL N\xC0O M\u1EDE S\xD3NG V\xC0O KHUNG GI\u1EDC V\xC0NG!`);
  }
  if (offPillars.length > 0) {
    lines.push("");
    lines.push(`\u{1F534} TR\u1EE4 C\u1ED8T CH\u01AFA L\xCAN S\xD3NG GI\u1EDC V\xC0NG (${offPillars.length}):`);
    offPillars.slice(0, 6).forEach((r) => {
      const doneTag = r.todayMinutes >= 60 ? `\u0111\xE3 live ${r.todayMinutes}p s\u1EDBm h\u01A1n` : r.todayMinutes > 0 ? `m\u1EDBi ${r.todayMinutes}/60p` : "ch\u01B0a live h\xF4m nay";
      lines.push(`  \u25B8 @${r.creatorId} (${formatDiamonds(r.diamonds)} KC \xB7 ${doneTag})`);
    });
  }
  if (xray.pkPairings.length > 0) {
    lines.push("");
    lines.push(`\u{1F94A} G\u1EE2I \xDD GH\xC9P K\xC8O PK T\u0102NG DOANH THU T\u1ED0I NAY:`);
    xray.pkPairings.forEach((p, idx) => {
      const onlineTag = p.onlineCount > 0 ? ` [${p.onlineCount}/${p.idols.length} \u0111ang LIVE]` : "";
      lines.push(`  ${idx + 1}. ${p.typeLabel}${onlineTag} (${p.suggestedSlot})`);
      lines.push(`     \u2192 ${p.reason}`);
    });
  }
  lines.push("");
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  lines.push(`\u{1F916} Tr\u1EE3 L\xFD T\u0103ng Tr\u01B0\u1EDFng \xB7 TikTok LIVE KPI Studio`);
  return lines.join("\n").trim();
}
function buildDailyKcLeaderboardMessage(params) {
  const { dataset, snapshot, dailyLedger, vnNow } = params;
  const nowDate = params.nowDate ?? /* @__PURE__ */ new Date();
  const rtIndex = indexRealtimeRecords(snapshot, 60 * 6e4, nowDate.getTime());
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn
  }) : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effDataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(effDataset, nowDate));
  const lines = [];
  lines.push(`\u{1F3C6} B\u1EA2NG \u0110UA TOP KIM C\u01AF\u01A0NG & CH\u0102M CH\u1EC8 \u2014 TEAM SA MEDIA`);
  lines.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate} (${vnNow.timeStr}) \xB7 \u23F3 C\xF2n ${remainingDays} ng\xE0y trong ${effDataset.label}`);
  lines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  const agencyIds = new Set(effDataset.creators.map((c) => normalizeIdolHandle(c.id)));
  const todayTop = rtIndex.fresh ? Array.from(rtIndex.byId.values()).filter((r) => agencyIds.has(normalizeIdolHandle(r.creatorId)) && r.diamondsToday > 0).sort((a, b) => b.diamondsToday - a.diamondsToday).slice(0, 5) : [];
  if (todayTop.length > 0) {
    const medals = ["\u{1F947}", "\u{1F948}", "\u{1F949}", "4\uFE0F\u20E3", "5\uFE0F\u20E3"];
    lines.push("");
    lines.push(`\u26A1 TOP B\u1EE8T PH\xC1 H\xD4M NAY:`);
    todayTop.forEach((r, idx) => {
      lines.push(
        `  ${medals[idx] || "\u2022"} @${r.displayId}: +${formatDiamonds(r.diamondsToday)} KC (${r.todayLiveMinutes}p LIVE)`
      );
    });
  }
  const monthTop = [...summary.creatorEvaluations].filter((ev) => ev.creator.diamonds > 0).sort((a, b) => b.creator.diamonds - a.creator.diamonds).slice(0, 7);
  if (monthTop.length > 0) {
    const medals = ["\u{1F451}", "\u{1F948}", "\u{1F949}", "4\uFE0F\u20E3", "5\uFE0F\u20E3", "6\uFE0F\u20E3", "7\uFE0F\u20E3"];
    lines.push("");
    lines.push(`\u{1F48E} B\u1EA2NG V\xC0NG L\u0168Y K\u1EBE ${effDataset.label.toUpperCase()}:`);
    monthTop.forEach((ev, idx) => {
      const nextTarget = ev.nextTierTargetDiamonds;
      const pctStr = nextTarget && nextTarget > 0 ? ` (${Math.min(99, Math.round(ev.creator.diamonds / nextTarget * 100))}% t\u1EDBi B${ev.currentTier + 1})` : "";
      lines.push(
        `  ${medals[idx] || "\u2022"} @${ev.creator.id} \u2014 ${formatDiamonds(ev.creator.diamonds)} KC \xB7 B\u1EADc ${ev.currentTier}${pctStr}`
      );
    });
  }
  const doneToday = rtIndex.fresh ? Array.from(rtIndex.byId.values()).filter((r) => agencyIds.has(normalizeIdolHandle(r.creatorId)) && r.todayLiveMinutes >= 60).sort((a, b) => b.todayLiveMinutes - a.todayLiveMinutes) : [];
  if (doneToday.length > 0) {
    lines.push("");
    lines.push(
      `\u2B50 VINH DANH CH\u1ED0T NG\xC0Y H\u1EE2P L\u1EC6 H\xD4M NAY (${doneToday.length} b\u1EA1n \u2265 60 ph\xFAt):`
    );
    lines.push(
      `  ${doneToday.slice(0, 10).map((r) => `@${r.displayId} (${r.todayLiveMinutes}p)`).join(" \xB7 ")}`
    );
  }
  lines.push("");
  lines.push(`\u{1F525} C\u1EA3 nh\xE0 gi\u1EEF \u0111\u1EC1u khung gi\u1EDD v\xE0ng 20h\u201323h30 & nh\u1EAFn anh h\u1ED7 tr\u1EE3 gh\xE9p k\xE8o PK \u0111\u1EC3 c\xF9ng nhau l\xEAn b\u1EADc \u0111\u1EB9p th\xE1ng n\xE0y nh\xE9! \u{1F4AA}`);
  return stripUsdStrict2(lines.join("\n").trim());
}

// src/engine/ecosystemSync.ts
function stripUsdStrict3(text) {
  return text.replace(/\$[\d.,]+/g, "").replace(/\$/g, "").trim();
}
function buildEcosystemSyncAudit(params) {
  const { dataset, snapshot, mappedPrivateGroups } = params;
  const nowMs = params.nowMs ?? Date.now();
  const rtIndex = indexRealtimeRecords(snapshot, 4 * 60 * 6e4, nowMs);
  const port8080Available = rtIndex.fresh && rtIndex.byId.size > 0;
  const summary = evaluateMonth(dataset);
  const mappedById = new Map(
    (mappedPrivateGroups || []).map((m) => [normalizeIdolHandle(m.creatorId), m])
  );
  const bsSet = /* @__PURE__ */ new Set();
  let matchedCount = 0;
  const missingIn8080Active = [];
  const missingPrivateZaloGroup = [];
  const contractAlerts = [];
  const starBreakthroughWatch = [];
  const agentMap = /* @__PURE__ */ new Map();
  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    if (!c.id || c.id === "-") continue;
    const cid = normalizeIdolHandle(c.id);
    bsSet.add(cid);
    const rec = port8080Available ? rtIndex.byId.get(cid) : void 0;
    if (rec) {
      matchedCount += 1;
    } else if (port8080Available && (c.diamonds > 0 || c.validLiveDays > 0 || c.prevMonthDiamonds >= 5e3)) {
      missingIn8080Active.push({
        creatorId: c.id,
        diamonds: c.diamonds,
        validLiveDays: c.validLiveDays,
        liveHours: Math.round(c.liveHours * 10) / 10,
        prevMonthDiamonds: c.prevMonthDiamonds
      });
    }
    const agentLabel = rec?.agent && rec.agent.trim() || rec?.groupName && rec.groupName.trim() || c.manager && c.manager.trim() || "Ch\u01B0a g\xE1n qu\u1EA3n l\xFD";
    if (port8080Available && c.diamonds >= 5e3) {
      const m = mappedById.get(cid);
      if (m && !m.isSafePrivateGroup) {
        missingPrivateZaloGroup.push({
          creatorId: c.id,
          diamonds: c.diamonds,
          agent: agentLabel
        });
      }
    }
    if (rec && typeof rec.contractDaysLeft === "number" && rec.contractDaysLeft >= 0 && rec.contractDaysLeft <= 60 && (c.diamonds >= 1e4 || c.prevMonthDiamonds >= 15e3 || c.prevMonthTier >= 2)) {
      const urgency = rec.contractDaysLeft <= 14 ? "critical_14d" : rec.contractDaysLeft <= 30 ? "warning_30d" : "upcoming_60d";
      contractAlerts.push({
        creatorId: c.id,
        diamonds: c.diamonds,
        contractEnd: rec.contractEnd || `C\xF2n ${rec.contractDaysLeft} ng\xE0y`,
        contractDaysLeft: rec.contractDaysLeft,
        urgency,
        agent: agentLabel
      });
    }
    if ((c.starMaintainEligible || c.starBreakthroughEligible) && (c.diamonds >= 1e3 || c.prevMonthDiamonds >= 1e4)) {
      const kind = c.starMaintainEligible ? "maintain" : "breakthrough";
      const potentialExtraRatePct = kind === "maintain" ? 2 : 2.5;
      const alreadyEarnedRate = kind === "maintain" ? ev.starMaintainRate * 100 : (ev.activeInteractionRate + ev.consistentPresenceRate + ev.starBreakthroughRate) * 100;
      const remainingRate = Math.max(0, potentialExtraRatePct - alreadyEarnedRate);
      const potentialExtraUsd = floorCents(c.diamonds * DIAMOND_TO_USD * (remainingRate / 100));
      starBreakthroughWatch.push({
        creatorId: c.id,
        diamonds: c.diamonds,
        kind,
        starDays: c.starDays,
        activeInteractionDays: c.activeInteractionDays,
        consistentPresenceDays: c.consistentPresenceDays,
        longSessionRatePct: typeof c.longSessionRatePct === "number" && Number.isFinite(c.longSessionRatePct) ? c.longSessionRatePct : null,
        potentialExtraRatePct,
        potentialExtraUsd
      });
    }
    const bucket = agentMap.get(agentLabel) ?? {
      agentName: agentLabel,
      idolCount: 0,
      activeIdols: 0,
      totalDiamonds: 0,
      totalHours: 0,
      liveNowCount: 0,
      done60mTodayCount: 0,
      slumpingCount: 0
    };
    bucket.idolCount += 1;
    if (c.diamonds > 0 || c.validLiveDays > 0 || c.liveHours > 0) bucket.activeIdols += 1;
    bucket.totalDiamonds += c.diamonds;
    bucket.totalHours += c.liveHours;
    if (rec?.isLive) bucket.liveNowCount += 1;
    if (rec && rec.todayLiveMinutes >= 60) bucket.done60mTodayCount += 1;
    if (c.prevMonthTier >= 2 && ev.currentTier < c.prevMonthTier) bucket.slumpingCount += 1;
    agentMap.set(agentLabel, bucket);
  }
  let onlyIn8080Count = 0;
  if (port8080Available) {
    for (const cid of rtIndex.byId.keys()) {
      if (!bsSet.has(cid)) onlyIn8080Count += 1;
    }
  }
  missingIn8080Active.sort((a, b) => b.diamonds - a.diamonds || b.prevMonthDiamonds - a.prevMonthDiamonds);
  missingPrivateZaloGroup.sort((a, b) => b.diamonds - a.diamonds);
  contractAlerts.sort((a, b) => a.contractDaysLeft - b.contractDaysLeft || b.diamonds - a.diamonds);
  starBreakthroughWatch.sort((a, b) => b.diamonds - a.diamonds);
  const agentScorecards = Array.from(agentMap.values()).map((a) => ({
    agentName: a.agentName,
    idolCount: a.idolCount,
    activeIdols: a.activeIdols,
    totalDiamonds: a.totalDiamonds,
    avgKcPerHour: a.totalHours >= 0.5 ? Math.round(a.totalDiamonds / a.totalHours) : 0,
    liveNowCount: a.liveNowCount,
    done60mTodayCount: a.done60mTodayCount,
    slumpingCount: a.slumpingCount
  })).sort((a, b) => b.totalDiamonds - a.totalDiamonds || b.activeIdols - a.activeIdols);
  return {
    port8080Available,
    port8080FetchedAtVn: snapshot?.fetchedAtVn ?? null,
    backstageTotal: bsSet.size,
    port8080Total: port8080Available ? rtIndex.byId.size : 0,
    matchedCount,
    missingIn8080Active,
    missingPrivateZaloGroup,
    onlyIn8080Count,
    contractAlerts,
    agentScorecards,
    starBreakthroughWatch
  };
}
function detectContractRenewalAlerts(params) {
  const { audit, config, state, vnNow } = params;
  if (config.contractRenewalAlertEnabled === false || audit.contractAlerts.length === 0) {
    return { alertsToSend: [] };
  }
  const seen = new Set(state.contractAlertedKeys || []);
  const alertsToSend = [];
  for (const item of audit.contractAlerts) {
    const cid = normalizeIdolHandle(item.creatorId);
    const dedupKey = `${cid}_${item.urgency}`;
    if (seen.has(dedupKey)) continue;
    const tag = item.urgency === "critical_14d" ? "\u{1F6A8} KH\u1EA8N C\u1EA4P (\u2264 14 NG\xC0Y)" : item.urgency === "warning_30d" ? "\u26A0\uFE0F C\u1EA2NH B\xC1O (\u2264 30 NG\xC0Y)" : "\u{1F4C5} S\u1EAEP T\u1EDAI H\u1EA0N (\u2264 60 NG\xC0Y)";
    const msg = [
      `${tag} \u2014 H\u1EE2P \u0110\u1ED2NG IDOL S\u1EAEP H\u1EBET H\u1EA0N (${vnNow.displayDate})`,
      `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
      `\u2022 @${item.creatorId} (doanh s\u1ED1 th\xE1ng: ${formatDiamonds(item.diamonds)} KC \xB7 Ph\u1EE5 tr\xE1ch: ${item.agent})`,
      `\u2022 Th\u1EDDi h\u1EA1n H\u0110 (Port 8080): c\xF2n ${item.contractDaysLeft} ng\xE0y (h\u1EBFt h\u1EA1n: ${item.contractEnd}).`,
      `\u{1F449} Li\xEAn h\u1EC7 1-1 ch\u0103m s\xF3c & ch\u1ED1t gia h\u1EA1n s\u1EDBm k\u1EBBo \u0111\u1ED1i th\u1EE7 k\xE9o m\u1EA5t tr\u1EE5 c\u1ED9t nh\xE9!`
    ].join("\n");
    alertsToSend.push({
      creatorId: item.creatorId,
      dedupKey,
      summary: `H\u0110 @${item.creatorId} c\xF2n ${item.contractDaysLeft} ng\xE0y (${item.contractEnd})`,
      message: msg
    });
  }
  return { alertsToSend };
}
function buildPersonalViolationForwardMessages(params) {
  const { newViolations, mappedPrivateGroups, coachConfig, managementGroupId, vnNow } = params;
  if (!coachConfig.directIdolCoachingEnabled || coachConfig.forwardViolationToIdolEnabled === false || newViolations.length === 0) {
    return [];
  }
  const mgmtGid = String(managementGroupId || "").trim();
  const byId = new Map(mappedPrivateGroups.map((m) => [normalizeIdolHandle(m.creatorId), m]));
  const out = [];
  for (const v of newViolations) {
    const cid = normalizeIdolHandle(v.creatorId);
    if (!cid || /^\d+$/.test(cid) || cid.includes("backstage") || cid.includes("kh\xF4ng r\xF5")) {
      continue;
    }
    const target = byId.get(cid);
    if (!target || !target.isSafePrivateGroup || !target.optedIn || !target.groupId) {
      continue;
    }
    if (mgmtGid && target.groupId === mgmtGid) continue;
    const deadlineNote = v.appealDeadline ? `H\u1EA1n kh\xE1ng c\xE1o: ${v.appealDeadline}.` : "C\u1EA7n ki\u1EC3m tra & kh\xE1ng c\xE1o s\u1EDBm trong v\xF2ng 24 gi\u1EDD.";
    const msg = stripUsdStrict3(
      [
        `\u26A0\uFE0F NH\u1EAEC KH\u1EA8N PH\xD2NG LIVE \u2014 PH\xC1T HI\u1EC6N C\u1EA2NH B\xC1O T\u1EEA TIKTOK (${vnNow.timeStr})`,
        `Ch\xE0o em @${target.displayId}, h\u1EC7 th\u1ED1ng Backstage v\u1EEBa ghi nh\u1EADn 1 c\u1EA3nh b\xE1o tr\xEAn ph\xF2ng LIVE c\u1EE7a em:`,
        `\u2022 L\xFD do: ${v.reason}`,
        v.penalty ? `\u2022 H\xECnh th\u1EE9c: ${v.penalty}` : "",
        `\u2022 ${deadlineNote}`,
        `\u{1F449} Em \u0111i\u1EC1u ch\u1EC9nh ngay n\u1ED9i dung/g\xF3c m\xE1y tr\xE1nh b\u1ECB kh\xF3a phi\xEAn v\xE0 nh\u1EAFn ngay cho anh n\u1EBFu c\u1EA7n h\u1ED7 tr\u1EE3 g\u1EEDi kh\xE1ng c\xE1o 1-1 nh\xE9!`
      ].filter(Boolean).join("\n")
    );
    out.push({
      creatorId: target.displayId,
      targetGroupId: target.groupId,
      targetGroupName: target.groupName,
      summary: `Chuy\u1EC3n ti\u1EBFp c\u1EA3nh b\xE1o Vi ph\u1EA1m Backstage \u2192 nh\xF3m ri\xEAng @${target.displayId}`,
      message: msg
    });
  }
  return out;
}

// src/engine/watchdogEngine.ts
function getDefaultWatchdogConfig() {
  return {
    enabled: true,
    intervalMinutes: 60,
    quietHoursStart: "00:00",
    quietHoursEnd: "07:00",
    alertViolationsImmediate: true,
    alertAppealDeadline24h: true,
    alertScoreDrop: true,
    alertNoticeViolation: true,
    alertNoticeCreator: true,
    alertNoticeOperation: false
    // Operational notices summarized in 08:00 daily briefing to prevent spam
  };
}
function getInitialWatchdogState() {
  return {
    initialized: false,
    lastScanAtVn: null,
    lastScanTs: 0,
    lastStatus: "never",
    lastMessage: "Ch\u01B0a qu\xE9t th\xF4ng b\xE1o & vi ph\u1EA1m l\u1EA7n n\xE0o.",
    healthScore: null,
    unreadTotal: 0,
    unreadByCategory: { creator: 0, violation: 0, operation: 0 },
    seenNoticeIds: [],
    seenViolationStates: {},
    deadlineWarnedIds: [],
    latestNotices: [],
    latestViolations: [],
    alertHistory: []
  };
}
function toMin(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "00:00").trim());
  if (!m) return 0;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}
function isWithinQuietHours(vnNow, quietStart, quietEnd) {
  const s = toMin(quietStart);
  const e = toMin(quietEnd);
  if (s === e) return false;
  const cur = vnNow.minutesSinceMidnight;
  if (s < e) {
    return cur >= s && cur < e;
  }
  return cur >= s || cur < e;
}
function parseVnDateTimeMs(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3];
    const hh = (dmy[4] || "23").padStart(2, "0");
    const min = (dmy[5] || "59").padStart(2, "0");
    const sec = (dmy[6] || "00").padStart(2, "0");
    const parsed = Date.parse(`${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}+07:00`);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const iso = Date.parse(s);
  return Number.isFinite(iso) ? iso : null;
}
function isAppealOpenStatus(status) {
  const s = String(status || "").toLowerCase();
  return s.includes("\u0111ang m\u1EDF") || s.includes("c\xF3 th\u1EC3 khi\u1EBFu n\u1EA1i") || s.includes("open") || s.includes("ch\u01B0a khi\u1EBFu n\u1EA1i");
}
function diffAndBuildWatchdogAlerts(prevState, snapshot, config, vnNow, nowMs = Date.now(), dashboardUrl = "") {
  const alerts = [];
  const seenNotices = new Set(prevState.seenNoticeIds);
  const seenViolations = { ...prevState.seenViolationStates };
  const deadlineWarned = new Set(prevState.deadlineWarnedIds);
  const isBaselineInit = !prevState.initialized;
  if (!isBaselineInit && config.alertScoreDrop && prevState.healthScore !== null && snapshot.healthScore !== null && snapshot.healthScore < prevState.healthScore) {
    const drop = prevState.healthScore - snapshot.healthScore;
    alerts.push({
      kind: "score_drop",
      summary: `T\u1EE5t \u0111i\u1EC3m tu\xE2n th\u1EE7: ${prevState.healthScore} \u2192 ${snapshot.healthScore}/100 (-${drop})`,
      message: [
        `\u{1F6A8} C\u1EA2NH B\xC1O T\u1EE4T \u0110I\u1EC2M TU\xC2N TH\u1EE6`,
        `\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F0 ${vnNow.timeStr}`,
        `\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`,
        ``,
        `\u2022 \u0110i\u1EC3m c\u0169: ${prevState.healthScore}/100`,
        `\u2022 \u0110i\u1EC3m m\u1EDBi: ${snapshot.healthScore}/100 (-${drop} \u0111i\u1EC3m)`,
        ``,
        `\u{1F449} V\xE0o ngay "\u0110i\u1EC3m tu\xE2n th\u1EE7" & "Trung t\xE2m vi ph\u1EA1m" tr\xEAn Backstage \u0111\u1EC3 ki\u1EC3m tra v\xE0 khi\u1EBFu n\u1EA1i s\u1EDBm!`,
        dashboardUrl ? `\u{1F310} Web KPI: ${dashboardUrl}` : ""
      ].filter((x) => x !== void 0 && !(x === "" && !dashboardUrl)).join("\n").trim()
    });
  }
  for (const v of snapshot.violations) {
    const prevStatus = seenViolations[v.id];
    if (!isBaselineInit && config.alertViolationsImmediate) {
      if (prevStatus === void 0) {
        alerts.push({
          kind: "violation",
          summary: `Vi ph\u1EA1m m\u1EDBi: @${v.creatorId} \u2014 ${v.reason}`,
          message: [
            `\u{1F6A8} C\u1EA2NH B\xC1O VI PH\u1EA0M M\u1EDAI`,
            `\u{1F5D3}\uFE0F ${v.violationTime || `${vnNow.displayDate} ${vnNow.timeStr}`}`,
            `\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`,
            ``,
            `\u{1F464} Idol: @${v.creatorId}`,
            `\u{1F4CC} L\xFD do: ${v.reason}`,
            `\u26A0\uFE0F H\xECnh ph\u1EA1t: ${v.penalty || "Xem trong Trung t\xE2m vi ph\u1EA1m"}`,
            `\u{1F4CB} Tr\u1EA1ng th\xE1i: ${v.appealStatus || "M\u1EDBi ghi nh\u1EADn"}`,
            v.appealDeadline ? `\u23F0 H\u1EA1n khi\u1EBFu n\u1EA1i: ${v.appealDeadline}` : "",
            snapshot.healthScore !== null ? `\u{1F6E1}\uFE0F \u0110i\u1EC3m tu\xE2n th\u1EE7: ${snapshot.healthScore}/100` : "",
            ``,
            `\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`,
            `\u{1F449} Ki\u1EC3m tra & n\u1ED9p khi\u1EBFu n\u1EA1i s\u1EDBm \u0111\u1EC3 tr\xE1nh tr\u1EEB th\u01B0\u1EDFng th\xE1ng!`
          ].filter((line) => line !== null && line !== void 0).join("\n").replace(/\n{3,}/g, "\n\n").trim()
        });
      } else if (v.appealStatus && prevStatus !== v.appealStatus) {
        alerts.push({
          kind: "appeal_update",
          summary: `C\u1EADp nh\u1EADt khi\u1EBFu n\u1EA1i @${v.creatorId}: ${prevStatus} \u2192 ${v.appealStatus}`,
          message: [
            `\u2696\uFE0F C\u1EACP NH\u1EACT K\u1EBET QU\u1EA2 KHI\u1EBEU N\u1EA0I VI PH\u1EA0M \u2014 ${vnNow.displayDate} ${vnNow.timeStr}`,
            `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
            `\u2022 Idol: @${v.creatorId}`,
            `\u2022 L\xFD do vi ph\u1EA1m: ${v.reason}`,
            `\u2022 Tr\u1EA1ng th\xE1i: ${prevStatus} \u2192 ${v.appealStatus}`,
            v.penalty ? `\u2022 H\xECnh ph\u1EA1t g\u1ED1c: ${v.penalty}` : ""
          ].filter(Boolean).join("\n")
        });
      }
    }
    if (config.alertAppealDeadline24h && isAppealOpenStatus(v.appealStatus) && v.appealDeadline && !deadlineWarned.has(v.id)) {
      const deadlineMs = parseVnDateTimeMs(v.appealDeadline);
      if (deadlineMs !== null) {
        const hoursLeft = (deadlineMs - nowMs) / (1e3 * 60 * 60);
        if (hoursLeft > 0 && hoursLeft <= 24) {
          deadlineWarned.add(v.id);
          alerts.push({
            kind: "appeal_deadline",
            summary: `S\u1EAFp h\u1EBFt h\u1EA1n khi\u1EBFu n\u1EA1i @${v.creatorId} (c\xF2n ~${Math.ceil(hoursLeft)}h)`,
            message: [
              `\u23F0 NH\u1EAEC G\u1EA4P: S\u1EAEP H\u1EBET H\u1EA0N KHI\u1EBEU N\u1EA0I VI PH\u1EA0M (C\xD2N ~${Math.ceil(hoursLeft)} GI\u1EDC)`,
              `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
              `\u2022 Idol: @${v.creatorId}`,
              `\u2022 L\xFD do: ${v.reason}`,
              `\u2022 H\xECnh ph\u1EA1t: ${v.penalty || "Kh\u1EA5u tr\u1EEB th\u01B0\u1EDFng / gi\u1EDD LIVE"}`,
              `\u2022 H\u1EA1n ch\xF3t: ${v.appealDeadline}`,
              `\u{1F449} N\u1EBFu qu\xE1 h\u1EA1n s\u1EBD m\u1EA5t quy\u1EC1n khi\u1EBFu n\u1EA1i v\u0129nh vi\u1EC5n \u2014 anh x\u1EED l\xFD ngay nh\xE9!`
            ].join("\n")
          });
        }
      }
    }
    seenViolations[v.id] = v.appealStatus || "\u0110\xE3 ghi nh\u1EADn";
  }
  const newAlertableNotices = [];
  for (const n of snapshot.notices) {
    const isNew = !seenNotices.has(n.id);
    seenNotices.add(n.id);
    if (!isBaselineInit && isNew) {
      const allowed = n.category === "violation" && config.alertNoticeViolation || n.category === "creator" && config.alertNoticeCreator || n.category === "operation" && config.alertNoticeOperation || n.category === "other" && config.alertNoticeOperation;
      if (allowed) {
        newAlertableNotices.push(n);
      }
    }
  }
  if (newAlertableNotices.length > 0) {
    const hasViolationNotice = newAlertableNotices.some((n) => n.category === "violation");
    const header = hasViolationNotice ? `\u{1F6A8} TH\xD4NG B\xC1O QUAN TR\u1ECCNG T\u1EEA TIKTOK (${newAlertableNotices.length} tin)` : `\u{1F514} TH\xD4NG B\xC1O M\u1EDAI T\u1EEA TIKTOK (${newAlertableNotices.length} tin)`;
    const bodyLines = [
      header,
      `\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F0 ${vnNow.timeStr}`,
      `\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`
    ];
    newAlertableNotices.slice(0, 6).forEach((n, idx) => {
      bodyLines.push("");
      bodyLines.push(`${idx + 1}. [${n.categoryLabel}] ${n.title}`);
      if (n.content) {
        bodyLines.push(`   \u25B8 ${n.content.slice(0, 180)}`);
      }
      if (n.sendTimeText) {
        bodyLines.push(`   \u{1F552} ${n.sendTimeText}`);
      }
    });
    if (newAlertableNotices.length > 6) {
      bodyLines.push("");
      bodyLines.push(`\u2026 v\xE0 ${newAlertableNotices.length - 6} th\xF4ng b\xE1o m\u1EDBi kh\xE1c.`);
    }
    bodyLines.push("");
    bodyLines.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
    if (dashboardUrl) {
      bodyLines.push(`\u{1F310} Web KPI: ${dashboardUrl}`);
    }
    alerts.push({
      kind: "notice",
      summary: `${newAlertableNotices.length} th\xF4ng b\xE1o m\u1EDBi (${newAlertableNotices.map((n) => n.title).slice(0, 2).join(", ")})`,
      message: bodyLines.join("\n")
    });
  }
  const nextState = {
    ...prevState,
    initialized: true,
    lastScanAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    lastScanTs: nowMs,
    lastStatus: "ok",
    lastMessage: isBaselineInit ? `\u0110\xE3 kh\u1EDFi t\u1EA1o m\u1ED1c theo d\xF5i ban \u0111\u1EA7u (${snapshot.notices.length} th\xF4ng b\xE1o c\u0169, ${snapshot.violations.length} vi ph\u1EA1m, \u0110i\u1EC3m tu\xE2n th\u1EE7 ${snapshot.healthScore ?? "N/A"}/100). T\u1EEB gi\u1EDD ch\u1EC9 b\xE1o khi c\xF3 tin M\u1EDAI!` : alerts.length > 0 ? `Ph\xE1t hi\u1EC7n ${alerts.length} c\u1EA3nh b\xE1o m\u1EDBi v\xE0 \u0111\xE3 g\u1EEDi Zalo.` : `\u0110\xE3 qu\xE9t l\xFAc ${vnNow.timeStr}: Kh\xF4ng c\xF3 th\xF4ng b\xE1o ho\u1EB7c vi ph\u1EA1m m\u1EDBi (${snapshot.unreadTotal} ch\u01B0a \u0111\u1ECDc, \u0110i\u1EC3m tu\xE2n th\u1EE7 ${snapshot.healthScore ?? "N/A"}/100).`,
    healthScore: snapshot.healthScore ?? prevState.healthScore,
    unreadTotal: snapshot.unreadTotal,
    unreadByCategory: snapshot.unreadByCategory,
    seenNoticeIds: Array.from(seenNotices).slice(-500),
    seenViolationStates: seenViolations,
    deadlineWarnedIds: Array.from(deadlineWarned).slice(-200),
    latestNotices: snapshot.notices.slice(0, 30),
    latestViolations: snapshot.violations.slice(0, 30),
    alertHistory: prevState.alertHistory
  };
  return { nextState, alerts, isBaselineInit };
}

// server/backstageSyncWorker.ts
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
function resolveProfilePath(rootDir, config) {
  const dir = path.isAbsolute(config.chromeProfileDir) ? config.chromeProfileDir : path.resolve(rootDir, config.chromeProfileDir || "data/chrome_backstage_profile");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function hasSavedChromeProfile(rootDir, config) {
  const dir = path.isAbsolute(config.chromeProfileDir) ? config.chromeProfileDir : path.resolve(rootDir, config.chromeProfileDir || "data/chrome_backstage_profile");
  return fs.existsSync(path.join(dir, "Default", "Network", "Cookies")) || fs.existsSync(path.join(dir, "Default", "Cookies")) || fs.existsSync(path.join(dir, "Local State"));
}
async function launchInstalledChromeContext(userDataDir, headless) {
  const modes = headless ? [true] : [false, true];
  const channels = ["chrome", "msedge"];
  let lastErr = null;
  for (const useHeadless of modes) {
    const commonOpts = {
      headless: useHeadless,
      viewport: { width: 1440, height: 900 },
      args: ["--disable-blink-features=AutomationControlled", "--no-first-run"]
    };
    for (const channel of channels) {
      try {
        return await chromium.launchPersistentContext(userDataDir, {
          ...commonOpts,
          channel
        });
      } catch (err) {
        lastErr = err;
      }
    }
  }
  throw new Error(
    `Kh\xF4ng t\xECm th\u1EA5y Google Chrome ho\u1EB7c Microsoft Edge tr\xEAn VPS. H\xE3y c\xE0i Chrome tr\u01B0\u1EDBc (${lastErr instanceof Error ? lastErr.message : String(lastErr)}).`
  );
}
async function openBackstageLoginSession(rootDir, config) {
  const profileDir = resolveProfilePath(rootDir, config);
  const url = config.backstageUrl || "https://live-backstage.tiktok.com/portal/revenue/task";
  const context = await launchInstalledChromeContext(profileDir, false);
  const page = context.pages()[0] ?? await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45e3 }).catch(() => {
  });
  await new Promise((resolve) => {
    context.on("close", () => resolve());
  });
  return {
    ok: true,
    msg: "\u0110\xE3 l\u01B0u phi\xEAn \u0111\u0103ng nh\u1EADp Chrome Profile Backstage th\xE0nh c\xF4ng!"
  };
}
async function detectAuthOrCaptcha(page) {
  const url = page.url().toLowerCase();
  if (url.includes("callback_url=") || url.includes("/login") || url.includes("passport")) {
    return "Phi\xEAn \u0111\u0103ng nh\u1EADp TikTok LIVE Backstage \u0111\xE3 h\u1EBFt h\u1EA1n (b\u1ECB chuy\u1EC3n v\u1EC1 trang \u0110\u0103ng nh\u1EADp).";
  }
  const check = await page.evaluate(() => {
    const txt = (document.body?.innerText || "").slice(0, 6e3);
    const dashboardLoaded = Boolean(
      document.querySelector(
        '#task-description, [data-id="task-description"], #diamond, #task-card-18, button[data-id="index-header-notice"]'
      )
    ) || txt.includes("T\u1ED5ng th\u01B0\u1EDFng t\u1EA1m t\xEDnh") || txt.includes("Th\u01B0\u1EDFng kh\xEDch l\u1EC7 t\u0103ng b\u1EADc") || txt.includes("Trung t\xE2m vi ph\u1EA1m") || txt.includes("\u0110i\u1EC3m tu\xE2n th\u1EE7");
    const isVisibleEl = (el) => {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity || "1") === 0) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width >= 80 && rect.height >= 80;
    };
    const captchaEls = Array.from(
      document.querySelectorAll(
        'iframe[src*="captcha" i], .secsdk-captcha-drag-wrapper, .captcha_verify_container, [class*="captcha-modal" i], [id*="secsdk-captcha" i], [id*="captcha_container" i]'
      )
    );
    const hasVisibleCaptcha = captchaEls.some(isVisibleEl);
    const hasVerifyText = /(?:kéo thanh trượt để (?:ghép|khớp) hình|verify to continue|complete the puzzle|xác minh để tiếp tục|chọn 2 hình giống nhau|verify your identity)/i.test(
      txt
    );
    if (dashboardLoaded && !hasVisibleCaptcha && !hasVerifyText) {
      return { dashboardLoaded: true, hasVisibleCaptcha: false, hasLoginBtn: false, hasVerifyText: false };
    }
    const hasLoginBtn = !dashboardLoaded && /(?:^|\n)\s*(?:Đăng nhập|Log in)\s*(?:\n|$)/i.test(txt);
    return { dashboardLoaded, hasVisibleCaptcha, hasLoginBtn, hasVerifyText };
  });
  if (check.hasVisibleCaptcha || check.hasVerifyText) {
    return "TikTok LIVE Backstage \u0111ang hi\u1EC3n th\u1ECB h\u1ED9p tho\u1EA1i x\xE1c minh / CAPTCHA. Vui l\xF2ng m\u1EDF DANG_NHAP_BACKSTAGE_1_LAN.bat tr\xEAn VPS \u0111\u1EC3 x\xE1c minh tr\u1EF1c ti\u1EBFp.";
  }
  if (check.hasLoginBtn) {
    return "T\xE0i kho\u1EA3n TikTok LIVE Backstage ch\u01B0a \u0111\u0103ng nh\u1EADp ho\u1EB7c phi\xEAn \u0111\xE3 h\u1EBFt h\u1EA1n.";
  }
  return null;
}
async function verifySessionWithSoftReload(page, targetUrl) {
  const firstCheck = await detectAuthOrCaptcha(page);
  if (!firstCheck) return null;
  if (/captcha|xác minh/i.test(firstCheck)) {
    return firstCheck;
  }
  await page.waitForTimeout(3e3);
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 45e3 }).catch(() => {
  });
  await page.waitForTimeout(4500);
  return detectAuthOrCaptcha(page);
}
async function dismissBackstageOverlays(page) {
  await page.evaluate(() => {
    document.querySelectorAll('[role="dialog"]').forEach((el) => {
      if ((el.textContent || "").includes("B\u1EA1n c\xF3 tin nh\u1EAFn m\u1EDBi")) {
        el.style.display = "none";
      }
    });
  }).catch(() => {
  });
}
async function readVisibleSemiTableWithHeaders(page) {
  return page.evaluate(() => {
    const table = document.querySelector('table[role="grid"].semi-table');
    if (!table) return { headers: [], rows: [] };
    const headers = Array.from(table.querySelectorAll("thead th")).map(
      (th) => (th.innerText || th.textContent || "").trim().toLowerCase()
    );
    const rows = Array.from(table.querySelectorAll("tbody tr.semi-table-row")).map(
      (tr) => Array.from(tr.querySelectorAll("td")).map(
        (td) => (td.innerText || td.textContent || "").trim()
      )
    );
    return { headers, rows };
  });
}
function findHeaderCol(headers, patterns, fallback) {
  for (const re of patterns) {
    const idx = headers.findIndex((h) => re.test(h));
    if (idx !== -1) return idx;
  }
  return fallback;
}
async function ensureEligibleTab(page) {
  const clicked = await page.evaluate(() => {
    const tabs = Array.from(
      document.querySelectorAll('[role="tab"], .semi-tabs-tab, button')
    );
    const target = tabs.find((el) => {
      const txt = (el.textContent || "").trim().toLowerCase();
      return txt.startsWith("\u0111\u1EE7 \u0111i\u1EC1u ki\u1EC7n") || txt.startsWith("eligible");
    });
    if (target) {
      const isActive = target.getAttribute("aria-selected") === "true" || target.className.includes("active");
      if (!isActive) {
        target.click();
        return true;
      }
    }
    return false;
  }).catch(() => false);
  if (clicked) {
    await page.waitForTimeout(1600);
  }
}
async function switchToCreatorView(page) {
  const clicked = await page.evaluate(() => {
    const radios = Array.from(
      document.querySelectorAll('[data-id="task-detail-view-tab"] .semi-radio, label.semi-radio')
    );
    const target = radios.find(
      (el) => (el.textContent || "").toLowerCase().includes("theo nh\xE0 s\xE1ng t\u1EA1o")
    );
    if (target) {
      target.click();
      return true;
    }
    return false;
  }).catch(() => false);
  if (clicked) {
    await page.waitForTimeout(1600);
  }
}
async function collectTableAcrossPages(page, maxPages, onRow, stopOnZeroDiamonds = false) {
  for (let p = 1; p <= maxPages; p++) {
    await dismissBackstageOverlays(page);
    const { headers, rows } = await readVisibleSemiTableWithHeaders(page);
    if (rows.length === 0) break;
    let allZeroOnPage = true;
    for (const cells of rows) {
      onRow(cells, headers);
      if (stopOnZeroDiamonds) {
        const hasPositive = cells.slice(2).some((c) => {
          if (c.includes("$") || c.includes("%")) return false;
          const n = parseBackstageNumber(c.split(/\r?\n/)[0]);
          return n > 0;
        });
        if (hasPositive) allZeroOnPage = false;
      } else {
        allZeroOnPage = false;
      }
    }
    if (stopOnZeroDiamonds && allZeroOnPage) break;
    const nextPageItem = page.locator(`li[aria-label="Page ${p + 1}"]`).first();
    if (await nextPageItem.count() === 0) break;
    await nextPageItem.click({ force: true }).catch(() => {
    });
    await page.waitForTimeout(1400);
  }
}
async function runBackstageAutoSync(rootDir, config, source) {
  const profileDir = resolveProfilePath(rootDir, config);
  if (!hasSavedChromeProfile(rootDir, config)) {
    return {
      status: "auth_required",
      message: "Ch\u01B0a c\xF3 h\u1ED3 s\u01A1 Chrome \u0111\xE3 \u0111\u0103ng nh\u1EADp Backstage tr\xEAn VPS. H\xE3y ch\u1EA1y DANG_NHAP_BACKSTAGE_1_LAN.bat \u0111\u1EC3 \u0111\u0103ng nh\u1EADp 1 l\u1EA7n tr\u01B0\u1EDBc!"
    };
  }
  let context = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(config.headless));
    const page = context.pages()[0] ?? await context.newPage();
    let interceptedBenchmark = 0;
    let interceptedTotalEligible = 0;
    let interceptedUpdateTimeUnix = 0;
    const apiCreatorDetails = /* @__PURE__ */ new Map();
    page.on("response", async (res) => {
      try {
        const url = res.url();
        if (!url.includes("/creators/live/union_platform_api/agency/")) return;
        if (res.status() !== 200) return;
        if (url.includes("get_settle_job_list")) {
          const json = await res.json();
          const jobs = json.SettleJobInfoList ?? json.data?.SettleJobInfoList ?? [];
          const upd = Number(jobs[0]?.UpdateTime ?? 0);
          if (upd > interceptedUpdateTimeUnix) interceptedUpdateTimeUnix = upd;
        } else if (url.includes("get_task_settle_detail_list")) {
          const text = await res.text();
          const bm = text.match(
            /"(?:BaselineRevenueTargetInDiamond|BenchmarkDiamond|BaseLineDiamond|BaselineDiamond)"\s*:\s*"?(\d{4,})"?/i
          );
          if (bm) interceptedBenchmark = parseInt(bm[1], 10);
        } else if (url.includes("get_anchor_settle_detail_v2")) {
          const json = await res.json();
          const totalCount = Number(json.TotalCount ?? json.data?.TotalCount ?? 0);
          if (totalCount > interceptedTotalEligible) interceptedTotalEligible = totalCount;
          const list = json.DetailList ?? json.data?.DetailList ?? [];
          for (const d of list) {
            const rawUid = String(
              d.AnchorUniqueID || d.DisplayID || d.UniqueID || d.AnchorName || ""
            ).trim().replace(/^@/, "");
            if (!rawUid) continue;
            const key = rawUid.toLowerCase();
            const prev = apiCreatorDetails.get(key) ?? { id: rawUid };
            const extra = d.ExtraDisplayFieldValue || {};
            const totalDia = Number(d.TotalDiamonds ?? 0);
            const prevDia = Number(d.LastMonthTotalDiamonds ?? 0);
            const pkDia = Number(d.PkIncomeDiamondMtd ?? 0);
            const broadcastDays = Number(d.BroadcastDays ?? 0);
            const broadcastDuration = Number(d.BroadcastDuration ?? 0);
            const settleDays = Number(d.SettleDaysInTheSettlePeriod ?? 0);
            const prevTier = Number(d.LastMonthRevenueTierForFullRevenue ?? 0);
            const starDays = Number(extra.PGCDaysAtAgencyMtd ?? 0);
            const actIntDays = Number(extra.ContentPerformanceQualifiedDaysMtd ?? 0);
            const consDays = Number(extra.LiveActivityQualifiedDaysMtd ?? 0);
            const ratio25 = Number(extra.ValidLiveSession25MinRatioL30D ?? 0);
            apiCreatorDetails.set(key, {
              ...prev,
              id: rawUid,
              manager: typeof d.AgentName === "string" && d.AgentName ? d.AgentName : prev.manager,
              diamonds: totalDia > 0 ? Math.round(totalDia) : prev.diamonds,
              prevMonthDiamonds: prevDia > 0 ? Math.round(prevDia) : prev.prevMonthDiamonds,
              battleDiamonds: pkDia > 0 ? Math.round(pkDia) : prev.battleDiamonds,
              eligibleDays: settleDays > 0 && settleDays <= 31 ? Math.round(settleDays) : prev.eligibleDays,
              validLiveDays: d.BroadcastDays !== void 0 ? Math.round(broadcastDays) : prev.validLiveDays,
              liveHours: d.BroadcastDuration !== void 0 ? Math.round(broadcastDuration * 1e4) / 1e4 : prev.liveHours,
              prevMonthTier: prevTier >= 1 ? Math.round(prevTier) : prev.prevMonthTier,
              starDays: starDays > 0 ? Math.round(starDays) : prev.starDays,
              activeInteractionDays: actIntDays > 0 ? Math.round(actIntDays) : prev.activeInteractionDays,
              consistentPresenceDays: consDays > 0 ? Math.round(consDays) : prev.consistentPresenceDays,
              longSessionRatePct: ratio25 > 0 ? Math.round(ratio25 * 1e4) / 100 : prev.longSessionRatePct
            });
          }
        }
      } catch {
      }
    });
    const rawTargetUrl = config.backstageUrl || "https://live-backstage.tiktok.com/portal/revenue/task";
    let targetUrl = "https://live-backstage.tiktok.com/portal/revenue/task";
    try {
      const parsed = new URL(rawTargetUrl);
      targetUrl = `${parsed.origin}${parsed.pathname}`;
    } catch {
      targetUrl = "https://live-backstage.tiktok.com/portal/revenue/task";
    }
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 45e3 });
    await page.waitForTimeout(5e3);
    const authIssue = await verifySessionWithSoftReload(page, targetUrl);
    if (authIssue) {
      return { status: "auth_required", message: authIssue };
    }
    await page.waitForSelector('#task-description, [data-id="task-description"], #diamond', {
      timeout: 2e4
    }).catch(() => {
    });
    await page.waitForTimeout(2e3);
    const authIssue2 = await detectAuthOrCaptcha(page);
    if (authIssue2) {
      return { status: "auth_required", message: authIssue2 };
    }
    const currentUrl = page.url();
    const urlObj = new URL(currentUrl);
    const rawMonth = urlObj.searchParams.get("Month") || "";
    const now = /* @__PURE__ */ new Date();
    const month = /^\d{6}$/.test(rawMonth) ? `${rawMonth.slice(0, 4)}-${rawMonth.slice(4, 6)}` : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const overviewDom = await page.evaluate(() => {
      const diamondText = document.querySelector('#diamond, [data-id="diamond"]')?.textContent || "";
      const rateText = document.querySelector('#valid-go-live-rate, [data-id="valid-go-live-rate"]')?.textContent || "";
      const activeText = document.querySelector('#active-creators, [data-id="active-creators"]')?.textContent || "";
      const totalCardText = document.querySelector('#task-description, [data-id="task-description"]')?.textContent || "";
      const fullText = document.body?.innerText || "";
      const updMatch = fullText.match(/Cập nhật gần nhất:\s*([^\n]+)/i);
      const eligMatch = fullText.match(/Đủ điều kiện\s*\((\d+)\)/i);
      return {
        diamondText,
        rateText,
        activeText,
        totalCardText,
        lastUpdatedText: updMatch ? updMatch[1].trim() : "",
        eligibleCount: eligMatch ? parseInt(eligMatch[1], 10) : 0
      };
    });
    const totalDiamondsReported = parseBackstageNumber(
      (overviewDom.diamondText.match(/[\d.,]+\s*[KkMm]?/) || ["0"])[0]
    );
    const validLiveRatePct = parseBackstageNumber(
      (overviewDom.rateText.match(/[\d.,]+\s*%/) || ["0"])[0]
    );
    const activeCreatorsCount = Math.round(
      parseBackstageNumber((overviewDom.activeText.match(/\b\d+\b/) || ["0"])[0])
    );
    const totalBonusReported = parseBackstageNumber(
      (overviewDom.totalCardText.match(/\$\s*[\d.,]+/) || ["0"])[0]
    );
    const creatorMap = /* @__PURE__ */ new Map();
    const upsertCreator = (idRaw, patch) => {
      const id = String(idRaw || "").split(/\r?\n/)[0].trim().replace(/^@/, "");
      if (!id || id === "T\u1ED5ng") return;
      const key = id.toLowerCase();
      const prev = creatorMap.get(key) ?? { id, diamonds: 0 };
      const cleaned = {};
      for (const [k, v] of Object.entries(patch)) {
        if (v !== void 0 && v !== null) {
          cleaned[k] = v;
        }
      }
      creatorMap.set(key, { ...prev, ...cleaned, id: prev.id || id });
    };
    await switchToCreatorView(page);
    await collectTableAcrossPages(
      page,
      10,
      (cells, headers) => {
        if (cells.length < 4) return;
        const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
        const dmCol = findHeaderCol(headers, [/kim cương|diamond/i], 3);
        const tagCol = findHeaderCol(headers, [/thưởng khích lệ|incentive/i], 4);
        const name = cells[nameCol];
        const diamonds = Math.round(parseBackstageNumber((cells[dmCol] || "").split(/\r?\n/)[0]));
        const tagsText = (cells[tagCol] || "").toLowerCase();
        upsertCreator(name, {
          diamonds,
          starMaintainEligible: tagsText.includes("duy tr\xEC nh\xE3n") ? true : void 0,
          starBreakthroughEligible: tagsText.includes("\u0111\u1ED9t ph\xE1") || tagsText.includes("t\u01B0\u01A1ng t\xE1c t\xEDch c\u1EF1c") ? true : void 0
        });
      },
      false
    );
    let card1ActualBonusUsd = void 0;
    const card1 = page.locator("#task-card-18").first();
    if (await card1.count() > 0) {
      const card1Text = await card1.textContent().catch(() => "") || "";
      const c1Match = card1Text.match(/\$\s*([\d.,]+)/);
      if (c1Match) card1ActualBonusUsd = parseBackstageNumber(c1Match[1]);
      await card1.click({ force: true }).catch(() => {
      });
      await page.waitForTimeout(2e3);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        10,
        (cells, headers) => {
          if (cells.length < 6) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const progCol = findHeaderCol(headers, [/tiến độ|progress/i], 4);
          const prevTierCol = findHeaderCol(headers, [/bậc trong tháng trước|last month/i], 6);
          const eligCol = findHeaderCol(headers, [/số ngày đủ điều kiện|eligible days/i], 7);
          const name = cells[nameCol];
          const prevTierMatch = (cells[prevTierCol] || "").match(/Bậc\s*(\d+)/i);
          const eligMatch = (cells[eligCol] || "").match(/(\d+)\s*d/i);
          const progMatch = (cells[progCol] || "").match(/([\d.,]+)\s*\/\s*[\d.,]+/);
          upsertCreator(name, {
            prevMonthTier: prevTierMatch ? parseInt(prevTierMatch[1], 10) : void 0,
            eligibleDays: eligMatch ? parseInt(eligMatch[1], 10) : void 0,
            diamonds: progMatch ? Math.round(parseBackstageNumber(progMatch[1])) : void 0
          });
        },
        false
      );
    }
    let card2ActualBonusUsd = void 0;
    const card2 = page.locator("#task-card-7").first();
    if (await card2.count() > 0) {
      const card2Text = await card2.textContent().catch(() => "") || "";
      const c2Match = card2Text.match(/\$\s*([\d.,]+)/);
      if (c2Match) card2ActualBonusUsd = parseBackstageNumber(c2Match[1]);
      await card2.click({ force: true }).catch(() => {
      });
      await page.waitForTimeout(2e3);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        10,
        (cells, headers) => {
          if (cells.length < 6) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const dmCol = findHeaderCol(headers, [/kim cương|diamond/i], 4);
          const dayCol = findHeaderCol(headers, [/số ngày phát live|valid live/i], 5);
          const hrsCol = findHeaderCol(headers, [/thời lượng|duration/i], 6);
          const eligCol = findHeaderCol(headers, [/số ngày đủ điều kiện|eligible days/i], 7);
          const name = cells[nameCol];
          const dm = Math.round(parseBackstageNumber((cells[dmCol] || "").split(/\r?\n/)[0]));
          const dayRaw = (cells[dayCol] || "").split(/\r?\n/)[0];
          const dayMatch = dayRaw.match(/(\d+)\s*d/i);
          const hrsRaw = (cells[hrsCol] || "").split(/\r?\n/)[0];
          const hrsMatch = hrsRaw.match(/(\d+\s*h\s*\d*\s*m?|\b\d+\s*m\b)/i);
          const eligMatch = (cells[eligCol] || "").match(/(\d+)\s*d/i);
          upsertCreator(name, {
            diamonds: dm > 0 ? dm : void 0,
            validLiveDays: dayMatch ? parseInt(dayMatch[1], 10) : void 0,
            liveHours: hrsMatch ? parseBackstageHours(hrsMatch[1]) : void 0,
            eligibleDays: eligMatch ? parseInt(eligMatch[1], 10) : void 0
          });
        },
        false
      );
    }
    let domBenchmark = 0;
    let card3ActualBonusUsd = void 0;
    let card3GapToNextDiamonds = void 0;
    const card3 = page.locator("#task-card-13").first();
    if (await card3.count() > 0) {
      const card3Text = await card3.textContent().catch(() => "") || "";
      const bonusMatch = card3Text.match(/\$\s*([\d.,]+)/);
      if (bonusMatch) card3ActualBonusUsd = parseBackstageNumber(bonusMatch[1]);
      const gapMatch = card3Text.match(/Nhận\s*([\d.,]+\s*[KkMm]?)\s*Kim cương/i);
      if (gapMatch) card3GapToNextDiamonds = Math.round(parseBackstageNumber(gapMatch[1]));
      await card3.click({ force: true }).catch(() => {
      });
      await page.waitForTimeout(2e3);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        10,
        (cells, headers) => {
          if (cells.length < 4) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const pkCol = findHeaderCol(headers, [/thi đấu|match|battle/i], 4);
          const name = cells[nameCol];
          const pk = Math.round(parseBackstageNumber((cells[pkCol] || "").split(/\r?\n/)[0]));
          if (pk >= 0) upsertCreator(name, { battleDiamonds: pk });
        },
        true
      );
      if (!interceptedBenchmark) {
        const rulesBtn = card3.locator('button[data-id="task-rules"]').first();
        if (await rulesBtn.count() > 0) {
          await rulesBtn.click({ force: true }).catch(() => {
          });
          await page.waitForTimeout(1200);
          const modalText = await page.evaluate(() => document.body?.innerText || "");
          const m100 = modalText.match(/100%\s*[(\s]*([\d.,]+\s*[KkMm]?)/i);
          if (m100) {
            domBenchmark = Math.round(parseBackstageNumber(m100[1]));
          } else {
            const m = modalText.match(/Bảng quy chuẩn Kim cương[^\d]*([\d.,]+\s*[KkMm]?)/i);
            if (m) domBenchmark = Math.round(parseBackstageNumber(m[1]));
          }
          await page.keyboard.press("Escape").catch(() => {
          });
        }
      }
    }
    let card4ActualBonusUsd = void 0;
    const card4 = page.locator('#combination-task-group [id="task-card-policy-3"]').filter({ hasText: /duy trì nhãn/i }).first();
    if (await card4.count() > 0) {
      const card4Text = await card4.textContent().catch(() => "") || "";
      const c4Match = card4Text.match(/\$\s*([\d.,]+)/);
      if (c4Match) card4ActualBonusUsd = parseBackstageNumber(c4Match[1]);
      await card4.click({ force: true }).catch(() => {
      });
      await page.waitForTimeout(1800);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        3,
        (cells, headers) => {
          if (cells.length < 4) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const starCol = findHeaderCol(headers, [/nhà sáng tạo ngôi sao|star creator/i], 3);
          const name = cells[nameCol];
          const starMatch = (cells[starCol] || "").match(/(\d+)\s*d/i);
          upsertCreator(name, {
            starMaintainEligible: true,
            starDays: starMatch ? parseInt(starMatch[1], 10) : 0
          });
        },
        false
      );
    }
    const breakthroughCards = [
      { pattern: /tương tác tích cực|active interaction/i, field: "activeInteractionDays" },
      { pattern: /hiện diện nhất quán|consistent presence/i, field: "consistentPresenceDays" },
      { pattern: /đột phá|breakthrough/i, field: "starDays" }
    ];
    for (const bc of breakthroughCards) {
      const cardLoc = page.locator('#combination-task-group [id^="task-card-"], [data-id^="task-card-"]').filter({ hasText: bc.pattern }).first();
      if (await cardLoc.count() === 0) continue;
      await cardLoc.click({ force: true }).catch(() => {
      });
      await page.waitForTimeout(1600);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        3,
        (cells, headers) => {
          if (cells.length < 4) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const daysCol = findHeaderCol(
            headers,
            [/số ngày|đủ điều kiện|ngày đạt|qualified|tiến độ/i],
            3
          );
          const ratioCol = findHeaderCol(headers, [/25\s*phút|25\s*min|tỷ lệ phiên|ratio/i], -1);
          const name = cells[nameCol];
          const dayMatch = (cells[daysCol] || "").match(/(\d+)\s*d\b/i);
          const ratioMatch = ratioCol >= 0 ? (cells[ratioCol] || "").match(/([\d.,]+)\s*%/) : null;
          const patch = {
            starBreakthroughEligible: true
          };
          if (dayMatch) patch[bc.field] = parseInt(dayMatch[1], 10);
          if (ratioMatch) patch.longSessionRatePct = parseBackstageNumber(ratioMatch[1]);
          upsertCreator(name, patch);
        },
        false
      );
    }
    for (const [key, apiData] of apiCreatorDetails.entries()) {
      const existing = creatorMap.get(key);
      if (existing) {
        creatorMap.set(key, {
          ...existing,
          manager: existing.manager || apiData.manager,
          diamonds: existing.diamonds > 0 ? existing.diamonds : apiData.diamonds ?? existing.diamonds,
          prevMonthDiamonds: apiData.prevMonthDiamonds ?? existing.prevMonthDiamonds,
          battleDiamonds: existing.battleDiamonds ?? apiData.battleDiamonds,
          eligibleDays: apiData.eligibleDays ?? existing.eligibleDays,
          validLiveDays: existing.validLiveDays ?? apiData.validLiveDays,
          liveHours: apiData.liveHours ?? existing.liveHours,
          prevMonthTier: existing.prevMonthTier ?? apiData.prevMonthTier,
          starDays: existing.starDays ?? apiData.starDays,
          activeInteractionDays: existing.activeInteractionDays ?? apiData.activeInteractionDays,
          consistentPresenceDays: existing.consistentPresenceDays ?? apiData.consistentPresenceDays,
          longSessionRatePct: existing.longSessionRatePct ?? apiData.longSessionRatePct
        });
      }
    }
    const creators = Array.from(creatorMap.values());
    if (creators.length === 0) {
      return {
        status: "error",
        message: "\u0110\xE3 m\u1EDF \u0111\u01B0\u1EE3c Backstage nh\u01B0ng kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c d\xF2ng Idol n\xE0o (trang c\xF3 th\u1EC3 t\u1EA3i ch\u1EADm ho\u1EB7c giao di\u1EC7n thay \u0111\u1ED5i)."
      };
    }
    const payload = {
      source,
      capturedAt: (/* @__PURE__ */ new Date()).toISOString(),
      month,
      totalBonusReported: totalBonusReported || void 0,
      totalDiamondsReported: totalDiamondsReported || void 0,
      diamondBenchmark: interceptedBenchmark || domBenchmark || void 0,
      card1ActualBonusUsd,
      card2ActualBonusUsd,
      card3ActualBonusUsd,
      card4ActualBonusUsd,
      card3GapToNextDiamonds,
      validLiveRatePct: validLiveRatePct || void 0,
      activeCreatorsCount: activeCreatorsCount || void 0,
      totalEligibleCount: Math.max(interceptedTotalEligible, overviewDom.eligibleCount) || void 0,
      lastUpdatedText: overviewDom.lastUpdatedText || void 0,
      updateTimeUnix: interceptedUpdateTimeUnix || void 0,
      creators
    };
    return {
      status: "ok",
      message: `\u0110\xE3 tr\xEDch xu\u1EA5t th\xE0nh c\xF4ng ${creators.length} Idol t\u1EEB TikTok LIVE Backstage (${month}).`,
      payload
    };
  } catch (err) {
    return {
      status: "error",
      message: `L\u1ED7i \u0111\u1ED3ng b\u1ED9 Chrome Backstage: ${err instanceof Error ? err.message : String(err)}`
    };
  } finally {
    if (context) {
      await context.close().catch(() => {
      });
    }
  }
}
function mapNoticeTypeToCategory(noticeType) {
  if (noticeType === 15) return { category: "violation", label: "Vi ph\u1EA1m" };
  if (noticeType === 1) return { category: "creator", label: "Nh\xE0 s\xE1ng t\u1EA1o" };
  if (noticeType === 6 || noticeType === 16) return { category: "operation", label: "V\u1EADn h\xE0nh" };
  return { category: "other", label: "H\u1EC7 th\u1ED1ng" };
}
function formatUnixVn(sec) {
  if (!sec || !Number.isFinite(sec)) return "";
  const ms = sec > 1e12 ? sec : sec * 1e3;
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(new Date(ms));
  } catch {
    return "";
  }
}
async function runBackstageWatchdogScan(rootDir, config, monthKey) {
  const profileDir = resolveProfilePath(rootDir, config);
  if (!hasSavedChromeProfile(rootDir, config)) {
    return {
      status: "auth_required",
      message: "Ch\u01B0a c\xF3 h\u1ED3 s\u01A1 Chrome \u0111\xE3 \u0111\u0103ng nh\u1EADp Backstage tr\xEAn VPS. H\xE3y ch\u1EA1y DANG_NHAP_BACKSTAGE_1_LAN.bat tr\u01B0\u1EDBc!"
    };
  }
  let context = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(config.headless));
    const page = context.pages()[0] ?? await context.newPage();
    let unreadTotal = 0;
    const unreadByCategory = { creator: 0, violation: 0, operation: 0 };
    const noticeMap = /* @__PURE__ */ new Map();
    const violationMap = /* @__PURE__ */ new Map();
    let interceptedHealthScore = null;
    const ingestNoticeJson = (json) => {
      const dataObj = json.data || json;
      const previewList = dataObj.list;
      if (Array.isArray(previewList)) {
        let sumUnread = 0;
        for (const item of previewList) {
          const total = Number(item.Total ?? 0);
          const readTotal = Number(item.ReadTotal ?? 0);
          const unread = Math.max(0, total - readTotal);
          sumUnread += unread;
          const typeInfo = item.typeInfo || {};
          const typeName = String(typeInfo.typeName || "").toLowerCase();
          if (typeName.includes("nh\xE0 s\xE1ng t\u1EA1o")) unreadByCategory.creator = unread;
          else if (typeName.includes("vi ph\u1EA1m")) unreadByCategory.violation = unread;
          else if (typeName.includes("v\u1EADn h\xE0nh")) unreadByCategory.operation = unread;
          const preview = item.previewNotice;
          if (preview && preview.id) {
            const nid = String(preview.id);
            const nType = Number(preview.noticeType ?? 0);
            const mapped = mapNoticeTypeToCategory(nType);
            const sendTime = Number(preview.sendTime ?? 0);
            if (!noticeMap.has(nid)) {
              noticeMap.set(nid, {
                id: nid,
                category: mapped.category,
                categoryLabel: mapped.label,
                title: String(preview.title || "Th\xF4ng b\xE1o TikTok").trim(),
                content: String(preview.content || "").trim(),
                sendTime,
                sendTimeText: formatUnixVn(sendTime),
                readStatus: Number(preview.readStatus) === 1 ? "unread" : "read",
                detailPage: typeof preview.detailPage === "string" ? preview.detailPage : void 0
              });
            }
          }
        }
        if (sumUnread > 0) unreadTotal = sumUnread;
      }
      const feed = dataObj.NoticeList;
      if (Array.isArray(feed)) {
        for (const group of feed) {
          const aggr = Array.isArray(group.AggrNoticeList) ? group.AggrNoticeList : [group];
          for (const n of aggr) {
            const nid = String(n.id || n.NoticeID || "").trim();
            if (!nid) continue;
            const nType = Number(n.noticeType ?? n.NoticeType ?? 0);
            const mapped = mapNoticeTypeToCategory(nType);
            const sendTime = Number(n.sendTime ?? n.SendTime ?? 0);
            noticeMap.set(nid, {
              id: nid,
              category: mapped.category,
              categoryLabel: mapped.label,
              title: String(n.title || n.Title || "Th\xF4ng b\xE1o TikTok").trim(),
              content: String(n.content || n.Content || "").trim(),
              sendTime,
              sendTimeText: formatUnixVn(sendTime),
              readStatus: Number(n.readStatus ?? n.ReadStatus) === 1 ? "unread" : "read",
              detailPage: typeof n.detailPage === "string" ? n.detailPage : void 0
            });
          }
        }
      }
    };
    page.on("response", async (res) => {
      try {
        const url = res.url();
        if (res.status() !== 200) return;
        if (url.includes("/notice/get_agency_notice_preview") || url.includes("/notice/get_agency_notice_list")) {
          const json = await res.json();
          ingestNoticeJson(json);
        } else if (url.includes("GetHealthScoreRecord")) {
          const json = await res.json();
          const s = Number(json.Score ?? json.data?.Score ?? NaN);
          if (Number.isFinite(s) && s >= 0 && s <= 100) {
            interceptedHealthScore = Math.round(s);
          }
        }
      } catch {
      }
    });
    const ym = monthKey.replace("-", "");
    const violationUrl = `https://live-backstage.tiktok.com/portal/punishment/violation-center?activeCard=201&month=${ym}`;
    await page.goto(violationUrl, { waitUntil: "domcontentloaded", timeout: 45e3 });
    await page.waitForTimeout(4500);
    const authIssue = await verifySessionWithSoftReload(page, violationUrl);
    if (authIssue) {
      return { status: "auth_required", message: authIssue };
    }
    try {
      const feedJson = await page.evaluate(async () => {
        const ts = Math.floor(Date.now() / 1e3);
        const r = await fetch(
          `/creators/live/union_platform_api/notice/get_agency_notice_list/?UserID=0&FactionID=0&Language=11&Limit=20&Offset=0&Version=${ts}`,
          { credentials: "include" }
        );
        if (!r.ok) return null;
        return r.json();
      });
      if (feedJson && typeof feedJson === "object") {
        ingestNoticeJson(feedJson);
      }
    } catch {
    }
    if (unreadTotal === 0) {
      const badgeNum = await page.evaluate(() => {
        const btn = document.querySelector('button[data-id="index-header-notice"]');
        const parentTxt = btn?.parentElement?.textContent || btn?.textContent || "";
        const m = parentTxt.match(/\d+/);
        return m ? parseInt(m[0], 10) : 0;
      }).catch(() => 0);
      if (badgeNum > 0) unreadTotal = badgeNum;
    }
    const { headers: violHeaders, rows: violationRows } = await readVisibleSemiTableWithHeaders(page);
    const reasonCol = findHeaderCol(violHeaders, [/lý do|vi phạm|reason|violation/i], 0);
    const accountCol = findHeaderCol(
      violHeaders,
      [/nhà sáng tạo|tài khoản|creator|account|anchor|người dùng/i],
      -1
    );
    const timeCol = findHeaderCol(violHeaders, [/thời gian|ngày|time|date/i], 2);
    const penaltyCol = findHeaderCol(violHeaders, [/hình phạt|xử phạt|penalty|hậu quả/i], 3);
    const statusCol = findHeaderCol(violHeaders, [/trạng thái|kháng cáo|status|appeal/i], 4);
    const deadlineCol = findHeaderCol(violHeaders, [/hạn|deadline|thời hạn/i], 5);
    const managerCol = findHeaderCol(violHeaders, [/quản lý|đại diện|manager|agent/i], 6);
    for (const cells of violationRows) {
      if (cells.length < 4) continue;
      const reason = (cells[reasonCol] || cells[0] || "").trim();
      if (!reason || reason.toLowerCase().includes("ch\u01B0a c\xF3 d\u1EEF li\u1EC7u")) continue;
      let rawAccount = accountCol >= 0 && accountCol < cells.length ? (cells[accountCol] || "").split(/\r?\n/)[0].trim().replace(/^@/, "") : "";
      if (!rawAccount || /^\d+$/.test(rawAccount)) {
        const handleCell = cells.find(
          (c, idx) => idx !== reasonCol && /@[a-z0-9._]{2,}/i.test(c)
        );
        if (handleCell) {
          const m = handleCell.match(/@([a-z0-9._]{2,})/i);
          rawAccount = m ? m[1] : "";
        } else {
          rawAccount = "";
        }
      }
      const violationTime = (cells[timeCol] || "").replace(/\r?\n/g, " ").trim();
      const penalty = (cells[penaltyCol] || "").replace(/\r?\n/g, " / ").trim();
      const appealStatus = (cells[statusCol] || "").replace(/\r?\n/g, " ").trim();
      const appealDeadline = (cells[deadlineCol] || "").replace(/\r?\n/g, " ").trim();
      const manager = (cells[managerCol] || "").trim();
      const creatorLabel = rawAccount || "Xem chi ti\u1EBFt tr\xEAn Backstage";
      const vid = `${ym}_${rawAccount || "summary"}_${violationTime}_${reason.slice(0, 32)}`;
      violationMap.set(vid, {
        id: vid,
        creatorId: creatorLabel,
        reason,
        violationTime,
        penalty,
        appealStatus,
        appealDeadline,
        manager,
        month: monthKey
      });
    }
    let healthScore = interceptedHealthScore;
    try {
      await page.goto("https://live-backstage.tiktok.com/portal/punishment/health-score", {
        waitUntil: "domcontentloaded",
        timeout: 3e4
      });
      await page.waitForTimeout(3e3);
      if (interceptedHealthScore !== null) {
        healthScore = interceptedHealthScore;
      } else {
        healthScore = await page.evaluate(() => {
          const scope = document.querySelector("main") || document.querySelector('[class*="healthScore" i]');
          if (!scope) return null;
          const scoreEl = scope.querySelector('div[class*="scoreValue-"], [class*="scoreValue"]');
          if (scoreEl) {
            const raw = parseInt((scoreEl.textContent || "").trim(), 10);
            if (Number.isFinite(raw) && raw >= 0 && raw <= 100) return raw;
          }
          const txt = scope.innerText || "";
          const m1 = txt.match(/Điểm tuân thủ hiện tại[\s\r\n]*(\d{1,3})[\s\r\n]*(?:trên\s*100|\/\s*100)/i);
          if (m1) {
            const v = parseInt(m1[1], 10);
            if (v >= 0 && v <= 100) return v;
          }
          const m2 = txt.match(/(\d{1,3})[\s\r\n]*(?:trên\s*100\s*điểm|\/\s*100)/i);
          if (m2) {
            const v = parseInt(m2[1], 10);
            if (v >= 0 && v <= 100) return v;
          }
          return null;
        });
      }
    } catch {
    }
    const notices = Array.from(noticeMap.values()).sort((a, b) => b.sendTime - a.sendTime);
    const violations = Array.from(violationMap.values());
    return {
      status: "ok",
      message: `\u0110\xE3 qu\xE9t ${notices.length} th\xF4ng b\xE1o (${unreadTotal} ch\u01B0a \u0111\u1ECDc), ${violations.length} vi ph\u1EA1m (${monthKey}), \u0110i\u1EC3m tu\xE2n th\u1EE7: ${healthScore ?? "N/A"}/100.`,
      snapshot: {
        month: monthKey,
        healthScore,
        unreadTotal,
        unreadByCategory,
        notices,
        violations
      }
    };
  } catch (err) {
    return {
      status: "error",
      message: `L\u1ED7i qu\xE9t Th\xF4ng b\xE1o & Vi ph\u1EA1m Backstage: ${err instanceof Error ? err.message : String(err)}`
    };
  } finally {
    if (context) {
      await context.close().catch(() => {
      });
    }
  }
}

// server/idolWebClient.ts
var sessionCache = {
  key: "",
  token: "",
  userDisplayName: "",
  etag: "",
  lastSnapshot: null,
  lastLoginFailTs: 0,
  lastLoginFailMsg: ""
};
var LOGIN_FAIL_COOLDOWN_MS = 10 * 6e4;
function cleanBaseUrl(url) {
  return String(url || "http://127.0.0.1:8080").trim().replace(/\/+$/, "");
}
function resetIdolWebSessionCache() {
  sessionCache.key = "";
  sessionCache.token = "";
  sessionCache.userDisplayName = "";
  sessionCache.etag = "";
  sessionCache.lastLoginFailTs = 0;
  sessionCache.lastLoginFailMsg = "";
}
function getCachedIdolWebSnapshot() {
  return sessionCache.lastSnapshot;
}
function getIdolWebConnectionInfo() {
  return {
    connected: Boolean(sessionCache.token && sessionCache.lastSnapshot),
    userDisplayName: sessionCache.userDisplayName
  };
}
async function loginToIdolWeb(config, options) {
  const base = cleanBaseUrl(config.baseUrl);
  const username = String(config.username || "").trim();
  const pin = String(config.pin || "").trim();
  const cacheKey = `${base}|${username.toLowerCase()}`;
  if (!username || !pin) {
    return {
      ok: false,
      msg: "Ch\u01B0a nh\u1EADp T\xEAn \u0111\u0103ng nh\u1EADp & M\xE3 PIN t\xE0i kho\u1EA3n TikTok Idol Web (Port 8080)."
    };
  }
  if (!options?.bypassCooldown && sessionCache.key === cacheKey && sessionCache.lastLoginFailTs > 0 && Date.now() - sessionCache.lastLoginFailTs < LOGIN_FAIL_COOLDOWN_MS) {
    return {
      ok: false,
      msg: sessionCache.lastLoginFailMsg || "\u0110ang t\u1EA1m ngh\u1EC9 sau l\u1ED7i \u0111\u0103ng nh\u1EADp (ch\u1ED1ng gi\u1EDBi h\u1EA1n t\u1EA7n su\u1EA5t 429)."
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6e3);
  try {
    const resp = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, pin }),
      signal: controller.signal
    });
    clearTimeout(timer);
    let data = {};
    try {
      data = await resp.json();
    } catch {
    }
    if (!resp.ok || !data.ok || !data.token) {
      const msg = data.msg || `TikTok Idol Web t\u1EEB ch\u1ED1i \u0111\u0103ng nh\u1EADp (HTTP ${resp.status})`;
      sessionCache.key = cacheKey;
      sessionCache.token = "";
      sessionCache.lastLoginFailTs = Date.now();
      sessionCache.lastLoginFailMsg = msg;
      return { ok: false, msg };
    }
    const displayName = String(data.user?.display_name || data.user?.username || username).trim();
    sessionCache.key = cacheKey;
    sessionCache.token = String(data.token).trim();
    sessionCache.userDisplayName = displayName;
    sessionCache.etag = "";
    sessionCache.lastLoginFailTs = 0;
    sessionCache.lastLoginFailMsg = "";
    return {
      ok: true,
      token: sessionCache.token,
      displayName,
      msg: `\u0110\xE3 \u0111\u0103ng nh\u1EADp TikTok Idol Web (${displayName})`
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      msg: `Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c TikTok Idol Web (${base}): ${err instanceof Error ? err.message : String(err)}`
    };
  }
}
async function fetchIdolWebRealtimeSnapshot(config, options) {
  const base = cleanBaseUrl(config.baseUrl);
  const username = String(config.username || "").trim();
  const cacheKey = `${base}|${username.toLowerCase()}`;
  if (sessionCache.key !== cacheKey) {
    sessionCache.token = "";
    sessionCache.etag = "";
    sessionCache.userDisplayName = "";
  }
  if (!sessionCache.token) {
    const loginRes = await loginToIdolWeb(config, {
      bypassCooldown: options?.bypassLoginCooldown
    });
    if (!loginRes.ok) {
      return {
        ok: false,
        authRequired: true,
        snapshot: sessionCache.lastSnapshot,
        msg: loginRes.msg
      };
    }
  }
  const doGet = async (token, allowEtag) => {
    const qs = new URLSearchParams();
    if (config.companyId && config.companyId.trim()) {
      qs.set("company_id", config.companyId.trim());
    }
    const qStr = qs.toString() ? `?${qs.toString()}` : "";
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    };
    if (allowEtag && sessionCache.etag && sessionCache.lastSnapshot) {
      headers["If-None-Match"] = sessionCache.etag;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8e3);
    try {
      const resp = await fetch(`${base}/api/tiktok/idols${qStr}`, {
        method: "GET",
        headers,
        signal: controller.signal
      });
      clearTimeout(timer);
      return resp;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };
  try {
    let resp = await doGet(sessionCache.token, !options?.forceFresh);
    if (resp.status === 401) {
      sessionCache.token = "";
      sessionCache.etag = "";
      const relogin = await loginToIdolWeb(config, {
        bypassCooldown: options?.bypassLoginCooldown
      });
      if (!relogin.ok || !relogin.token) {
        return {
          ok: false,
          authRequired: true,
          snapshot: sessionCache.lastSnapshot,
          msg: relogin.msg
        };
      }
      resp = await doGet(relogin.token, false);
    }
    const vnNow = getVnTimeParts();
    const nowMs = Date.now();
    const vnLabel = `${vnNow.timeStr} ${vnNow.displayDate}`;
    if (resp.status === 304 && sessionCache.lastSnapshot) {
      const refreshed = {
        ...sessionCache.lastSnapshot,
        fetchedAtIso: new Date(nowMs).toISOString(),
        fetchedAtVn: vnLabel,
        fetchedAtTs: nowMs
      };
      sessionCache.lastSnapshot = refreshed;
      return {
        ok: true,
        notModified: true,
        snapshot: refreshed,
        msg: `Realtime 304 Not Modified (${refreshed.records.length} Idol, c\u1EADp nh\u1EADt ${vnLabel})`
      };
    }
    if (!resp.ok) {
      return {
        ok: false,
        snapshot: sessionCache.lastSnapshot,
        msg: `TikTok Idol Web tr\u1EA3 l\u1ED7i HTTP ${resp.status}`
      };
    }
    const newEtag = resp.headers.get("etag") || "";
    const json = await resp.json();
    const records = parseIdolWebPayload(json);
    const snapshot = {
      fetchedAtIso: new Date(nowMs).toISOString(),
      fetchedAtVn: vnLabel,
      fetchedAtTs: nowMs,
      sourceUrl: base,
      totalFromSource: records.length,
      records
    };
    sessionCache.etag = newEtag;
    sessionCache.lastSnapshot = snapshot;
    return {
      ok: true,
      snapshot,
      msg: `\u0110\xE3 \u0111\u1ED3ng b\u1ED9 realtime ${records.length} Idol t\u1EEB TikTok Idol Web (${vnLabel})`
    };
  } catch (err) {
    return {
      ok: false,
      snapshot: sessionCache.lastSnapshot,
      msg: `L\u1ED7i \u0111\u1ECDc d\u1EEF li\u1EC7u realtime t\u1EEB ${base}: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

// server/recruiterWorker.ts
function randomDelayMs(minMs, maxMs) {
  return Math.floor(minMs + Math.random() * Math.max(100, maxMs - minMs));
}
async function politePause(page, minMs, maxMs) {
  await page.waitForTimeout(randomDelayMs(minMs, maxMs));
}
async function politeClick(locator, page, afterMinMs = 1100, afterMaxMs = 2100) {
  await locator.scrollIntoViewIfNeeded().catch(() => {
  });
  await politePause(page, 450, 950);
  try {
    await locator.click({ timeout: 6e3 });
  } catch {
    await locator.click({ force: true });
  }
  await politePause(page, afterMinMs, afterMaxMs);
}
async function politeType(locator, page, text, perCharDelayMs = 65) {
  await locator.scrollIntoViewIfNeeded().catch(() => {
  });
  await politePause(page, 400, 800);
  try {
    await locator.click({ timeout: 5e3 });
  } catch {
    await locator.click({ force: true });
  }
  await locator.fill("");
  await politePause(page, 300, 600);
  await locator.pressSequentially(text, { delay: perCharDelayMs });
  await politePause(page, 800, 1400);
}
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function ingestLeadsResponse(json, map, fallbackTab) {
  const data = json.data || json;
  const baseMap = data.HostBaseInfoMap || {};
  const list = Array.isArray(data.LeadList) ? data.LeadList : [];
  for (const item of list) {
    const parsed = parseGetLeadsV2Item(item, baseMap, fallbackTab);
    if (!parsed) continue;
    const key = parsed.username.toLowerCase();
    const prev = map.get(key);
    map.set(key, {
      username: prev?.username || parsed.username,
      userId: parsed.userId || prev?.userId,
      nickname: parsed.nickname || prev?.nickname || parsed.username,
      ownerAgentName: parsed.ownerAgentName || prev?.ownerAgentName,
      sourceTab: prev?.sourceTab === "contacted" ? "contacted" : parsed.sourceTab,
      inviteCheckStatus: parsed.inviteCheckStatus !== void 0 ? parsed.inviteCheckStatus : prev?.inviteCheckStatus,
      hasJoinedAgency: parsed.hasJoinedAgency || Boolean(prev?.hasJoinedAgency),
      isApplied: parsed.isApplied || Boolean(prev?.isApplied),
      followers: Math.max(parsed.followers, prev?.followers ?? 0),
      likes: Math.max(parsed.likes, prev?.likes ?? 0),
      videos: Math.max(parsed.videos, prev?.videos ?? 0),
      diamonds30d: Math.max(parsed.diamonds30d, prev?.diamonds30d ?? 0),
      liveSessions30d: Math.max(parsed.liveSessions30d, prev?.liveSessions30d ?? 0),
      liveHours30d: Math.max(parsed.liveHours30d, prev?.liveHours30d ?? 0),
      canUseStandard: parsed.canUseStandard ?? prev?.canUseStandard,
      canUsePremiumOnly: parsed.canUsePremiumOnly ?? prev?.canUsePremiumOnly
    });
  }
}
async function ensureListViewOnScoutPage(page) {
  const listLabel = page.locator('div[data-id="switch-display-mode"] label').nth(1);
  if (await listLabel.count() > 0) {
    const cls = await listLabel.getAttribute("class").catch(() => "") || "";
    if (!cls.includes("semi-radio-checked")) {
      await politeClick(listLabel, page, 2200, 3400);
    }
  }
}
async function clearSearchOnScoutPage(page) {
  const input = page.locator('input[placeholder*="T\xEAn ng\u01B0\u1EDDi d\xF9ng" i], input[placeholder*="username" i]').first();
  if (await input.count() === 0) return;
  const val = await input.inputValue().catch(() => "");
  if (val.trim()) {
    await politeClick(input, page, 350, 650);
    await input.fill("").catch(() => {
    });
    await input.press("Enter").catch(() => {
    });
    await politePause(page, 1800, 2800);
  }
}
async function navigateToScoutTab(page, tab) {
  await clearSearchOnScoutPage(page);
  if (tab === "contacted") {
    const t = page.getByRole("tab", { name: /Đã liên hệ/i }).first();
    if (await t.count() > 0) {
      const sel = await t.getAttribute("aria-selected").catch(() => "");
      if (sel !== "true") {
        await politeClick(t, page, 3500, 5200);
      }
    }
    return;
  }
  const reviewTab = page.getByRole("tab", { name: /Cần đánh giá/i }).first();
  if (await reviewTab.count() > 0) {
    const sel = await reviewTab.getAttribute("aria-selected").catch(() => "");
    if (sel !== "true") {
      await politeClick(reviewTab, page, 2500, 3800);
    }
  }
  const subTab = page.getByRole("tab", { name: tab === "owned" ? /Đã sở hữu/i : /Chưa chỉ định/i }).first();
  if (await subTab.count() > 0) {
    const sel = await subTab.getAttribute("aria-selected").catch(() => "");
    if (sel !== "true") {
      await politeClick(subTab, page, 3500, 5200);
    }
  }
}
function findCreatorRow(page, username) {
  return page.locator('tbody.semi-table-tbody tr.semi-table-row, div[data-id="scout-creator-card-item"]').filter({ hasText: new RegExp(escapeRegex(username), "i") }).first();
}
async function searchCreatorOnScoutPage(page, username) {
  if (await findCreatorRow(page, username).count() > 0) {
    await politePause(page, 900, 1600);
    return true;
  }
  const input = page.locator('input[placeholder*="T\xEAn ng\u01B0\u1EDDi d\xF9ng" i], input[placeholder*="username" i]').first();
  if (await input.count() === 0) return false;
  await politeType(input, page, username, 75);
  await input.press("Enter").catch(() => {
  });
  await politePause(page, 3e3, 4400);
  return true;
}
async function closeAnyModal(page) {
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Escape").catch(() => {
    });
    await page.waitForTimeout(350);
  }
  await page.evaluate(() => {
    const closeBtns = Array.from(
      document.querySelectorAll(
        '.semi-modal-close, .semi-sidesheet-close, button[aria-label="close" i]'
      )
    );
    closeBtns.forEach((b) => b.click());
  }).catch(() => {
  });
  await page.waitForTimeout(400);
}
async function assignLeadToAgent(params) {
  const { page, candidate, config, dryRun } = params;
  const targetAgent = (config.assignToAgent || "").trim();
  if (!config.autoAssignBeforeOutreach || !targetAgent) {
    return { assigned: false, reason: "B\u1ECF qua ch\u1EC9 \u0111\u1ECBnh \u0111\u1EA1i di\u1EC7n (\u0111ang t\u1EAFt)" };
  }
  if (candidate.ownerAgentName && candidate.ownerAgentName.toLowerCase().includes(targetAgent.toLowerCase().split("@")[0])) {
    return { assigned: false, reason: `\u0110\xE3 thu\u1ED9c s\u1EDF h\u1EEFu ${candidate.ownerAgentName}` };
  }
  const row = findCreatorRow(page, candidate.username);
  if (await row.count() === 0) return { assigned: false, reason: "Kh\xF4ng th\u1EA5y d\xF2ng \u0111\u1EC3 ch\u1EC9 \u0111\u1ECBnh" };
  const assignBtn = row.locator('button[data-id="assign-lead"], button:has-text("Ch\u1EC9 \u0111\u1ECBnh")').first();
  if (await assignBtn.count() === 0 || !await assignBtn.isVisible().catch(() => false)) {
    return { assigned: false, reason: "Kh\xF4ng c\xF3 n\xFAt Ch\u1EC9 \u0111\u1ECBnh tr\xEAn d\xF2ng" };
  }
  await politeClick(assignBtn, page, 1400, 2200);
  const modal = page.locator("div.semi-modal-wrap.semi-modal-wrap-center, div.semi-modal-wrap").first();
  if (await modal.count() === 0) {
    return { assigned: false, reason: "Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c h\u1ED9p tho\u1EA1i Ch\u1ECDn m\u1ED9t \u0111\u1EA1i di\u1EC7n m\u1EDBi" };
  }
  const selectTrigger = modal.locator(".semi-select").first();
  if (await selectTrigger.count() === 0) {
    await closeAnyModal(page);
    return { assigned: false, reason: "Kh\xF4ng th\u1EA5y \xF4 Ch\u1ECDn \u0111\u1EA1i di\u1EC7n" };
  }
  await politeClick(selectTrigger, page, 900, 1500);
  const option = page.locator('[role="option"].semi-select-option').filter({ hasText: new RegExp(targetAgent.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).first();
  const fallbackOption = page.locator('[role="option"].semi-select-option').filter({ hasText: new RegExp(targetAgent.split("@")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).first();
  const chosenOpt = await option.count() > 0 ? option : fallbackOption;
  if (await chosenOpt.count() === 0) {
    await closeAnyModal(page);
    return { assigned: false, reason: `Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EA1i di\u1EC7n "${targetAgent}" trong danh s\xE1ch` };
  }
  await politeClick(chosenOpt, page, 1e3, 1700);
  const confirmBtn = modal.locator(".semi-modal-footer button").filter({ hasText: /Xác nhận/i }).first();
  const cancelBtn = modal.locator(".semi-modal-footer button").filter({ hasText: /Hủy/i }).first();
  if (dryRun) {
    if (await cancelBtn.count() > 0) {
      await politeClick(cancelBtn, page, 700, 1200);
    } else {
      await closeAnyModal(page);
    }
    return { assigned: true, reason: `DRY-RUN OK: S\u1EB5n s\xE0ng ph\xE2n b\u1ED5 cho ${targetAgent}` };
  }
  if (await confirmBtn.count() > 0 && !await confirmBtn.isDisabled().catch(() => true)) {
    await politeClick(confirmBtn, page, 2600, 3800);
    return { assigned: true, reason: `\u0110\xE3 ph\xE2n b\u1ED5 \u1EE9ng vi\xEAn v\u1EC1 ${targetAgent}` };
  }
  await closeAnyModal(page);
  return { assigned: false, reason: "N\xFAt X\xE1c nh\u1EADn ch\u1EC9 \u0111\u1ECBnh ch\u01B0a s\xE1ng" };
}
async function processAppliedLeadFormalInvite(params) {
  const { page, candidate, config, dryRun, latestBatchCheckRef } = params;
  const authBefore = await detectAuthOrCaptcha(page);
  if (authBefore) return { outcome: "auth_required", reason: authBefore };
  await navigateToScoutTab(page, candidate.sourceTab || "owned");
  const searched = await searchCreatorOnScoutPage(page, candidate.username);
  if (!searched) return { outcome: "failed", reason: "Kh\xF4ng t\xECm th\u1EA5y \xF4 t\xECm ki\u1EBFm tr\xEAn trang Chi\xEAu m\u1ED9" };
  if (await findCreatorRow(page, candidate.username).count() === 0) {
    const altTab = candidate.sourceTab === "contacted" ? "owned" : "contacted";
    await navigateToScoutTab(page, altTab);
    await searchCreatorOnScoutPage(page, candidate.username);
  }
  const assignRes = await assignLeadToAgent({ page, candidate, config, dryRun });
  if (assignRes.assigned && !dryRun) {
    if (await findCreatorRow(page, candidate.username).count() === 0) {
      await navigateToScoutTab(page, "owned");
      await searchCreatorOnScoutPage(page, candidate.username);
    }
  }
  let openedInviteWizard = false;
  const row = findCreatorRow(page, candidate.username);
  if (await row.count() === 0) {
    return { outcome: "failed", reason: `Kh\xF4ng th\u1EA5y d\xF2ng @${candidate.username} tr\xEAn tab ${candidate.sourceTab || "owned"}` };
  }
  const directInviteBtn = row.locator('button[data-id="send-invitation"], button:has-text("M\u1EDDi")').first();
  const directEnabled = await directInviteBtn.count() > 0 && await directInviteBtn.isVisible().catch(() => false) && await directInviteBtn.getAttribute("aria-disabled").catch(() => "false") !== "true" && !await directInviteBtn.isDisabled().catch(() => true);
  if (directEnabled) {
    latestBatchCheckRef.data = null;
    await directInviteBtn.click({ force: true });
    await page.waitForTimeout(2400);
    openedInviteWizard = true;
  } else {
    const moreBtn = row.locator('button[data-id="dropItem-more"]').first();
    let drawerOpened = false;
    if (await moreBtn.count() > 0) {
      await moreBtn.click({ force: true });
      await page.waitForTimeout(700);
      const detailMenu = page.locator('[role="menuitem"], .semi-dropdown-item, li').filter({ hasText: /Xem chi tiết/i }).first();
      if (await detailMenu.count() > 0) {
        await detailMenu.click({ force: true });
        await page.waitForTimeout(1800);
        drawerOpened = true;
      }
    }
    if (!drawerOpened) {
      const infoEl = row.locator('div[data-id="creator-info"]').first();
      if (await infoEl.count() > 0) {
        await infoEl.click({ force: true }).catch(() => {
        });
      } else {
        await row.click({ force: true }).catch(() => {
        });
      }
      await page.waitForTimeout(1800);
    }
    const drawerInviteBtn = page.locator('.semi-sidesheet button, [role="dialog"] button').filter({ hasText: /^\+?\s*Mời$/i }).first();
    if (await drawerInviteBtn.count() > 0) {
      latestBatchCheckRef.data = null;
      await drawerInviteBtn.click({ force: true });
      await page.waitForTimeout(2500);
      openedInviteWizard = true;
    }
  }
  if (!openedInviteWizard) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c h\u1ED9p tho\u1EA1i + M\u1EDDi (\u1EE9ng vi\xEAn ch\u01B0a \u1EDF tr\u1EA1ng th\xE1i \u0110\xE3 \u0111\u0103ng k\xFD)" };
  }
  const authWiz = await detectAuthOrCaptcha(page);
  if (authWiz) {
    await closeAnyModal(page);
    return { outcome: "auth_required", reason: authWiz };
  }
  const checkData = latestBatchCheckRef.data;
  if (checkData) {
    const anchorList = Array.isArray(checkData.AnchorList) ? checkData.AnchorList : [];
    const entry = anchorList[0];
    if (entry) {
      const anchorStatus = Number(entry.AnchorStatus ?? 0);
      const canUseTypes = Array.isArray(entry.CanUseInvitationType) ? entry.CanUseInvitationType.map(Number) : [];
      const hasBricRisk = Boolean(entry.HasBricRisk);
      const withdraw15d = Number(entry.DirectWithdrawIn15DayCount180d ?? 0);
      if (hasBricRisk || withdraw15d > 0) {
        await closeAnyModal(page);
        return {
          outcome: "skipped_risk",
          reason: hasBricRisk ? "TikTok g\u1EAFn c\u1EDD r\u1EE7i ro (HasBricRisk)" : `T\u1EEBng r\xFAt \u0111\u1EA1i l\xFD trong 15 ng\xE0y (${withdraw15d})`
        };
      }
      if (config.onlyStandardInvites && !canUseTypes.includes(3)) {
        await closeAnyModal(page);
        if (canUseTypes.includes(6)) {
          return { outcome: "skipped_premium", reason: "Y\xEAu c\u1EA7u L\u1EDDi m\u1EDDi cao c\u1EA5p (b\u1EA3o v\u1EC7 7 v\xE9 Cao c\u1EA5p)" };
        }
        return { outcome: "failed", reason: `Kh\xF4ng d\xF9ng \u0111\u01B0\u1EE3c L\u1EDDi m\u1EDDi th\u01B0\u1EDDng (types=${JSON.stringify(canUseTypes)})` };
      }
      if (anchorStatus !== 0) {
        await closeAnyModal(page);
        return { outcome: "failed", reason: `\u1EE8ng vi\xEAn kh\xF4ng s\u1EB5n s\xE0ng m\u1EDDi (AnchorStatus=${anchorStatus})` };
      }
    }
  }
  const wizardText = await page.evaluate(() => document.body?.innerText || "");
  if (config.onlyStandardInvites && /Loại lời mời[\s\S]{0,120}Cao cấp/i.test(wizardText) && !/Thông thường/i.test(wizardText)) {
    await closeAnyModal(page);
    return { outcome: "skipped_premium", reason: "Giao di\u1EC7n hi\u1EC3n th\u1ECB L\u1EDDi m\u1EDDi cao c\u1EA5p \u2014 \u0111\xE3 ch\u1EB7n an to\xE0n" };
  }
  const inviteDialog = page.locator('[role="dialog"], .semi-modal, .semi-sidesheet').filter({ hasText: /Mời nhà sáng tạo|Chọn nhà sáng tạo để mời/i }).last();
  const step1InviteBtn = await inviteDialog.count() > 0 ? inviteDialog.locator("button").filter({ hasText: /^Mời$/i }).first() : page.locator('[role="dialog"] button, .semi-modal button').filter({ hasText: /^Mời$/i }).last();
  if (await step1InviteBtn.count() === 0) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng th\u1EA5y n\xFAt M\u1EDDi trong h\u1ED9p tho\u1EA1i B\u01B0\u1EDBc 1" };
  }
  await politeClick(step1InviteBtn, page, 2e3, 3200);
  const continueTrialBtn = page.locator("button").filter({ hasText: /Tiếp tục mời/i }).first();
  if (await continueTrialBtn.count() > 0 && await continueTrialBtn.isVisible().catch(() => false)) {
    if (!config.allowTrialLiveChallenge) {
      await closeAnyModal(page);
      return { outcome: "failed", reason: "B\u1ECF qua v\xEC thi\u1EBFu l\u1ECBch s\u1EED ph\xE1t l\u1EA1i (theo c\u1EA5u h\xECnh)" };
    }
    await politeClick(continueTrialBtn, page, 2e3, 3200);
  }
  const inviteCodeRequired = await page.locator('input#InviteCode[aria-required="true"]').count();
  if (inviteCodeRequired > 0) {
    await closeAnyModal(page);
    return {
      outcome: "failed",
      reason: "TikTok y\xEAu c\u1EA7u M\xE3 l\u1EDDi m\u1EDDi 6 ch\u1EEF c\xE1i \u2014 c\u1EA7n \u1EE9ng vi\xEAn b\u1EA5m th\u1EBB \u0110\u0103ng k\xFD tr\u01B0\u1EDBc"
    };
  }
  const nowUtc = /* @__PURE__ */ new Date();
  const utcDateTitle = `${nowUtc.getUTCFullYear()}-${String(nowUtc.getUTCMonth() + 1).padStart(2, "0")}-${String(nowUtc.getUTCDate()).padStart(2, "0")}`;
  const startCombo = page.locator('.semi-form-field[x-field-id="SignStartTime"] [role="combobox"], .semi-form-field[x-field-id="SignStartTime"] input').first();
  if (await startCombo.count() === 0) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng t\xECm th\u1EA5y \xF4 Ng\xE0y b\u1EAFt \u0111\u1EA7u h\u1EE3p \u0111\u1ED3ng (SignStartTime)" };
  }
  await politeClick(startCombo, page, 1e3, 1700);
  const todayCell = page.locator(`[role="gridcell"][title="${utcDateTitle}"]`).first();
  if (await todayCell.count() > 0) {
    await politeClick(todayCell, page, 1200, 2e3);
  } else {
    const fallbackToday = page.locator('.semi-datepicker-day-today, [role="gridcell"][aria-current="date"]').first();
    if (await fallbackToday.count() > 0) {
      await politeClick(fallbackToday, page, 1200, 2e3);
    }
  }
  const leaseLabel = `${config.contractYears} n\u0103m`;
  const leaseCombo = page.locator('#LeaseTime[role="combobox"], .semi-form-field[x-field-id="LeaseTime"] .semi-select').first();
  await politeClick(leaseCombo, page, 1e3, 1700);
  const leaseOption = page.locator('.semi-select-option, [role="option"]').filter({ hasText: new RegExp(`^\\s*${leaseLabel}\\s*$`, "i") }).first();
  if (await leaseOption.count() === 0) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: `Kh\xF4ng t\xECm th\u1EA5y t\xF9y ch\u1ECDn th\u1EDDi h\u1EA1n "${leaseLabel}"` };
  }
  await politeClick(leaseOption, page, 1200, 2e3);
  if (config.language) {
    const langCombo = page.locator('#FirstLanguageLabel[role="combobox"]').first();
    if (await langCombo.count() > 0) {
      await politeClick(langCombo, page, 800, 1400).catch(() => {
      });
      const langInput = langCombo.locator("input").first();
      if (await langInput.count() > 0) {
        await politeType(langInput, page, config.language, 60).catch(() => {
        });
      }
      const langOpt = page.locator('.semi-select-option, [role="option"]').filter({ hasText: new RegExp(`^\\s*${config.language}\\s*$`, "i") }).first();
      if (await langOpt.count() > 0) {
        await politeClick(langOpt, page, 900, 1500).catch(() => {
        });
      }
    }
  }
  const previewBtn = page.locator('button[data-id="invite-host-preview"]').first();
  if (await previewBtn.count() === 0) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng t\xECm th\u1EA5y n\xFAt Xem tr\u01B0\u1EDBc" };
  }
  await politeClick(previewBtn, page, 2200, 3400);
  const finalSubmitBtn = page.locator('button[data-id="invite-host-invite"]').first();
  if (await finalSubmitBtn.count() === 0 || await finalSubmitBtn.isDisabled().catch(() => true)) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng sang \u0111\u01B0\u1EE3c b\u01B0\u1EDBc Xem tr\u01B0\u1EDBc ho\u1EB7c n\xFAt M\u1EDDi b\u1ECB kh\xF3a" };
  }
  if (dryRun) {
    await closeAnyModal(page);
    return {
      outcome: "invited",
      reason: `DRY-RUN OK: \u0110\xE3 x\xE1c minh t\u1EDBi n\xFAt G\u1EEDi l\u1EDDi m\u1EDDi (H\u0110 ${leaseLabel} \xB7 L\u1EDDi m\u1EDDi th\u01B0\u1EDDng)`
    };
  }
  await politeClick(finalSubmitBtn, page, 3500, 5e3);
  const authAfter = await detectAuthOrCaptcha(page);
  if (authAfter) {
    await closeAnyModal(page);
    return { outcome: "auth_required", reason: authAfter };
  }
  await closeAnyModal(page);
  return {
    outcome: "invited",
    reason: `\u0110\xE3 g\u1EEDi L\u1EDDi m\u1EDDi th\xF4ng th\u01B0\u1EDDng (H\u0110 ${leaseLabel}) th\xE0nh c\xF4ng`
  };
}
async function processDiscoveryLeadOutreach(params) {
  const { context, page, candidate, config, dryRun } = params;
  const authBefore = await detectAuthOrCaptcha(page);
  if (authBefore) return { outcome: "auth_required", reason: authBefore };
  const primaryTab = candidate.sourceTab === "owned" ? "owned" : "unassigned";
  await navigateToScoutTab(page, primaryTab);
  const searched = await searchCreatorOnScoutPage(page, candidate.username);
  if (!searched) return { outcome: "failed", reason: "Kh\xF4ng t\xECm th\u1EA5y \xF4 t\xECm ki\u1EBFm tr\xEAn trang Chi\xEAu m\u1ED9" };
  if (await findCreatorRow(page, candidate.username).count() === 0) {
    const altTab = primaryTab === "unassigned" ? "owned" : "unassigned";
    await navigateToScoutTab(page, altTab);
    await searchCreatorOnScoutPage(page, candidate.username);
  }
  const assignRes = await assignLeadToAgent({ page, candidate, config, dryRun });
  if (assignRes.assigned && !dryRun) {
    if (await findCreatorRow(page, candidate.username).count() === 0) {
      await navigateToScoutTab(page, "owned");
      await searchCreatorOnScoutPage(page, candidate.username);
    }
  }
  const row = findCreatorRow(page, candidate.username);
  if (await row.count() === 0) {
    return { outcome: "failed", reason: `Kh\xF4ng th\u1EA5y @${candidate.username} tr\xEAn danh s\xE1ch` };
  }
  let chatBtn = row.locator('button[data-id="send-message"]').first();
  if (await chatBtn.count() === 0) {
    chatBtn = row.locator("button").filter({ hasText: /Trò chuyện/i }).first();
  }
  if (await chatBtn.count() === 0) {
    const infoEl = row.locator('div[data-id="creator-info"]').first();
    if (await infoEl.count() > 0) {
      await infoEl.click({ force: true }).catch(() => {
      });
      await page.waitForTimeout(1400);
    }
    chatBtn = page.locator('.semi-sidesheet button[data-id="send-message"], .semi-sidesheet button:has-text("Tr\xF2 chuy\u1EC7n"), [role="dialog"] button:has-text("Tr\xF2 chuy\u1EC7n")').first();
  }
  if (await chatBtn.count() === 0) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng t\xECm th\u1EA5y n\xFAt Tr\xF2 chuy\u1EC7n" };
  }
  if (dryRun) {
    await closeAnyModal(page);
    return {
      outcome: "outreached",
      reason: `DRY-RUN OK: @${candidate.username} \u0111\u1EA1t chu\u1EA9n & s\u1EB5n s\xE0ng m\u1EDF IM g\u1EEDi Th\u1EBB \u0110\u0103ng k\xFD (ch\u01B0a b\u1EA5m Tr\xF2 chuy\u1EC7n th\u1EADt)`
    };
  }
  const [popupPage] = await Promise.all([
    context.waitForEvent("page", { timeout: 12e3 }).catch(() => null),
    politeClick(chatBtn, page, 1200, 2e3)
  ]);
  let imPage = popupPage;
  let openedInSameTab = false;
  if (!imPage) {
    await politePause(page, 2500, 3500);
    if (page.url().includes("/instant-messages") || await page.locator('.im-layout-input textarea.semi-input-textarea, div[data-id="backstage_IM_input_extension_invitation_card"]').count() > 0) {
      imPage = page;
      openedInSameTab = true;
    }
  }
  if (!imPage) {
    await closeAnyModal(page);
    return { outcome: "failed", reason: "Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c khung Tin nh\u1EAFn t\u1EE9c th\xEC (IM)" };
  }
  try {
    await imPage.waitForLoadState("domcontentloaded", { timeout: 25e3 }).catch(() => {
    });
    await Promise.race([
      imPage.locator(".im-layout-input textarea.semi-input-textarea, textarea.semi-input-textarea").first().waitFor({ state: "visible", timeout: 15e3 }).catch(() => {
      }),
      imPage.locator('.im-layout-left [role="grid"]').first().waitFor({ state: "visible", timeout: 15e3 }).catch(() => {
      })
    ]);
    await politePause(imPage, 2500, 3800);
    const authIm = await detectAuthOrCaptcha(imPage);
    if (authIm) return { outcome: "auth_required", reason: authIm };
    await imPage.evaluate(() => {
      document.querySelectorAll('[role="dialog"]').forEach((el) => {
        if ((el.textContent || "").includes("B\u1EA1n c\xF3 tin nh\u1EAFn m\u1EDBi")) {
          el.style.display = "none";
        }
      });
    }).catch(() => {
    });
    const targetLower = candidate.username.toLowerCase();
    const matchesTargetRightPane = (raw) => {
      const normalized = raw.replace(/@\s+/g, "@").toLowerCase();
      return normalized.includes(`@${targetLower}`) || normalized.includes(targetLower);
    };
    const readRightPaneText = async () => imPage.locator(".im-layout-right").innerText().catch(() => "");
    let rightPaneText = await readRightPaneText();
    for (let w = 0; w < 6 && !matchesTargetRightPane(rightPaneText); w++) {
      await imPage.waitForTimeout(750);
      rightPaneText = await readRightPaneText();
    }
    const textarea = imPage.locator(".im-layout-input textarea.semi-input-textarea, textarea.semi-input-textarea").first();
    if (!matchesTargetRightPane(rightPaneText) || await textarea.count() === 0) {
      const targetNick = (candidate.nickname || "").trim();
      const byHandle = imPage.locator(".im-layout-left").getByText(candidate.username, { exact: false }).first();
      const byNick = targetNick && targetNick.toLowerCase() !== targetLower ? imPage.locator(".im-layout-left").getByText(targetNick, { exact: false }).first() : null;
      if (await byHandle.count() > 0) {
        await politeClick(byHandle, imPage, 1800, 2600);
      } else if (byNick && await byNick.count() > 0) {
        await politeClick(byNick, imPage, 1800, 2600);
      } else {
        const leftSearch = imPage.locator(".im-layout-left input").first();
        if (await leftSearch.count() > 0 && await leftSearch.isVisible().catch(() => false)) {
          await politeType(leftSearch, imPage, candidate.username, 55);
          await politePause(imPage, 1600, 2400);
          const searchedMatch = imPage.locator('.im-layout-left [role="grid"] > div > div, .im-layout-left li').filter({ hasText: new RegExp(escapeRegex(candidate.username), "i") }).first();
          const firstRow = imPage.locator('.im-layout-left [role="grid"] > div > div').first();
          if (await searchedMatch.count() > 0) {
            await politeClick(searchedMatch, imPage, 1800, 2600);
          } else if (await firstRow.count() > 0) {
            await politeClick(firstRow, imPage, 1800, 2600);
          }
        } else if (await textarea.count() === 0) {
          const topItem = imPage.locator('.im-layout-left [role="grid"] > div > div').first();
          if (await topItem.count() > 0) {
            await politeClick(topItem, imPage, 2e3, 2800);
          }
        }
      }
      rightPaneText = await readRightPaneText();
      for (let w = 0; w < 4 && !matchesTargetRightPane(rightPaneText); w++) {
        await imPage.waitForTimeout(700);
        rightPaneText = await readRightPaneText();
      }
    }
    if (rightPaneText.trim().length > 0 && !matchesTargetRightPane(rightPaneText)) {
      return {
        outcome: "failed",
        reason: `Khung IM \u0111ang m\u1EDF kh\xF4ng kh\u1EDBp @${candidate.username} \u2014 t\u1EF1 d\u1EEBng \u0111\u1EC3 tr\xE1nh nh\u1EAFn nh\u1EA7m`
      };
    }
    const cardTrigger = imPage.locator('div[data-id="backstage_IM_input_extension_invitation_card"]').first();
    if (await textarea.count() === 0 || await cardTrigger.count() === 0) {
      return { outcome: "failed", reason: "Kh\xF4ng t\u1EA3i \u0111\u01B0\u1EE3c khung chat IM ho\u1EB7c n\xFAt Li\xEAn k\u1EBFt m\u1EDDi" };
    }
    const alreadySentCard = await imPage.evaluate(() => {
      const msgPane = document.querySelector(
        'div[data-id="backstage_IM_messageList_container"]'
      );
      const msgText = (msgPane?.textContent || "").trim();
      return msgText.includes("\u0110\u0103ng k\xFD gia nh\u1EADp \u0110\u1EA1i l\xFD");
    }).catch(() => false);
    if (alreadySentCard) {
      return {
        outcome: "skipped_existing_chat",
        reason: '\u0110\xE3 t\u1EEBng g\u1EEDi th\u1EBB "\u0110\u0103ng k\xFD gia nh\u1EADp \u0110\u1EA1i l\xFD" trong khung chat IM n\xE0y tr\u01B0\u1EDBc \u0111\xF3'
      };
    }
    const introMsg = buildEffectiveOutreachMessage(config);
    if (introMsg) {
      await politeType(textarea, imPage, introMsg, 32);
      const sendBtn = imPage.locator('button[data-id="backstage_IM_send_btn"]').first();
      if (await sendBtn.count() > 0 && !await sendBtn.isDisabled().catch(() => true)) {
        await politeClick(sendBtn, imPage, 2400, 3600);
      }
      const stillInBox = await textarea.inputValue().catch(() => "");
      if (stillInBox.trim().length > 0) {
        await textarea.focus().catch(() => {
        });
        await imPage.keyboard.press("Enter").catch(() => {
        });
        await politePause(imPage, 2200, 3200);
      }
    }
    await politeClick(cardTrigger, imPage, 1600, 2600);
    const regCard = imPage.locator(
      'div[data-id="backstage_IM_input_sendlink_pm_mt_agencyTTBA_applytojoin_applied"], .im-input-extension-card-item'
    ).filter({ hasText: /Đăng ký gia nhập Đại lý/i }).first();
    if (await regCard.count() === 0) {
      return { outcome: "failed", reason: 'Kh\xF4ng t\xECm th\u1EA5y th\u1EBB "\u0110\u0103ng k\xFD gia nh\u1EADp \u0110\u1EA1i l\xFD" trong m\u1EE5c Li\xEAn k\u1EBFt m\u1EDDi' };
    }
    await politeClick(regCard, imPage, 3200, 4800);
    const authAfter = await detectAuthOrCaptcha(imPage);
    if (authAfter) return { outcome: "auth_required", reason: authAfter };
    const confirmedSent = await imPage.evaluate(() => {
      const msgPane = document.querySelector(
        'div[data-id="backstage_IM_messageList_container"]'
      );
      const msgText = (msgPane?.textContent || "").trim();
      const bubbles = msgPane ? msgPane.querySelectorAll(".im-message-item").length : 0;
      return msgText.includes("\u0110\u0103ng k\xFD gia nh\u1EADp \u0110\u1EA1i l\xFD") || bubbles > 0;
    }).catch(() => false);
    if (!confirmedSent) {
      return {
        outcome: "failed",
        reason: "\u0110\xE3 b\u1EA5m g\u1EEDi nh\u01B0ng ch\u01B0a th\u1EA5y bong b\xF3ng tin nh\u1EAFn/th\u1EBB xu\u1EA5t hi\u1EC7n trong khung chat IM"
      };
    }
    return {
      outcome: "outreached",
      reason: '\u0110\xE3 nh\u1EAFn l\u1EDDi ch\xE0o & g\u1EEDi th\u1EBB "\u0110\u0103ng k\xFD gia nh\u1EADp \u0110\u1EA1i l\xFD" qua IM th\xE0nh c\xF4ng (\u0111\xE3 x\xE1c nh\u1EADn hi\u1EC3n th\u1ECB)'
    };
  } finally {
    if (!openedInSameTab && imPage !== page) {
      await imPage.close().catch(() => {
      });
    } else if (openedInSameTab && !page.url().includes("/scout-creators")) {
      await page.goto("https://live-backstage.tiktok.com/portal/anchor/scout-creators", {
        waitUntil: "domcontentloaded",
        timeout: 3e4
      }).catch(() => {
      });
      await page.waitForTimeout(3e3);
      await ensureListViewOnScoutPage(page);
    }
    await closeAnyModal(page);
  }
}
async function runAutoRecruiterWorker(params) {
  const { rootDir, backstageConfig, recruiterConfig, recruiterState, dryRun } = params;
  const emptyOutcome = (status, message) => ({
    status,
    message,
    scannedCount: 0,
    eligibleCount: 0,
    invitedUsernames: [],
    outreachedUsernames: [],
    skippedPremium: [],
    skippedRisk: [],
    failedUsernames: [],
    previewCandidates: [],
    relationEntries: [],
    premiumRemainingCount: recruiterState.premiumRemainingCount
  });
  const profileDir = resolveProfilePath(rootDir, backstageConfig);
  if (!hasSavedChromeProfile(rootDir, backstageConfig)) {
    return emptyOutcome(
      "auth_required",
      "Ch\u01B0a c\xF3 h\u1ED3 s\u01A1 Chrome \u0111\xE3 \u0111\u0103ng nh\u1EADp Backstage tr\xEAn VPS. H\xE3y ch\u1EA1y DANG_NHAP_BACKSTAGE_1_LAN.bat tr\u01B0\u1EDBc!"
    );
  }
  let context = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(backstageConfig.headless));
    const page = context.pages()[0] ?? await context.newPage();
    const leadMap = /* @__PURE__ */ new Map();
    const latestBatchCheckRef = { data: null };
    let premiumRemainingCount = recruiterState.premiumRemainingCount;
    let currentCaptureTab = "unassigned";
    let leadApiHits = 0;
    page.on("response", async (res) => {
      try {
        const url = res.url();
        if (res.status() !== 200) return;
        if (url.includes("/host_recruitment/lead/get_leads") || url.includes("/host_recruitment/lead/")) {
          const ct = (res.headers()["content-type"] || "").toLowerCase();
          if (ct && !ct.includes("json") && !ct.includes("text/plain")) return;
          const json = await res.json();
          const d = json.data || json;
          if (Array.isArray(d.LeadList)) {
            leadApiHits += 1;
            ingestLeadsResponse(json, leadMap, currentCaptureTab);
          }
        } else if (url.includes("/union_invite/batch_check_anchor")) {
          const json = await res.json();
          latestBatchCheckRef.data = json.data || json;
        } else if (url.includes("/quota/get_broker_remain_quota")) {
          const json = await res.json();
          const list = json.List ?? json.data?.List ?? [];
          const prem = list.find((q) => Number(q.QuotaType) === 6);
          if (prem && prem.Remain !== void 0) {
            const n = parseInt(String(prem.Remain), 10);
            if (Number.isFinite(n)) premiumRemainingCount = n;
          }
        }
      } catch {
      }
    });
    const waitForScoutHydration = async () => {
      await Promise.race([
        page.locator('tbody.semi-table-tbody tr.semi-table-row, div[data-id="scout-creator-card-item"]').first().waitFor({ state: "visible", timeout: 12e3 }).catch(() => {
        }),
        page.getByRole("tab", { name: /Chưa chỉ định|Đã sở hữu|Đã liên hệ/i }).first().waitFor({ state: "visible", timeout: 12e3 }).catch(() => {
        })
      ]);
      await politePause(page, 2800, 4200);
    };
    await page.goto("https://live-backstage.tiktok.com/portal/anchor/scout-creators", {
      waitUntil: "domcontentloaded",
      timeout: 45e3
    });
    await waitForScoutHydration();
    const auth1 = await verifySessionWithSoftReload(
      page,
      "https://live-backstage.tiktok.com/portal/anchor/scout-creators"
    );
    if (auth1) return emptyOutcome("auth_required", auth1);
    await ensureListViewOnScoutPage(page);
    currentCaptureTab = "owned";
    await navigateToScoutTab(page, "owned");
    const authOwned = await detectAuthOrCaptcha(page);
    if (authOwned) return emptyOutcome("auth_required", authOwned);
    currentCaptureTab = "contacted";
    await navigateToScoutTab(page, "contacted");
    const authContacted = await detectAuthOrCaptcha(page);
    if (authContacted) return emptyOutcome("auth_required", authContacted);
    const countEligibleStage1 = () => {
      let n = 0;
      for (const l of leadMap.values()) {
        if (evaluateCandidateForAutoInvite(l, recruiterConfig, recruiterState).action === "outreach") {
          n += 1;
        }
      }
      return n;
    };
    const targetPoolSize = Math.max(recruiterConfig.maxOutreachPerRun + 4, 8);
    if (countEligibleStage1() < targetPoolSize) {
      currentCaptureTab = "unassigned";
      await navigateToScoutTab(page, "unassigned");
      const authUnassigned = await detectAuthOrCaptcha(page);
      if (authUnassigned) return emptyOutcome("auth_required", authUnassigned);
      const maxScanPages = recruiterConfig.requireLiveActivity ? 6 : 4;
      for (let pg = 2; pg <= maxScanPages; pg++) {
        if (countEligibleStage1() >= targetPoolSize) break;
        const nextPg = page.locator(`li[aria-label="Page ${pg}"]`).first();
        if (await nextPg.count() === 0) break;
        await politeClick(nextPg, page, 3200, 4600);
        const authPg = await detectAuthOrCaptcha(page);
        if (authPg) return emptyOutcome("auth_required", authPg);
      }
    }
    let zeroScanDiag = "";
    if (leadMap.size === 0) {
      const lateAuth = await detectAuthOrCaptcha(page);
      if (lateAuth) return emptyOutcome("auth_required", lateAuth);
      console.warn(
        `[RECRUITER] \u26A0\uFE0F L\u1EA7n qu\xE9t \u0111\u1EA7u \u0111\u01B0\u1EE3c 0 h\u1ED3 s\u01A1 (API hits: ${leadApiHits}, URL: ${page.url()}) \u2014 th\u1EED t\u1EA3i l\u1EA1i trang Chi\xEAu m\u1ED9 1 l\u1EA7n...`
      );
      currentCaptureTab = "unassigned";
      await page.goto("https://live-backstage.tiktok.com/portal/anchor/scout-creators", {
        waitUntil: "domcontentloaded",
        timeout: 45e3
      }).catch(() => {
      });
      await waitForScoutHydration();
      const authReload = await detectAuthOrCaptcha(page);
      if (authReload) return emptyOutcome("auth_required", authReload);
      await ensureListViewOnScoutPage(page);
      currentCaptureTab = "owned";
      await navigateToScoutTab(page, "owned");
      currentCaptureTab = "unassigned";
      await navigateToScoutTab(page, "unassigned");
      if (leadMap.size === 0) {
        const domRowCount = await page.locator('tbody.semi-table-tbody tr.semi-table-row, div[data-id="scout-creator-card-item"]').count().catch(() => 0);
        zeroScanDiag = ` | Ch\u1EA9n \u0111o\xE1n 0 h\u1ED3 s\u01A1: API=${leadApiHits} l\u1EA7n, DOM=${domRowCount} d\xF2ng (${page.url().replace(/^https?:\/\//, "").slice(0, 65)})`;
      }
    }
    const allLeads = rankRecruiterCandidates(
      Array.from(leadMap.values()),
      recruiterConfig.prioritizeAppliedLeads
    );
    console.log(
      `[RECRUITER] Qu\xE9t \u0111\u01B0\u1EE3c ${allLeads.length} h\u1ED3 s\u01A1 (\u0110\xE3 \u0111\u0103ng k\xFD: ${allLeads.filter((l) => l.isApplied).length}, \u0110\xE3 s\u1EDF h\u1EEFu: ${allLeads.filter((l) => l.sourceTab === "owned").length}, Ch\u01B0a ch\u1EC9 \u0111\u1ECBnh: ${allLeads.filter((l) => l.sourceTab === "unassigned").length})`
    );
    const toInviteStage2 = [];
    const toOutreachStage1 = [];
    const skippedPremium = [];
    const skippedRisk = [];
    for (const lead of allLeads) {
      const ev = evaluateCandidateForAutoInvite(lead, recruiterConfig, recruiterState);
      if (ev.action === "invite") {
        toInviteStage2.push(lead);
      } else if (ev.action === "outreach") {
        toOutreachStage1.push(lead);
      } else if (ev.skipCode === "skipped_premium") {
        skippedPremium.push({
          username: lead.username,
          nickname: lead.nickname || lead.username,
          followers: lead.followers,
          diamonds30d: lead.diamonds30d
        });
      } else if (ev.skipCode === "skipped_risk") {
        skippedRisk.push({ username: lead.username, reason: ev.reason });
      }
    }
    const inviteBudget = Math.max(
      0,
      Math.min(
        recruiterConfig.maxInvitesPerRun,
        recruiterConfig.maxInvitesPerDay - recruiterState.sentTodayCount
      )
    );
    const outreachBudget = recruiterConfig.outreachDiscoveryEnabled ? Math.max(
      0,
      Math.min(
        recruiterConfig.maxOutreachPerRun,
        recruiterConfig.maxOutreachPerDay - recruiterState.outreachedTodayCount
      )
    ) : 0;
    const invitedUsernames = [];
    const outreachedUsernames = [];
    const failedUsernames = [];
    let stage2Attempts = 0;
    const maxStage2Attempts = Math.max(inviteBudget * 2, inviteBudget + 3);
    for (const candidate of toInviteStage2) {
      if (invitedUsernames.length >= inviteBudget || stage2Attempts >= maxStage2Attempts) break;
      stage2Attempts += 1;
      const res = await processAppliedLeadFormalInvite({
        page,
        candidate,
        config: recruiterConfig,
        dryRun,
        latestBatchCheckRef
      });
      console.log(
        `[RECRUITER] Stage 2 @${candidate.username} (${candidate.sourceTab}): ${res.outcome} \u2014 ${res.reason}`
      );
      if (res.outcome === "auth_required") {
        return {
          status: "auth_required",
          message: res.reason,
          scannedCount: allLeads.length,
          eligibleCount: toInviteStage2.length + toOutreachStage1.length,
          invitedUsernames,
          outreachedUsernames,
          skippedPremium,
          skippedRisk,
          failedUsernames,
          previewCandidates: [...toInviteStage2.slice(0, 10), ...toOutreachStage1.slice(0, 10)],
          relationEntries: [],
          premiumRemainingCount
        };
      }
      if (res.outcome === "invited") {
        invitedUsernames.push(candidate.username);
      } else if (res.outcome === "skipped_premium") {
        skippedPremium.push({
          username: candidate.username,
          nickname: candidate.nickname || candidate.username,
          followers: candidate.followers,
          diamonds30d: candidate.diamonds30d
        });
      } else if (res.outcome === "skipped_risk") {
        skippedRisk.push({ username: candidate.username, reason: res.reason });
      } else {
        failedUsernames.push({ username: candidate.username, reason: res.reason });
      }
      if (!dryRun && invitedUsernames.length < inviteBudget && stage2Attempts < maxStage2Attempts) {
        await politePause(page, 3e4, 5e4);
      }
    }
    if (outreachBudget > 0 && toOutreachStage1.length > 0) {
      if (!dryRun && invitedUsernames.length > 0) {
        await politePause(page, 2e4, 35e3);
      }
      const liveCap = dryRun ? Math.min(1, outreachBudget) : outreachBudget;
      let verifiedDryRunIm = false;
      let stage1Attempts = 0;
      const maxStage1Attempts = Math.max(outreachBudget * 2, outreachBudget + 4);
      for (const candidate of toOutreachStage1) {
        if (outreachedUsernames.length >= outreachBudget || stage1Attempts >= maxStage1Attempts) {
          break;
        }
        if (dryRun && stage1Attempts >= liveCap && verifiedDryRunIm) {
          outreachedUsernames.push(candidate.username);
          continue;
        }
        stage1Attempts += 1;
        const res = await processDiscoveryLeadOutreach({
          context,
          page,
          candidate,
          config: recruiterConfig,
          dryRun
        });
        console.log(
          `[RECRUITER] Stage 1 @${candidate.username} (${candidate.sourceTab}): ${res.outcome} \u2014 ${res.reason}`
        );
        if (res.outcome === "auth_required") {
          return {
            status: "auth_required",
            message: res.reason,
            scannedCount: allLeads.length,
            eligibleCount: toInviteStage2.length + toOutreachStage1.length,
            invitedUsernames,
            outreachedUsernames,
            skippedPremium,
            skippedRisk,
            failedUsernames,
            previewCandidates: [...toInviteStage2.slice(0, 10), ...toOutreachStage1.slice(0, 10)],
            relationEntries: [],
            premiumRemainingCount
          };
        }
        if (res.outcome === "outreached") {
          verifiedDryRunIm = true;
          outreachedUsernames.push(candidate.username);
        } else {
          failedUsernames.push({ username: candidate.username, reason: res.reason });
        }
        if (!dryRun && outreachedUsernames.length < outreachBudget && stage1Attempts < maxStage1Attempts) {
          await politePause(page, 35e3, 55e3);
        }
      }
    }
    const relationEntries = [];
    try {
      await politePause(page, 3500, 5500);
      await page.goto("https://live-backstage.tiktok.com/portal/anchor/relation", {
        waitUntil: "domcontentloaded",
        timeout: 3e4
      });
      await politePause(page, 4e3, 5500);
      const rows = await page.evaluate(() => {
        const trs = Array.from(
          document.querySelectorAll('table[role="grid"].semi-table tbody tr.semi-table-row')
        );
        return trs.map(
          (tr) => Array.from(tr.querySelectorAll("td")).map((td) => (td.innerText || "").trim())
        );
      });
      for (const cells of rows) {
        if (cells.length < 5) continue;
        const uname = (cells[0] || cells[1] || "").split(/\r?\n/)[0].trim().replace(/^@/, "");
        if (!uname) continue;
        const statusCell = cells.find(
          (c) => /do đại lý quản lý|thử thách chưa hoàn thành|đã từ chối|hết hạn|đang chờ/i.test(c)
        );
        if (!statusCell) continue;
        relationEntries.push({
          username: uname,
          status: statusCell.split(/\r?\n/)[0].trim(),
          detail: statusCell.replace(/\r?\n/g, " \xB7 ").trim(),
          invitedAt: (cells[4] || "").split(/\r?\n/)[0].trim()
        });
      }
    } catch {
    }
    const failHint = failedUsernames.length > 0 ? ` | Chi ti\u1EBFt b\u1ECF qua (${failedUsernames.length}): ${failedUsernames.slice(0, 3).map((f) => `@${f.username} (${f.reason})`).join("; ")}` : "";
    const summaryText = dryRun ? `Ch\u1EA1y th\u1EED th\xE0nh c\xF4ng: qu\xE9t ${allLeads.length} h\u1ED3 s\u01A1 (${toInviteStage2.length} \u0110\xE3 \u0111\u0103ng k\xFD, ${toOutreachStage1.length} Kh\xE1m ph\xE1 \u0111\u1EA1t chu\u1EA9n) \u2192 s\u1EB5n s\xE0ng m\u1EDDi ch\xEDnh th\u1EE9c ${invitedUsernames.length} b\u1EA1n & g\u1EEDi th\u1EBB IM ${outreachedUsernames.length} b\u1EA1n (ch\u01B0a g\u1EEDi th\u1EADt).${failHint}${zeroScanDiag}` : `Ho\xE0n t\u1EA5t \u0111\u1EE3t tuy\u1EC3n d\u1EE5ng: \u0111\xE3 g\u1EEDi ${invitedUsernames.length} L\u1EDDi m\u1EDDi H\u0110 ${recruiterConfig.contractYears} n\u0103m & ${outreachedUsernames.length} th\u1EBB \u0110\u0103ng k\xFD qua IM (qu\xE9t ${allLeads.length} h\u1ED3 s\u01A1, gi\u1EEF l\u1EA1i ${skippedPremium.length} \u1EE9ng vi\xEAn Cao c\u1EA5p).${failHint}${zeroScanDiag}`;
    return {
      status: "ok",
      message: summaryText,
      scannedCount: allLeads.length,
      eligibleCount: toInviteStage2.length + toOutreachStage1.length,
      invitedUsernames,
      outreachedUsernames,
      skippedPremium,
      skippedRisk,
      failedUsernames,
      previewCandidates: [...toInviteStage2.slice(0, 10), ...toOutreachStage1.slice(0, 15)],
      relationEntries,
      premiumRemainingCount
    };
  } catch (err) {
    return emptyOutcome(
      "error",
      `L\u1ED7i ti\u1EBFn tr\xECnh T\u1EF1 \u0111\u1ED9ng m\u1EDDi nh\xE0 s\xE1ng t\u1EA1o: ${err instanceof Error ? err.message : String(err)}`
    );
  } finally {
    if (context) {
      await context.close().catch(() => {
      });
    }
  }
}
async function scanBackstageImUnreadReplies(rootDir, backstageConfig) {
  const profileDir = resolveProfilePath(rootDir, backstageConfig);
  if (!hasSavedChromeProfile(rootDir, backstageConfig)) {
    return {
      status: "auth_required",
      message: "Ch\u01B0a c\xF3 h\u1ED3 s\u01A1 Chrome \u0111\xE3 \u0111\u0103ng nh\u1EADp Backstage tr\xEAn VPS.",
      unreadItems: []
    };
  }
  let context = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(backstageConfig.headless));
    const page = context.pages()[0] ?? await context.newPage();
    const imUrl = "https://live-backstage.tiktok.com/portal/instant-messages";
    await page.goto(imUrl, { waitUntil: "domcontentloaded", timeout: 4e4 });
    await politePause(page, 3500, 4800);
    const auth = await verifySessionWithSoftReload(page, imUrl);
    if (auth) {
      return { status: "auth_required", message: auth, unreadItems: [] };
    }
    await page.locator('.im-layout-left [role="grid"], .im-layout-left').first().waitFor({ state: "visible", timeout: 14e3 }).catch(() => {
    });
    await politePause(page, 2200, 3200);
    const authAfter = await detectAuthOrCaptcha(page);
    if (authAfter) {
      return { status: "auth_required", message: authAfter, unreadItems: [] };
    }
    const unreadItems = await page.evaluate(() => {
      const leftPane = document.querySelector(".im-layout-left");
      if (!leftPane) return [];
      const candidates = Array.from(
        leftPane.querySelectorAll('[role="grid"] > div > div, [role="listitem"], li, [class*="conversation-item" i]')
      );
      const seen = /* @__PURE__ */ new Set();
      const out = [];
      for (const el of candidates) {
        const htmlEl = el;
        const rect = htmlEl.getBoundingClientRect();
        if (rect.height < 32 || rect.height > 140) continue;
        const badgeEl = htmlEl.querySelector(
          '.semi-badge-count, .semi-badge-dot, [class*="unread" i], [class*="badge-count" i], [class*="badge-dot" i]'
        );
        if (!badgeEl) continue;
        const badgeStyle = window.getComputedStyle(badgeEl);
        if (badgeStyle.display === "none" || badgeStyle.visibility === "hidden") continue;
        const badgeRect = badgeEl.getBoundingClientRect();
        if (badgeRect.width <= 0 && badgeRect.height <= 0) continue;
        const badgeTxt = (badgeEl.textContent || "").trim();
        if (badgeTxt && /^\d+$/.test(badgeTxt) && parseInt(badgeTxt, 10) <= 0) continue;
        const rawLines = (htmlEl.innerText || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean).filter((s) => s !== badgeTxt);
        if (rawLines.length === 0) continue;
        const sender = rawLines[0];
        let timeText = "";
        let snippet = "";
        for (let i = 1; i < rawLines.length; i++) {
          const ln = rawLines[i];
          if (!timeText && /^(\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}|hôm qua|yesterday|\d+\s*(phút|giờ|ngày|m|h|d))/i.test(ln)) {
            timeText = ln;
          } else if (!snippet) {
            snippet = ln;
          }
        }
        const key = `${sender.toLowerCase()}|${snippet.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ sender, snippet, timeText });
      }
      return out;
    });
    return {
      status: "ok",
      message: unreadItems.length > 0 ? `Qu\xE9t IM Backstage th\xE0nh c\xF4ng: ph\xE1t hi\u1EC7n ${unreadItems.length} cu\u1ED9c tr\xF2 chuy\u1EC7n ch\u01B0a \u0111\u1ECDc.` : "Qu\xE9t IM Backstage th\xE0nh c\xF4ng: ch\u01B0a c\xF3 tin nh\u1EAFn ph\u1EA3n h\u1ED3i ch\u01B0a \u0111\u1ECDc m\u1EDBi.",
      unreadItems
    };
  } catch (err) {
    return {
      status: "error",
      message: `L\u1ED7i qu\xE9t h\u1ED9p th\u01B0 IM Backstage: ${err instanceof Error ? err.message : String(err)}`,
      unreadItems: []
    };
  } finally {
    if (context) {
      await context.close().catch(() => {
      });
    }
  }
}

// server/index.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var ROOT_DIR = path2.resolve(__dirname, "..");
var DATA_DIR = path2.resolve(process.env.KPI_DATA_DIR || path2.join(ROOT_DIR, "data"));
var DIST_DIR = path2.resolve(ROOT_DIR, "dist");
var PORT = Number(process.env.PORT || 5178);
var HOST = process.env.HOST || "0.0.0.0";
var DEFAULT_ZALO_GW = process.env.ZALO_GATEWAY_URL || "http://127.0.0.1:5055";
var DEFAULT_ZALO_GW_TOKEN = (process.env.ZALO_GATEWAY_TOKEN || process.env.INTERNAL_API_TOKEN || "").trim();
var DEFAULT_ZALO_GW_AUTH_HEADER = (process.env.ZALO_GATEWAY_AUTH_HEADER || "X-Internal-Token").trim();
var DATASETS_FILE = path2.join(DATA_DIR, "datasets.json");
var ZALO_CONFIG_FILE = path2.join(DATA_DIR, "zalo_report_config.json");
var ZALO_STATE_FILE = path2.join(DATA_DIR, "zalo_report_state.json");
var BS_CONFIG_FILE = path2.join(DATA_DIR, "backstage_sync_config.json");
var BS_STATE_FILE = path2.join(DATA_DIR, "backstage_sync_state.json");
var WD_CONFIG_FILE = path2.join(DATA_DIR, "watchdog_config.json");
var WD_STATE_FILE = path2.join(DATA_DIR, "watchdog_state.json");
var REC_CONFIG_FILE = path2.join(DATA_DIR, "recruiter_config.json");
var REC_STATE_FILE = path2.join(DATA_DIR, "recruiter_state.json");
var RT_CONFIG_FILE = path2.join(DATA_DIR, "idol_web_realtime_config.json");
var RT_STATE_FILE = path2.join(DATA_DIR, "idol_web_realtime_state.json");
var COACH_CONFIG_FILE = path2.join(DATA_DIR, "management_coach_config.json");
var COACH_STATE_FILE = path2.join(DATA_DIR, "management_coach_state.json");
fs2.mkdirSync(DATA_DIR, { recursive: true });
function atomicWriteJson(filePath, data) {
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs2.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs2.renameSync(tmpPath, filePath);
}
function loadDatasets() {
  try {
    if (fs2.existsSync(DATASETS_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(DATASETS_FILE, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].month) {
        const migrated = parsed.map((ds) => ({
          ...ds,
          dailyLogs: Array.isArray(ds.dailyLogs) ? ds.dailyLogs.map(
            (l) => l.isEstimated === void 0 && !l.notes && l.date <= "2026-11-28" ? { ...l, isEstimated: true } : l
          ) : []
        }));
        const ensured = ensureCurrentMonthDataset(migrated);
        if (ensured.changed) {
          atomicWriteJson(DATASETS_FILE, ensured.datasets);
          if (ensured.createdMonth) {
            console.log(
              `[KPI STUDIO] \u{1F5D3}\uFE0F \u0110\xE3 t\u1EF1 \u0111\u1ED9ng t\u1EA1o th\xE1ng m\u1EDBi ${ensured.createdMonth} t\u1EEB k\u1EBFt qu\u1EA3 ch\u1ED1t th\xE1ng tr\u01B0\u1EDBc!`
            );
          }
        }
        return ensured.datasets;
      }
    }
  } catch (err) {
    console.warn("[KPI STUDIO] Failed reading datasets.json, falling back to seed:", err);
  }
  const seed = ensureCurrentMonthDataset(getInitialDatasets()).datasets;
  atomicWriteJson(DATASETS_FILE, seed);
  return seed;
}
function saveDatasets(datasets) {
  atomicWriteJson(DATASETS_FILE, datasets);
}
function loadZaloConfig() {
  const defaults = {
    ...getDefaultZaloConfig(),
    zaloGatewayUrl: DEFAULT_ZALO_GW
  };
  try {
    if (fs2.existsSync(ZALO_CONFIG_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(ZALO_CONFIG_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const merged = { ...defaults, ...parsed };
        if (!merged.enabled && parsed.explicitlyDisabled !== true) {
          merged.enabled = true;
          atomicWriteJson(ZALO_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch (err) {
    console.warn("[KPI STUDIO] Failed reading zalo_report_config.json:", err);
  }
  atomicWriteJson(ZALO_CONFIG_FILE, defaults);
  return defaults;
}
function saveZaloConfig(cfg) {
  atomicWriteJson(ZALO_CONFIG_FILE, cfg);
}
function loadZaloState() {
  const empty = {
    lastAutoSentDate: null,
    lastEveningReminderDate: null,
    lastAttemptDate: null,
    failedAttemptsToday: 0,
    history: []
  };
  try {
    if (fs2.existsSync(ZALO_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(ZALO_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        return {
          ...empty,
          ...parsed,
          lastEveningReminderDate: parsed.lastEveningReminderDate ?? null,
          history: Array.isArray(parsed.history) ? parsed.history : []
        };
      }
    }
  } catch {
  }
  return empty;
}
function saveZaloState(state) {
  state.history = state.history.slice(0, 50);
  atomicWriteJson(ZALO_STATE_FILE, state);
}
function loadBackstageConfig() {
  const defaults = getDefaultBackstageConfig();
  try {
    if (fs2.existsSync(BS_CONFIG_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(BS_CONFIG_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const merged = { ...defaults, ...parsed };
        if (!merged.autoSyncEnabled && parsed.explicitlyDisabled !== true) {
          merged.autoSyncEnabled = true;
          atomicWriteJson(BS_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch {
  }
  atomicWriteJson(BS_CONFIG_FILE, defaults);
  return defaults;
}
function saveBackstageConfig(cfg) {
  atomicWriteJson(BS_CONFIG_FILE, cfg);
}
var backstageSyncInProgress = false;
function loadBackstageState() {
  const cfg = loadBackstageConfig();
  const empty = {
    lastAutoSyncDate: null,
    lastSuccessAtVn: null,
    lastStatus: "never",
    lastMessage: "Ch\u01B0a \u0111\u1ED3ng b\u1ED9 t\u1EF1 \u0111\u1ED9ng l\u1EA7n n\xE0o.",
    profileExists: hasSavedChromeProfile(ROOT_DIR, cfg),
    isRunning: backstageSyncInProgress,
    history: []
  };
  try {
    if (fs2.existsSync(BS_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(BS_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        return {
          ...empty,
          ...parsed,
          profileExists: hasSavedChromeProfile(ROOT_DIR, cfg),
          isRunning: backstageSyncInProgress,
          history: Array.isArray(parsed.history) ? parsed.history : []
        };
      }
    }
  } catch {
  }
  return empty;
}
function saveBackstageState(state) {
  state.history = state.history.slice(0, 30);
  atomicWriteJson(BS_STATE_FILE, state);
}
function loadWatchdogConfig() {
  const defaults = getDefaultWatchdogConfig();
  try {
    if (fs2.existsSync(WD_CONFIG_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(WD_CONFIG_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const merged = { ...defaults, ...parsed };
        if (!merged.enabled && parsed.explicitlyDisabled !== true) {
          merged.enabled = true;
          atomicWriteJson(WD_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch {
  }
  atomicWriteJson(WD_CONFIG_FILE, defaults);
  return defaults;
}
function saveWatchdogConfig(cfg) {
  atomicWriteJson(WD_CONFIG_FILE, cfg);
}
function loadWatchdogState() {
  const empty = getInitialWatchdogState();
  try {
    if (fs2.existsSync(WD_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(WD_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        return {
          ...empty,
          ...parsed,
          unreadByCategory: { ...empty.unreadByCategory, ...parsed.unreadByCategory || {} },
          seenNoticeIds: Array.isArray(parsed.seenNoticeIds) ? parsed.seenNoticeIds : [],
          seenViolationStates: parsed.seenViolationStates && typeof parsed.seenViolationStates === "object" ? parsed.seenViolationStates : {},
          deadlineWarnedIds: Array.isArray(parsed.deadlineWarnedIds) ? parsed.deadlineWarnedIds : [],
          latestNotices: Array.isArray(parsed.latestNotices) ? parsed.latestNotices : [],
          latestViolations: Array.isArray(parsed.latestViolations) ? parsed.latestViolations : [],
          alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : []
        };
      }
    }
  } catch {
  }
  return empty;
}
function saveWatchdogState(state) {
  state.alertHistory = state.alertHistory.slice(0, 40);
  atomicWriteJson(WD_STATE_FILE, state);
}
function loadRecruiterConfig() {
  const defaults = getDefaultRecruiterConfig();
  try {
    if (fs2.existsSync(REC_CONFIG_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(REC_CONFIG_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const merged = {
          ...defaults,
          ...parsed,
          scheduleTimes: Array.isArray(parsed.scheduleTimes) && parsed.scheduleTimes.length > 0 ? parsed.scheduleTimes : defaults.scheduleTimes
        };
        if (!parsed.throughputUpgradedV2) {
          merged.maxInvitesPerDay = Math.max(30, merged.maxInvitesPerDay || 30);
          merged.maxOutreachPerDay = Math.max(30, merged.maxOutreachPerDay || 30);
          merged.maxInvitesPerRun = Math.max(5, Math.min(10, merged.maxInvitesPerRun || 5));
          merged.maxOutreachPerRun = Math.max(5, Math.min(10, merged.maxOutreachPerRun || 5));
          if (merged.scheduleTimes.length <= 3) {
            merged.scheduleTimes = defaults.scheduleTimes;
          }
          merged.throughputUpgradedV2 = true;
          atomicWriteJson(REC_CONFIG_FILE, merged);
        }
        if (!parsed.recruiterV3Upgraded) {
          merged.requireLiveActivity = true;
          merged.minFollowers = Math.max(500, Number(merged.minFollowers || 0));
          merged.contactZaloPhone = merged.contactZaloPhone || DEFAULT_CONTACT_ZALO_PHONE;
          merged.includeZaloInIm = true;
          merged.imReplyWatchdogEnabled = true;
          merged.imReplyScanIntervalMinutes = 60;
          merged.newIdolOnboardingAlertEnabled = true;
          merged.scheduleTimes = ["10:00", "14:30", "19:30"];
          if (!merged.outreachMessageTemplate || merged.outreachMessageTemplate.startsWith("Ch\xE0o b\u1EA1n! M\xECnh l\xE0 \u0111\u1EA1i di\u1EC7n C\xF4ng ty SA MEDIA ENTERTAINMENT")) {
            merged.outreachMessageTemplate = DEFAULT_OUTREACH_MESSAGE;
          }
          merged.recruiterV3Upgraded = true;
          atomicWriteJson(REC_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch {
  }
  const initCfg = { ...defaults, throughputUpgradedV2: true, recruiterV3Upgraded: true };
  atomicWriteJson(REC_CONFIG_FILE, initCfg);
  return initCfg;
}
function saveRecruiterConfig(cfg) {
  atomicWriteJson(REC_CONFIG_FILE, cfg);
}
function loadRecruiterState() {
  const empty = getInitialRecruiterState();
  try {
    if (fs2.existsSync(REC_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(REC_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const vnToday = getVnTimeParts().dateStr;
        const isNewDay = parsed.lastRunDate && parsed.lastRunDate !== vnToday;
        return {
          ...empty,
          ...parsed,
          sentTodayCount: isNewDay ? 0 : Number(parsed.sentTodayCount || 0),
          outreachedTodayCount: isNewDay ? 0 : Number(parsed.outreachedTodayCount || 0),
          todayInvitedUsernames: isNewDay ? [] : Array.isArray(parsed.todayInvitedUsernames) ? parsed.todayInvitedUsernames : [],
          todayOutreachedUsernames: isNewDay ? [] : Array.isArray(parsed.todayOutreachedUsernames) ? parsed.todayOutreachedUsernames : [],
          todayAcceptedUsernames: isNewDay ? [] : Array.isArray(parsed.todayAcceptedUsernames) ? parsed.todayAcceptedUsernames : [],
          todayTrialStuckUsernames: isNewDay ? [] : Array.isArray(parsed.todayTrialStuckUsernames) ? parsed.todayTrialStuckUsernames : [],
          lastDailyWrapDate: parsed.lastDailyWrapDate ?? null,
          completedSlotsToday: isNewDay ? [] : Array.isArray(parsed.completedSlotsToday) ? parsed.completedSlotsToday : [],
          processedUsernames: parsed.processedUsernames && typeof parsed.processedUsernames === "object" ? parsed.processedUsernames : {},
          premiumCandidates: Array.isArray(parsed.premiumCandidates) ? parsed.premiumCandidates : [],
          seenAcceptedUsernames: Array.isArray(parsed.seenAcceptedUsernames) ? parsed.seenAcceptedUsernames : [],
          seenTrialStuckUsernames: Array.isArray(parsed.seenTrialStuckUsernames) ? parsed.seenTrialStuckUsernames : [],
          latestPreviewCandidates: Array.isArray(parsed.latestPreviewCandidates) ? parsed.latestPreviewCandidates : [],
          lastImReplyScanAtVn: parsed.lastImReplyScanAtVn ?? null,
          lastImReplyScanTs: Number(parsed.lastImReplyScanTs || 0),
          seenImReplyKeys: Array.isArray(parsed.seenImReplyKeys) ? parsed.seenImReplyKeys.slice(-400) : [],
          recentImReplies: Array.isArray(parsed.recentImReplies) ? parsed.recentImReplies.slice(0, 25) : [],
          onboardingAlertedIds: Array.isArray(parsed.onboardingAlertedIds) ? parsed.onboardingAlertedIds.slice(-200) : [],
          history: Array.isArray(parsed.history) ? parsed.history : []
        };
      }
    }
  } catch {
  }
  return empty;
}
function saveRecruiterState(state) {
  state.history = state.history.slice(0, 30);
  state.premiumCandidates = state.premiumCandidates.slice(0, 50);
  atomicWriteJson(REC_STATE_FILE, state);
}
function loadRealtimeConfig() {
  const defaults = getDefaultIdolWebRealtimeConfig();
  try {
    if (fs2.existsSync(RT_CONFIG_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(RT_CONFIG_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        return { ...defaults, ...parsed };
      }
    }
  } catch {
  }
  return defaults;
}
function saveRealtimeConfig(cfg) {
  atomicWriteJson(RT_CONFIG_FILE, cfg);
}
function loadRealtimeState() {
  const empty = getInitialIdolWebRealtimeState();
  try {
    if (fs2.existsSync(RT_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(RT_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const vnToday = getVnTimeParts().dateStr;
        const isNewDay = parsed.alertDate && parsed.alertDate !== vnToday;
        return {
          ...empty,
          ...parsed,
          alertDate: isNewDay ? vnToday : parsed.alertDate ?? vnToday,
          alertedShortLiveIds: isNewDay ? [] : Array.isArray(parsed.alertedShortLiveIds) ? parsed.alertedShortLiveIds : [],
          // Production Bug Fix #2: Retain month-scoped near-tier keys across midnight VN!
          alertedNearTierKeys: Array.isArray(parsed.alertedNearTierKeys) ? parsed.alertedNearTierKeys.slice(-200) : [],
          dailyLedger: parsed.dailyLedger && typeof parsed.dailyLedger === "object" ? parsed.dailyLedger : {},
          alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : []
        };
      }
    }
  } catch {
  }
  return empty;
}
function saveRealtimeState(state) {
  state.alertHistory = state.alertHistory.slice(0, 50);
  atomicWriteJson(RT_STATE_FILE, state);
}
function loadCoachConfig() {
  const defaults = getDefaultManagementCoachConfig();
  try {
    if (fs2.existsSync(COACH_CONFIG_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(COACH_CONFIG_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        return {
          ...defaults,
          ...parsed,
          sprintCountdownTimes: Array.isArray(parsed.sprintCountdownTimes) && parsed.sprintCountdownTimes.length > 0 ? parsed.sprintCountdownTimes : defaults.sprintCountdownTimes,
          primeStageTimes: Array.isArray(parsed.primeStageTimes) && parsed.primeStageTimes.length > 0 ? parsed.primeStageTimes : defaults.primeStageTimes,
          enabledIdolIds: Array.isArray(parsed.enabledIdolIds) ? parsed.enabledIdolIds : [],
          idolGroupOverrides: parsed.idolGroupOverrides && typeof parsed.idolGroupOverrides === "object" ? parsed.idolGroupOverrides : {}
        };
      }
    }
  } catch {
  }
  return defaults;
}
function saveCoachConfig(cfg) {
  atomicWriteJson(COACH_CONFIG_FILE, cfg);
}
function loadCoachState() {
  const empty = getInitialManagementCoachState();
  try {
    if (fs2.existsSync(COACH_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(COACH_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const vnToday = getVnTimeParts().dateStr;
        const isNewDay = parsed.lastRunDate && parsed.lastRunDate !== vnToday;
        return {
          ...empty,
          ...parsed,
          lastRunDate: isNewDay ? vnToday : parsed.lastRunDate ?? vnToday,
          lastAbsentAlertDate: parsed.lastAbsentAlertDate && typeof parsed.lastAbsentAlertDate === "object" ? parsed.lastAbsentAlertDate : {},
          completedSprintSlotsToday: isNewDay ? [] : Array.isArray(parsed.completedSprintSlotsToday) ? parsed.completedSprintSlotsToday : [],
          personalShortLiveSentToday: isNewDay ? [] : Array.isArray(parsed.personalShortLiveSentToday) ? parsed.personalShortLiveSentToday : [],
          personalDailyGoalSentToday: isNewDay ? [] : Array.isArray(parsed.personalDailyGoalSentToday) ? parsed.personalDailyGoalSentToday : [],
          personalMilestoneSentKeys: Array.isArray(parsed.personalMilestoneSentKeys) ? parsed.personalMilestoneSentKeys.slice(-300) : [],
          knownCreatorMilestones: parsed.knownCreatorMilestones && typeof parsed.knownCreatorMilestones === "object" ? parsed.knownCreatorMilestones : {},
          liveStruggleSentToday: isNewDay ? [] : Array.isArray(parsed.liveStruggleSentToday) ? parsed.liveStruggleSentToday : [],
          completedPrimeStageSlotsToday: isNewDay ? [] : Array.isArray(parsed.completedPrimeStageSlotsToday) ? parsed.completedPrimeStageSlotsToday : [],
          lastLeaderboardSentDate: typeof parsed.lastLeaderboardSentDate === "string" ? parsed.lastLeaderboardSentDate : null,
          contractAlertedKeys: Array.isArray(parsed.contractAlertedKeys) ? parsed.contractAlertedKeys.slice(-300) : [],
          history: Array.isArray(parsed.history) ? parsed.history : []
        };
      }
    }
  } catch {
  }
  return empty;
}
function saveCoachState(state) {
  state.history = state.history.slice(0, 60);
  atomicWriteJson(COACH_STATE_FILE, state);
}
function sanitizeRealtimeConfigForClient(cfg) {
  const conn = getIdolWebConnectionInfo();
  const hasCreds = Boolean(String(cfg.username || "").trim() && String(cfg.pin || "").trim());
  return {
    config: {
      ...cfg,
      pin: ""
    },
    authMeta: {
      hasCredentials: hasCreds,
      username: String(cfg.username || "").trim(),
      pinHint: maskSecretToken(cfg.pin),
      connected: conn.connected,
      userDisplayName: conn.userDisplayName
    }
  };
}
function selectCurrentDatasetForRealtime(datasets) {
  const vnNow = getVnTimeParts();
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  const exact = sorted.find((d) => d.month === vnNow.monthKey);
  return exact ?? sorted[sorted.length - 1];
}
function buildRealtimeUiSummary(dataset, snapshot, dailyLedger) {
  const indexed = indexRealtimeRecords(snapshot, 60 * 6e4);
  const reconciled = reconcileDatasetWithRealtime(dataset, indexed.byId, {
    dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn
  });
  const ledgerDays = Object.keys(dailyLedger || {}).sort();
  if (!snapshot || snapshot.records.length === 0) {
    return {
      fetchedAtVn: null,
      reconciliation: reconciled.meta,
      ledgerDays,
      liveNow: [],
      shortLiveRisk: [],
      doneToday: []
    };
  }
  const agencySet = new Set(dataset.creators.map((c) => normalizeIdolHandle(c.id)));
  const matched = snapshot.records.filter((r) => agencySet.has(r.creatorId));
  const netMinsOf = (r) => reconciled.netTodayById.get(r.creatorId)?.netMinutes ?? r.todayLiveMinutes;
  return {
    fetchedAtVn: snapshot.fetchedAtVn,
    reconciliation: reconciled.meta,
    ledgerDays,
    liveNow: matched.filter((r) => r.isLive).sort((a, b) => b.diamondsToday - a.diamondsToday).map((r) => ({
      id: r.displayId,
      nickname: r.nickname,
      mins: r.liveDurationMinutes,
      viewers: r.viewers,
      diamondsToday: r.diamondsToday
    })),
    shortLiveRisk: matched.filter((r) => !r.isLive && netMinsOf(r) >= 15 && netMinsOf(r) < 60).sort((a, b) => netMinsOf(b) - netMinsOf(a)).map((r) => ({
      id: r.displayId,
      mins: netMinsOf(r),
      missingMins: 60 - netMinsOf(r)
    })),
    doneToday: matched.filter((r) => netMinsOf(r) >= 60).sort((a, b) => netMinsOf(b) - netMinsOf(a)).map((r) => ({
      id: r.displayId,
      mins: netMinsOf(r),
      diamondsToday: r.diamondsToday
    }))
  };
}
function buildWatchdogDailySummary() {
  const wd = loadWatchdogState();
  if (!wd.initialized && wd.healthScore === null && wd.unreadTotal === 0) return void 0;
  const openAppealsCount = wd.latestViolations.filter((v) => {
    const s = (v.appealStatus || "").toLowerCase();
    return s.includes("\u0111ang m\u1EDF") || s.includes("open") || s.includes("ch\u01B0a khi\u1EBFu n\u1EA1i");
  }).length;
  return {
    healthScore: wd.healthScore,
    unreadTotal: wd.unreadTotal,
    openAppealsCount,
    unreadCreatorCount: wd.unreadByCategory.creator,
    unreadOperationCount: wd.unreadByCategory.operation
  };
}
function cleanGatewayUrl(url) {
  return String(url || DEFAULT_ZALO_GW).trim().replace(/\/+$/, "");
}
function resolveEffectiveZaloAuth(cfg, override) {
  const authHeader = String(
    override?.authHeader?.trim() || cfg.zaloGatewayAuthHeader?.trim() || DEFAULT_ZALO_GW_AUTH_HEADER || "X-Internal-Token"
  ).trim();
  const overrideToken = typeof override?.token === "string" ? override.token.trim() : "";
  if (overrideToken) {
    return { authHeader, token: overrideToken, source: "config" };
  }
  const cfgToken = typeof cfg.zaloGatewayToken === "string" ? cfg.zaloGatewayToken.trim() : "";
  if (cfgToken) {
    return { authHeader, token: cfgToken, source: "config" };
  }
  if (DEFAULT_ZALO_GW_TOKEN) {
    return { authHeader, token: DEFAULT_ZALO_GW_TOKEN, source: "env" };
  }
  return { authHeader, token: "", source: "none" };
}
function sanitizeZaloConfigForClient(cfg) {
  const eff = resolveEffectiveZaloAuth(cfg);
  return {
    config: {
      ...cfg,
      zaloGatewayAuthHeader: eff.authHeader,
      zaloGatewayToken: ""
    },
    authMeta: {
      hasToken: eff.token.length > 0,
      tokenHint: maskSecretToken(eff.token),
      source: eff.source,
      authHeader: eff.authHeader
    }
  };
}
async function checkZaloGatewayHealth(gatewayUrl, authOverride) {
  const base = cleanGatewayUrl(gatewayUrl);
  const cfg = authOverride?.cfg ?? loadZaloConfig();
  const effAuth = resolveEffectiveZaloAuth(cfg, authOverride);
  const headers = buildZaloGatewayAuthHeaders(effAuth.authHeader, effAuth.token);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4e3);
    const resp = await fetch(`${base}/api/zalo/health`, {
      headers,
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!resp.ok) {
      let detail = "";
      try {
        const body = await resp.json();
        detail = body.msg || body.error || "";
      } catch {
      }
      return {
        reachable: true,
        ok: false,
        has_active_bot: false,
        default_bot_name: "",
        error: resp.status === 401 ? `Zalo Gateway HTTP 401 (${detail || "Unauthorized internal request"}) \u2014 h\xE3y ch\u1ECDn \u0111\xFAng ki\u1EC3u Header v\xE0 nh\u1EADp M\xE3 x\xE1c th\u1EF1c n\u1ED9i b\u1ED9 (Internal Token) b\xEAn d\u01B0\u1EDBi.` : `Zalo Gateway HTTP ${resp.status}${detail ? `: ${detail}` : ""}`
      };
    }
    const data = await resp.json();
    return {
      reachable: true,
      ok: Boolean(data.ok),
      has_active_bot: Boolean(data.has_active_bot),
      default_bot_name: String(data.default_bot_name || ""),
      uptime_seconds: typeof data.uptime_seconds === "number" ? data.uptime_seconds : void 0,
      sessions: Array.isArray(data.sessions) ? data.sessions : []
    };
  } catch (err) {
    return {
      reachable: false,
      ok: false,
      has_active_bot: false,
      default_bot_name: "",
      error: `Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c Zalo Gateway (${base}): ${err instanceof Error ? err.message : String(err)}`
    };
  }
}
async function fetchZaloGroups(gatewayUrl, companyId, refresh = false, cfg) {
  const base = cleanGatewayUrl(gatewayUrl);
  const cid = encodeURIComponent(companyId || "comp_default");
  const effAuth = resolveEffectiveZaloAuth(cfg ?? loadZaloConfig());
  const headers = buildZaloGatewayAuthHeaders(effAuth.authHeader, effAuth.token);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8e3);
    const resp = await fetch(
      `${base}/api/zalo/groups/${cid}${refresh ? "?refresh=1" : ""}`,
      { headers, signal: controller.signal }
    );
    clearTimeout(timer);
    let data = {};
    try {
      data = await resp.json();
    } catch {
    }
    if (!resp.ok) {
      return {
        ok: false,
        groups: [],
        msg: resp.status === 401 ? `Zalo Gateway t\u1EEB ch\u1ED1i (HTTP 401: ${data.msg || data.error || "Unauthorized internal request"}). H\xE3y nh\u1EADp \u0111\xFAng Header & Internal Token c\u1EE7a c\u1ED5ng 5055 r\u1ED3i L\u01B0u.` : `Zalo Gateway b\xE1o l\u1ED7i HTTP ${resp.status}: ${data.msg || data.error || "Kh\xF4ng l\u1EA5y \u0111\u01B0\u1EE3c danh s\xE1ch nh\xF3m"}`
      };
    }
    return {
      ok: Boolean(data.ok),
      groups: Array.isArray(data.groups) ? data.groups : [],
      msg: data.msg
    };
  } catch (err) {
    return {
      ok: false,
      groups: [],
      msg: `Kh\xF4ng th\u1EC3 l\u1EA5y danh s\xE1ch nh\xF3m t\u1EEB ${base}: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}
async function sendRawZaloMessage(config, rawText, targetOverride) {
  const chunks = splitMessageForZalo(rawText, 1800);
  const targetGroupId = String(targetOverride?.groupId || config.targetGroupId || "").trim();
  const targetGroupName = String(
    targetOverride?.groupName || (targetOverride ? targetOverride.groupId : config.targetGroupName) || targetGroupId
  ).trim();
  const companyId = String(config.companyId || "comp_default").trim();
  const base = cleanGatewayUrl(config.zaloGatewayUrl);
  const effAuth = resolveEffectiveZaloAuth(config);
  const authHeaders = buildZaloGatewayAuthHeaders(effAuth.authHeader, effAuth.token);
  if (!targetGroupId) {
    return {
      ok: false,
      statusMessage: "Ch\u01B0a c\u1EA5u h\xECnh Nh\xF3m Zalo nh\u1EADn b\xE1o c\xE1o (strict_group=true ch\u1EB7n g\u1EEDi nh\u1EA7m)."
    };
  }
  if (chunks.length === 0) {
    return { ok: false, statusMessage: "N\u1ED9i dung tin nh\u1EAFn tr\u1ED1ng." };
  }
  let lastOkStatus = "\u0110\xE3 g\u1EEDi Zalo th\xE0nh c\xF4ng";
  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12e3);
      const resp = await fetch(`${base}/api/zalo/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          company_id: companyId,
          group_id: targetGroupId,
          group_name: targetGroupName,
          strict_group: true,
          is_user: false,
          message: chunkText
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      let data = {};
      try {
        data = await resp.json();
      } catch {
      }
      if (resp.ok && data.ok) {
        lastOkStatus = `${data.msg || "\u0110\xE3 g\u1EEDi Zalo th\xE0nh c\xF4ng"}${data.resolved_target_id ? ` (Group ID: ${data.resolved_target_id})` : ""}`;
      } else {
        return {
          ok: false,
          statusMessage: `Gateway b\xE1o l\u1ED7i (HTTP ${resp.status}, \u0111o\u1EA1n ${i + 1}/${chunks.length}): ${data.msg || data.error || "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
        };
      }
    } catch (err) {
      return {
        ok: false,
        statusMessage: `Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c Zalo Gateway (${base}): ${err instanceof Error ? err.message : String(err)}`
      };
    }
    if (i < chunks.length - 1) {
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  return {
    ok: true,
    statusMessage: chunks.length > 1 ? `${lastOkStatus} (${chunks.length} \u0111o\u1EA1n an to\xE0n)` : lastOkStatus
  };
}
async function getFreshRealtimeSnapshotIfEnabled() {
  const rtCfg = loadRealtimeConfig();
  if (!rtCfg.enabled || !rtCfg.username.trim() || !String(rtCfg.pin || "").trim()) {
    return null;
  }
  const cached = getCachedIdolWebSnapshot();
  if (cached && Date.now() - cached.fetchedAtTs <= 2 * 6e4) {
    return cached;
  }
  const res = await executeRealtimePoll("auto", { dispatchAlerts: false });
  return res.snapshot;
}
async function dispatchZaloReport(config, trigger, options) {
  const vnNow = getVnTimeParts();
  const datasets = loadDatasets();
  const realtimeSnapshot = options?.forceReportType !== "monthly_wrap" ? await getFreshRealtimeSnapshotIfEnabled() ?? getCachedIdolWebSnapshot() : null;
  const realtimeDailyLedger = realtimeSnapshot ? loadRealtimeState().dailyLedger : void 0;
  const built = buildZaloReportMessage(datasets, config, {
    forceReportType: options?.forceReportType,
    watchdogSummary: buildWatchdogDailySummary(),
    realtimeSnapshot,
    realtimeDailyLedger,
    trialStuckUsernames: loadRecruiterState().seenTrialStuckUsernames
  });
  const messagesToSend = options?.customMessage?.trim() ? [options.customMessage.trim().replace(/^#+/, "\u{1F4CA} ")] : built.messages.map((m) => m.replace(/^#+/, "\u{1F4CA} "));
  let sentCount = 0;
  let lastStatusMsg = "";
  for (let i = 0; i < messagesToSend.length; i++) {
    const res = await sendRawZaloMessage(config, messagesToSend[i]);
    lastStatusMsg = res.statusMessage;
    if (res.ok) {
      sentCount += 1;
      if (i < messagesToSend.length - 1) {
        await new Promise((r) => setTimeout(r, 1200));
      }
    } else {
      break;
    }
  }
  const allOk = sentCount === messagesToSend.length && sentCount > 0;
  const summaryMsg = messagesToSend.length > 1 ? allOk ? `\u0110\xE3 g\u1EEDi th\xE0nh c\xF4ng ${sentCount}/${messagesToSend.length} tin Zalo li\xEAn ti\u1EBFp (1: Ph\xE2n t\xEDch 3 Qu\u1EF9 \xB7 2: L\u1ED9 tr\xECnh $1.1K \xB7 3: Checklist vi\u1EC7c h\xF4m nay)` : `G\u1EEDi \u0111\u01B0\u1EE3c ${sentCount}/${messagesToSend.length} tin \u2014 l\u1ED7i: ${lastStatusMsg}` : lastStatusMsg;
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sentAt: (/* @__PURE__ */ new Date()).toISOString(),
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    trigger,
    reportType: built.reportType,
    targetGroupId: String(config.targetGroupId || "").trim(),
    targetGroupName: String(config.targetGroupName || config.targetGroupId || "").trim(),
    companyId: String(config.companyId || "comp_default").trim(),
    ok: allOk,
    statusMessage: summaryMsg,
    messagePreview: (messagesToSend[0] || "").slice(0, 260)
  };
}
function ingestBackstagePayload(payload) {
  const vnNow = getVnTimeParts();
  const applied = applyBackstageSnapshotToDatasets(loadDatasets(), payload);
  saveDatasets(applied.datasets);
  const log = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    syncedAt: (/* @__PURE__ */ new Date()).toISOString(),
    syncedAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    source: payload.source,
    status: "ok",
    month: applied.targetMonth,
    targetDate: applied.targetDate,
    creatorsSynced: applied.creatorsSynced,
    totalDiamonds: applied.totalDiamonds,
    deltaDiamonds: applied.deltaDiamonds,
    totalBonus: applied.totalBonus,
    message: `\u0110\u1ED3ng b\u1ED9 th\xE0nh c\xF4ng ${applied.creatorsSynced} Idol (${applied.targetMonth}, ng\xE0y ${applied.targetDate}). Bi\u1EBFn \u0111\u1ED9ng: ${applied.deltaDiamonds >= 0 ? "+" : ""}${applied.deltaDiamonds.toLocaleString("vi-VN")} KC | T\u1ED5ng th\u01B0\u1EDFng: $${applied.totalBonus.toFixed(2)}${applied.verificationNote ? ` | ${applied.verificationNote}` : ""}`
  };
  const st = loadBackstageState();
  st.lastStatus = "ok";
  st.lastSuccessAtVn = log.syncedAtVn;
  st.lastMessage = log.message;
  if (payload.source === "chrome_auto_0745") {
    st.lastAutoSyncDate = vnNow.dateStr;
  }
  st.history.unshift(log);
  saveBackstageState(st);
  return { log, datasets: applied.datasets };
}
async function executeChromeBackstageSync(source) {
  if (backstageSyncInProgress) {
    const vnNow2 = getVnTimeParts();
    return {
      id: `${Date.now()}_busy`,
      syncedAt: (/* @__PURE__ */ new Date()).toISOString(),
      syncedAtVn: `${vnNow2.displayDate} ${vnNow2.fullTimeStr}`,
      source,
      status: "error",
      month: vnNow2.monthKey,
      targetDate: vnNow2.dateStr,
      creatorsSynced: 0,
      totalDiamonds: 0,
      deltaDiamonds: 0,
      totalBonus: 0,
      message: "\u0110ang c\xF3 ti\u1EBFn tr\xECnh \u0111\u1ED3ng b\u1ED9 Backstage kh\xE1c ch\u1EA1y, vui l\xF2ng \u0111\u1EE3i v\xE0i gi\xE2y."
    };
  }
  backstageSyncInProgress = true;
  const vnNow = getVnTimeParts();
  const cfg = loadBackstageConfig();
  try {
    const result = await runBackstageAutoSync(ROOT_DIR, cfg, source);
    if (result.status === "ok" && result.payload) {
      const { log: log2 } = ingestBackstagePayload(result.payload);
      return log2;
    }
    const log = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      syncedAt: (/* @__PURE__ */ new Date()).toISOString(),
      syncedAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
      source,
      status: result.status,
      month: vnNow.monthKey,
      targetDate: vnNow.dateStr,
      creatorsSynced: 0,
      totalDiamonds: 0,
      deltaDiamonds: 0,
      totalBonus: 0,
      message: result.message
    };
    const st = loadBackstageState();
    st.lastStatus = result.status;
    st.lastMessage = result.message;
    if (source === "chrome_auto_0745") {
      st.lastAutoSyncDate = vnNow.dateStr;
    }
    st.history.unshift(log);
    saveBackstageState(st);
    if (result.status === "auth_required" && cfg.alertZaloOnAuthRequired) {
      const zCfg = loadZaloConfig();
      if (zCfg.targetGroupId.trim()) {
        const alertMsg = [
          `\u26A0\uFE0F C\u1EA6N \u0110\u0102NG NH\u1EACP L\u1EA0I TIKTOK LIVE BACKSTAGE (${vnNow.displayDate} ${vnNow.timeStr})`,
          `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
          `\u2022 L\xFD do: ${result.message}`,
          `\u2022 C\xE1ch x\u1EED l\xFD (10 gi\xE2y): M\u1EDF VPS Windows \u2192 nh\u1EA5n \u0111\xFAp file DANG_NHAP_BACKSTAGE_1_LAN.bat \u2192 \u0111\u0103ng nh\u1EADp l\u1EA1i t\xE0i kho\u1EA3n Backstage r\u1ED3i \u0111\xF3ng Chrome.`,
          `\u2022 Sau \u0111\xF3 m\u1EDF Web KPI Studio b\u1EA5m "\u0110\u1ED3ng b\u1ED9 Backstage ngay" ho\u1EB7c \u0111\u1EE3i l\u1ECBch 07:45 s\xE1ng h\xF4m sau.`
        ].join("\n");
        await sendRawZaloMessage(zCfg, alertMsg);
      }
    }
    return log;
  } finally {
    backstageSyncInProgress = false;
  }
}
async function executeWatchdogScan(trigger) {
  if (backstageSyncInProgress) {
    return {
      ok: false,
      msg: "\u0110ang c\xF3 ti\u1EBFn tr\xECnh Chrome \u0111\u1ED3ng b\u1ED9 Backstage kh\xE1c ch\u1EA1y, th\u1EED l\u1EA1i sau v\xE0i gi\xE2y.",
      alertsSent: 0,
      state: loadWatchdogState()
    };
  }
  backstageSyncInProgress = true;
  const vnNow = getVnTimeParts();
  const bsCfg = loadBackstageConfig();
  const wdCfg = loadWatchdogConfig();
  const zCfg = loadZaloConfig();
  const prevState = loadWatchdogState();
  try {
    const res = await runBackstageWatchdogScan(ROOT_DIR, bsCfg, vnNow.monthKey);
    if (res.status !== "ok" || !res.snapshot) {
      prevState.lastScanAtVn = `${vnNow.displayDate} ${vnNow.fullTimeStr}`;
      prevState.lastScanTs = Date.now();
      prevState.lastStatus = res.status;
      prevState.lastMessage = res.message;
      saveWatchdogState(prevState);
      if (res.status === "auth_required" && bsCfg.alertZaloOnAuthRequired && zCfg.targetGroupId.trim()) {
        const alertMsg = [
          `\u26A0\uFE0F C\u1EA6N \u0110\u0102NG NH\u1EACP L\u1EA0I TIKTOK LIVE BACKSTAGE (${vnNow.displayDate} ${vnNow.timeStr})`,
          `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
          `\u2022 L\xFD do: ${res.message}`,
          `\u2022 Anh m\u1EDF VPS Windows nh\u1EA5n \u0111\xFAp DANG_NHAP_BACKSTAGE_1_LAN.bat \u0111\u1EC3 \u0111\u0103ng nh\u1EADp l\u1EA1i (10 gi\xE2y) nh\xE9!`
        ].join("\n");
        await sendRawZaloMessage(zCfg, alertMsg);
      }
      return { ok: false, msg: res.message, alertsSent: 0, state: prevState };
    }
    const { nextState, alerts, isBaselineInit } = diffAndBuildWatchdogAlerts(
      prevState,
      res.snapshot,
      wdCfg,
      vnNow,
      Date.now(),
      zCfg.dashboardUrl
    );
    if (isBaselineInit) {
      nextState.alertHistory.unshift({
        id: `${Date.now()}_base`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: "baseline",
        summary: `Kh\u1EDFi t\u1EA1o m\u1ED1c theo d\xF5i (${res.snapshot.notices.length} th\xF4ng b\xE1o c\u0169, ${res.snapshot.violations.length} vi ph\u1EA1m, \u0110i\u1EC3m tu\xE2n th\u1EE7 ${res.snapshot.healthScore ?? "N/A"}/100)`,
        ok: true,
        statusMessage: "Kh\xF4ng x\u1EA3 tin c\u0169 v\xE0o Zalo \u2014 t\u1EEB gi\u1EDD ch\u1EC9 b\xE1o tin m\u1EDBi."
      });
    }
    let alertsSent = 0;
    for (const alert of alerts) {
      const sendRes = await sendRawZaloMessage(zCfg, alert.message);
      if (sendRes.ok) alertsSent += 1;
      nextState.alertHistory.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: alert.kind,
        summary: alert.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
    }
    saveWatchdogState(nextState);
    if (!isBaselineInit && res.snapshot.violations.length > 0) {
      const newlyDetectedViolations = res.snapshot.violations.filter(
        (v) => !(v.id in prevState.seenViolationStates)
      );
      if (newlyDetectedViolations.length > 0) {
        const coachCfg = loadCoachConfig();
        if (coachCfg.directIdolCoachingEnabled && coachCfg.forwardViolationToIdolEnabled !== false) {
          const rtState = loadRealtimeState();
          const snapshot = getCachedIdolWebSnapshot();
          const dataset = selectCurrentDatasetForRealtime(loadDatasets());
          const mapped = resolveMappedIdolPrivateGroups({
            dataset,
            snapshot,
            dailyLedger: rtState.dailyLedger,
            coachConfig: coachCfg,
            managementGroupId: zCfg.targetGroupId
          });
          const forwards = buildPersonalViolationForwardMessages({
            newViolations: newlyDetectedViolations,
            mappedPrivateGroups: mapped,
            coachConfig: coachCfg,
            managementGroupId: zCfg.targetGroupId,
            vnNow
          });
          if (forwards.length > 0) {
            const coachState = loadCoachState();
            const mgmtGid = String(zCfg.targetGroupId || "").trim();
            for (const fw of forwards) {
              if (!fw.targetGroupId || mgmtGid && fw.targetGroupId === mgmtGid || fw.message.includes("$")) {
                continue;
              }
              const sendRes = await sendRawZaloMessage(zCfg, fw.message, {
                groupId: fw.targetGroupId,
                groupName: fw.targetGroupName
              });
              coachState.history.unshift({
                id: `${Date.now()}_viol_${Math.random().toString(36).slice(2, 5)}`,
                sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
                kind: "personal_violation_alert",
                creatorId: fw.creatorId,
                targetGroupId: fw.targetGroupId,
                targetGroupName: fw.targetGroupName,
                summary: fw.summary,
                ok: sendRes.ok,
                statusMessage: sendRes.statusMessage
              });
            }
            saveCoachState(coachState);
          }
        }
      }
    }
    if (trigger === "auto") {
      console.log(
        `[WATCHDOG] \u2705 ${nextState.lastMessage} (\u0111\xE3 g\u1EEDi ${alertsSent} c\u1EA3nh b\xE1o Zalo)`
      );
    }
    return { ok: true, msg: nextState.lastMessage, alertsSent, state: nextState };
  } finally {
    backstageSyncInProgress = false;
  }
}
async function executeAutoRecruiterRun(trigger, options) {
  const vnNow = getVnTimeParts();
  const recCfg = loadRecruiterConfig();
  const bsCfg = loadBackstageConfig();
  const zCfg = loadZaloConfig();
  const state = loadRecruiterState();
  const effectiveDryRun = options?.dryRunOverride !== void 0 ? options.dryRunOverride : recCfg.dryRun;
  if (backstageSyncInProgress) {
    const busyLog = {
      id: `${Date.now()}_busy`,
      ranAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
      trigger,
      dryRun: effectiveDryRun,
      status: "error",
      scannedCount: 0,
      eligibleCount: 0,
      invitedCount: 0,
      invitedUsernames: [],
      outreachedCount: 0,
      outreachedUsernames: [],
      skippedPremiumCount: 0,
      newlyAccepted: [],
      trialStuck: [],
      message: "\u0110ang c\xF3 ti\u1EBFn tr\xECnh Chrome Backstage kh\xE1c ch\u1EA1y (\u0111\u1ED3ng b\u1ED9 ho\u1EB7c Watchdog), th\u1EED l\u1EA1i sau \xEDt ph\xFAt."
    };
    return { ok: false, log: busyLog, state };
  }
  backstageSyncInProgress = true;
  try {
    const res = await runAutoRecruiterWorker({
      rootDir: ROOT_DIR,
      backstageConfig: bsCfg,
      recruiterConfig: recCfg,
      recruiterState: state,
      dryRun: effectiveDryRun
    });
    const nowVnText = `${vnNow.displayDate} ${vnNow.fullTimeStr}`;
    state.lastRunAtVn = nowVnText;
    state.lastRunDate = vnNow.dateStr;
    if (res.premiumRemainingCount !== null) {
      state.premiumRemainingCount = res.premiumRemainingCount;
    }
    if (res.previewCandidates.length > 0) {
      state.latestPreviewCandidates = res.previewCandidates;
    }
    const existingPremSet = new Set(state.premiumCandidates.map((p) => p.username.toLowerCase()));
    const newPremList = [];
    for (const p of res.skippedPremium) {
      const k = p.username.toLowerCase();
      state.processedUsernames[k] = {
        status: "skipped_premium",
        atVn: nowVnText,
        reason: "Y\xEAu c\u1EA7u L\u1EDDi m\u1EDDi cao c\u1EA5p \u2014 gi\u1EEF l\u1EA1i \u0111\u1EC3 anh duy\u1EC7t tay",
        followers: p.followers
      };
      if (!existingPremSet.has(k)) {
        existingPremSet.add(k);
        state.premiumCandidates.unshift({
          username: p.username,
          nickname: p.nickname,
          followers: p.followers,
          diamonds30d: p.diamonds30d,
          discoveredAtVn: nowVnText
        });
        newPremList.push({
          username: p.username,
          followers: p.followers,
          diamonds30d: p.diamonds30d
        });
      }
    }
    for (const r of res.skippedRisk) {
      state.processedUsernames[r.username.toLowerCase()] = {
        status: "skipped_risk",
        atVn: nowVnText,
        reason: r.reason
      };
    }
    if (!effectiveDryRun) {
      for (const u of res.invitedUsernames) {
        state.processedUsernames[u.toLowerCase()] = {
          status: "invited",
          atVn: nowVnText,
          reason: `\u0110\xE3 g\u1EEDi L\u1EDDi m\u1EDDi th\u01B0\u1EDDng (H\u0110 ${recCfg.contractYears} n\u0103m)`
        };
      }
      for (const u of res.outreachedUsernames) {
        const k = u.toLowerCase();
        if (state.processedUsernames[k]?.status !== "invited") {
          state.processedUsernames[k] = {
            status: "outreached",
            atVn: nowVnText,
            reason: "\u0110\xE3 nh\u1EAFn l\u1EDDi ch\xE0o & g\u1EEDi th\u1EBB \u0110\u0103ng k\xFD gia nh\u1EADp \u0110\u1EA1i l\xFD qua IM"
          };
        }
      }
      state.sentTodayCount += res.invitedUsernames.length;
      state.totalSentAllTime += res.invitedUsernames.length;
      state.outreachedTodayCount += res.outreachedUsernames.length;
      state.totalOutreachedAllTime += res.outreachedUsernames.length;
    }
    const slotAttemptCount = options?.slotLabel ? recruiterSlotAttempts.get(options.slotLabel)?.count || 0 : 0;
    if (options?.slotLabel && res.status === "ok" && (res.invitedUsernames.length > 0 || res.outreachedUsernames.length > 0 || res.scannedCount > 0 && res.failedUsernames.length === 0 || slotAttemptCount >= 2)) {
      if (!state.completedSlotsToday.includes(options.slotLabel)) {
        state.completedSlotsToday.push(options.slotLabel);
      }
    }
    const relDiff = diffRelationOutcomes(res.relationEntries, state);
    state.seenAcceptedUsernames = relDiff.nextSeenAccepted;
    state.seenTrialStuckUsernames = relDiff.nextSeenTrialStuck;
    const appendUnique = (arr, items) => Array.from(/* @__PURE__ */ new Set([...arr || [], ...items]));
    if (!effectiveDryRun) {
      state.todayInvitedUsernames = appendUnique(state.todayInvitedUsernames, res.invitedUsernames);
      state.todayOutreachedUsernames = appendUnique(
        state.todayOutreachedUsernames,
        res.outreachedUsernames
      );
      state.todayAcceptedUsernames = appendUnique(
        state.todayAcceptedUsernames,
        relDiff.newlyAccepted.map((x) => x.username)
      );
      state.todayTrialStuckUsernames = appendUnique(
        state.todayTrialStuckUsernames,
        relDiff.newlyTrialStuck.map((x) => x.username)
      );
    }
    state.lastStatus = res.status === "ok" ? effectiveDryRun ? "dry_run" : "ok" : res.status;
    state.lastMessage = res.message;
    const runLog = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ranAtVn: nowVnText,
      trigger,
      dryRun: effectiveDryRun,
      status: res.status,
      scannedCount: res.scannedCount,
      eligibleCount: res.eligibleCount,
      invitedCount: res.invitedUsernames.length,
      invitedUsernames: res.invitedUsernames,
      outreachedCount: res.outreachedUsernames.length,
      outreachedUsernames: res.outreachedUsernames,
      skippedPremiumCount: res.skippedPremium.length,
      newlyAccepted: relDiff.newlyAccepted.map((x) => x.username),
      trialStuck: relDiff.newlyTrialStuck.map((x) => x.username),
      failedDetails: res.failedUsernames.slice(0, 10),
      message: res.message
    };
    state.history.unshift(runLog);
    saveRecruiterState(state);
    if (res.status === "auth_required" && bsCfg.alertZaloOnAuthRequired && zCfg.targetGroupId.trim()) {
      const alertMsg = [
        `\u26A0\uFE0F T\u1EF0 \u0110\u1ED8NG M\u1EDCI IDOL \u0110\xC3 T\u1EA0M D\u1EEANG (${vnNow.displayDate} ${vnNow.timeStr})`,
        `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`,
        `\u2022 L\xFD do: ${res.message}`,
        `\u2022 H\u1EC7 th\u1ED1ng t\u1EF1 d\u1EEBng an to\xE0n (kh\xF4ng v\u01B0\u1EE3t CAPTCHA). Anh m\u1EDF VPS ki\u1EC3m tra Backstage gi\xFAp em nh\xE9!`
      ].join("\n");
      await sendRawZaloMessage(zCfg, alertMsg);
    } else if (res.status === "ok" && recCfg.alertZaloSummary && zCfg.targetGroupId.trim() && !effectiveDryRun) {
      const zaloMsg = buildRecruiterZaloMessage({
        runLog,
        config: recCfg,
        state,
        vnNow,
        newPremiumCandidates: newPremList
      });
      if (zaloMsg) {
        await sendRawZaloMessage(zCfg, zaloMsg);
      }
    }
    return { ok: res.status === "ok", log: runLog, state };
  } finally {
    backstageSyncInProgress = false;
  }
}
var chromeSchedulerBusy = false;
var zaloSchedulerBusy = false;
var autoSyncAttemptDate = "";
var autoSyncFailCountToday = 0;
var lastAutoSyncAttemptTs = 0;
var lastZaloMorningAttemptTs = 0;
var lastAfternoonSyncDate = "";
var afternoonSyncFailCountToday = 0;
var lastAfternoonSyncAttemptTs = 0;
var lastEveningSyncDate = "";
var eveningReminderAttemptDate = "";
var eveningReminderFailCountToday = 0;
var lastEveningReminderAttemptTs = 0;
var recruiterSlotAttemptDate = "";
var recruiterSlotAttempts = /* @__PURE__ */ new Map();
function parseTimeToMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "08:00").trim());
  if (!m) return 8 * 60;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}
function withHardTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} qu\xE1 th\u1EDDi gian ch\u1EDD (${Math.round(ms / 1e3)}s)`)), ms);
    promise.then((val) => {
      clearTimeout(timer);
      resolve(val);
    }).catch((err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}
async function runZaloSchedulerTick() {
  if (zaloSchedulerBusy) return;
  zaloSchedulerBusy = true;
  try {
    const vnNow = getVnTimeParts();
    const zCfg = loadZaloConfig();
    if (!zCfg.targetGroupId.trim()) return;
    const zState = loadZaloState();
    if (zCfg.enabled && zState.lastAutoSentDate !== vnNow.dateStr) {
      if (zState.lastAttemptDate !== vnNow.dateStr) {
        zState.failedAttemptsToday = 0;
      }
      const targetMin = parseTimeToMinutes(zCfg.scheduleTime);
      const inZaloWindow = vnNow.minutesSinceMidnight >= targetMin && vnNow.minutesSinceMidnight < targetMin + 60;
      const waitForSync = backstageSyncInProgress && vnNow.minutesSinceMidnight < targetMin + 2;
      const retryCooldownReady = zState.failedAttemptsToday === 0 || Date.now() - lastZaloMorningAttemptTs >= 3 * 6e4;
      if (inZaloWindow && zState.failedAttemptsToday < 5 && !waitForSync && retryCooldownReady) {
        lastZaloMorningAttemptTs = Date.now();
        console.log(
          `[KPI SCHEDULER] \u23F0 \u0110\xFAng l\u1ECBch ${zCfg.scheduleTime} VN (${vnNow.displayDate} ${vnNow.fullTimeStr}) \u2014 \u0110ang g\u1EEDi b\xE1o c\xE1o KPI v\xE0o nh\xF3m Zalo "${zCfg.targetGroupName || zCfg.targetGroupId}"...`
        );
        const log = await dispatchZaloReport(zCfg, "auto_schedule");
        zState.lastAttemptDate = vnNow.dateStr;
        zState.history.unshift(log);
        if (log.ok) {
          zState.lastAutoSentDate = vnNow.dateStr;
          zState.failedAttemptsToday = 0;
          console.log(`[KPI SCHEDULER] \u2705 ${log.statusMessage}`);
        } else {
          zState.failedAttemptsToday += 1;
          console.warn(
            `[KPI SCHEDULER] \u26A0\uFE0F L\u1EA7n th\u1EED ${zState.failedAttemptsToday}/5 th\u1EA5t b\u1EA1i (s\u1EBD th\u1EED l\u1EA1i sau 3 ph\xFAt): ${log.statusMessage}`
          );
        }
        saveZaloState(zState);
      }
    }
    if (eveningReminderAttemptDate !== vnNow.dateStr) {
      eveningReminderAttemptDate = vnNow.dateStr;
      eveningReminderFailCountToday = 0;
    }
    if (zCfg.enabled && zCfg.eveningLiveReminderEnabled !== false && zState.lastEveningReminderDate !== vnNow.dateStr && eveningReminderFailCountToday < 3) {
      const eveMin = parseTimeToMinutes(zCfg.eveningLiveReminderTime || "19:00");
      const inEveWindow = vnNow.minutesSinceMidnight >= eveMin && vnNow.minutesSinceMidnight < eveMin + 60;
      const waitForSprintSync = backstageSyncInProgress && vnNow.minutesSinceMidnight < eveMin + 2;
      const eveCooldownReady = eveningReminderFailCountToday === 0 || Date.now() - lastEveningReminderAttemptTs >= 3 * 6e4;
      if (inEveWindow && !waitForSprintSync && eveCooldownReady) {
        lastEveningReminderAttemptTs = Date.now();
        console.log(
          `[KPI SCHEDULER] \u{1F4FA} \u0110\xFAng l\u1ECBch ${zCfg.eveningLiveReminderTime || "19:00"} VN (${vnNow.displayDate}) \u2014 \u0110ang g\u1EEDi tin Nh\u1EAFc Idol c\u1EA7n l\xEAn LIVE t\u1ED1i nay...`
        );
        const log = await dispatchZaloReport(zCfg, "auto_schedule", {
          forceReportType: "evening_live"
        });
        zState.history.unshift(log);
        if (log.ok) {
          zState.lastEveningReminderDate = vnNow.dateStr;
          eveningReminderFailCountToday = 0;
          console.log(`[KPI SCHEDULER] \u2705 Nh\u1EAFc LIVE t\u1ED1i: ${log.statusMessage}`);
        } else {
          eveningReminderFailCountToday += 1;
          console.warn(
            `[KPI SCHEDULER] \u26A0\uFE0F Nh\u1EAFc LIVE t\u1ED1i l\u1EA7n ${eveningReminderFailCountToday}/3 th\u1EA5t b\u1EA1i: ${log.statusMessage}`
          );
        }
        saveZaloState(zState);
      }
    }
    const recCfg = loadRecruiterConfig();
    const recState = loadRecruiterState();
    if (recCfg.enabled && !recCfg.dryRun && recCfg.alertZaloSummary && recState.lastDailyWrapDate !== vnNow.dateStr) {
      const wrapMin = 20 * 60;
      const inWrapWindow = vnNow.minutesSinceMidnight >= wrapMin && vnNow.minutesSinceMidnight < wrapMin + 60;
      const waitForBatch = backstageSyncInProgress && vnNow.minutesSinceMidnight < wrapMin + 5;
      if (inWrapWindow && !waitForBatch) {
        const wrapMsg = buildDailyRecruiterWrapMessage(recCfg, recState, vnNow);
        if (wrapMsg) {
          console.log(
            `[RECRUITER SCHEDULER] \u{1F91D} \u0110\xFAng 20:00 VN (${vnNow.displayDate}) \u2014 \u0110ang g\u1EEDi T\u1ED5ng k\u1EBFt tuy\u1EC3n d\u1EE5ng cu\u1ED1i ng\xE0y v\xE0o Zalo...`
          );
          const sendRes = await sendRawZaloMessage(zCfg, wrapMsg);
          if (sendRes.ok) {
            recState.lastDailyWrapDate = vnNow.dateStr;
            saveRecruiterState(recState);
            console.log(`[RECRUITER SCHEDULER] \u2705 T\u1ED5ng k\u1EBFt 20:00: ${sendRes.statusMessage}`);
          } else {
            console.warn(`[RECRUITER SCHEDULER] \u26A0\uFE0F L\u1ED7i g\u1EEDi t\u1ED5ng k\u1EBFt 20:00: ${sendRes.statusMessage}`);
          }
        }
      }
    }
  } catch (err) {
    console.error("[KPI SCHEDULER] Unexpected Zalo error:", err);
  } finally {
    zaloSchedulerBusy = false;
  }
}
async function runChromeSchedulerTick() {
  if (chromeSchedulerBusy) return;
  chromeSchedulerBusy = true;
  try {
    const vnNow = getVnTimeParts();
    const bsCfg = loadBackstageConfig();
    const bsState = loadBackstageState();
    if (autoSyncAttemptDate !== vnNow.dateStr) {
      autoSyncAttemptDate = vnNow.dateStr;
      autoSyncFailCountToday = 0;
    }
    if (bsCfg.autoSyncEnabled && bsState.lastAutoSyncDate !== vnNow.dateStr) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const inSyncWindow = vnNow.minutesSinceMidnight >= syncMin && vnNow.minutesSinceMidnight < syncMin + 30;
      const cooldownReady = Date.now() - lastAutoSyncAttemptTs >= 3 * 6e4;
      if (inSyncWindow && autoSyncFailCountToday < 2 && cooldownReady) {
        lastAutoSyncAttemptTs = Date.now();
        console.log(
          `[BACKSTAGE SCHEDULER] \u{1F504} \u0110\xFAng l\u1ECBch ${bsCfg.syncTime} VN (${vnNow.displayDate}) \u2014 \u0110ang k\xE9o d\u1EEF li\u1EC7u m\u1EDBi t\u1EEB TikTok LIVE Backstage...`
        );
        try {
          const log = await withHardTimeout(
            executeChromeBackstageSync("chrome_auto_0745"),
            18e4,
            "\u0110\u1ED3ng b\u1ED9 Chrome Backstage 07:45"
          );
          if (log.status !== "ok") autoSyncFailCountToday += 1;
          console.log(`[BACKSTAGE SCHEDULER] [${log.status.toUpperCase()}] ${log.message}`);
        } catch (err) {
          autoSyncFailCountToday += 1;
          backstageSyncInProgress = false;
          console.warn(
            `[BACKSTAGE SCHEDULER] \u26A0\uFE0F Timeout/l\u1ED7i: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    }
    if (bsCfg.autoSyncEnabled && lastAfternoonSyncDate !== vnNow.dateStr && vnNow.minutesSinceMidnight >= 15 * 60 + 25 && vnNow.minutesSinceMidnight < 15 * 60 + 55 && !backstageSyncInProgress) {
      if (afternoonSyncFailCountToday > 0 && Date.now() - lastAfternoonSyncAttemptTs < 5 * 6e4) {
      } else if (afternoonSyncFailCountToday < 2) {
        lastAfternoonSyncAttemptTs = Date.now();
        console.log(
          `[BACKSTAGE SCHEDULER] \u{1F552} Sau m\u1ED1c ch\u1ED1t 15:00 VN c\u1EE7a TikTok (${vnNow.displayDate}) \u2014 \u0110\u1ED3ng b\u1ED9 Backstage 15:30 \u0111\u1EC3 chu\u1EA9n h\xF3a s\u1ED1 li\u1EC7u tr\u01B0\u1EDBc bu\u1ED5i t\u1ED1i...`
        );
        try {
          const log = await withHardTimeout(
            executeChromeBackstageSync("chrome_manual"),
            18e4,
            "\u0110\u1ED3ng b\u1ED9 ch\u1ED1t chi\u1EC1u 15:30"
          );
          if (log.status === "ok") {
            lastAfternoonSyncDate = vnNow.dateStr;
            afternoonSyncFailCountToday = 0;
          } else {
            afternoonSyncFailCountToday += 1;
          }
          console.log(`[BACKSTAGE SCHEDULER] [15:30 ${log.status.toUpperCase()}] ${log.message}`);
        } catch (err) {
          afternoonSyncFailCountToday += 1;
          backstageSyncInProgress = false;
          console.warn(
            `[BACKSTAGE SCHEDULER] \u26A0\uFE0F Timeout/l\u1ED7i \u0111\u1ED3ng b\u1ED9 15:30: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    }
    if (lastAfternoonSyncDate && lastAfternoonSyncDate !== vnNow.dateStr && vnNow.minutesSinceMidnight < 15 * 60) {
      afternoonSyncFailCountToday = 0;
    }
    const [vnY, vnM] = vnNow.monthKey.split("-").map(Number);
    const daysInVnMonth = new Date(Date.UTC(vnY || 2026, vnM || 1, 0)).getUTCDate();
    const isLast5SprintDays = daysInVnMonth - vnNow.dayOfMonth <= 4;
    if (bsCfg.autoSyncEnabled && isLast5SprintDays && lastEveningSyncDate !== vnNow.dateStr && vnNow.minutesSinceMidnight >= 18 * 60 + 45 && vnNow.minutesSinceMidnight < 19 * 60 && !backstageSyncInProgress) {
      lastEveningSyncDate = vnNow.dateStr;
      console.log(
        `[BACKSTAGE SCHEDULER] \u{1F680} 5 ng\xE0y cu\u1ED1i th\xE1ng (${vnNow.displayDate}) \u2014 \u0110\u1ED3ng b\u1ED9 Backstage 18:50 tr\u01B0\u1EDBc b\u1EA3n tin Nh\u1EAFc LIVE 19:00...`
      );
      try {
        const log = await withHardTimeout(
          executeChromeBackstageSync("chrome_manual"),
          18e4,
          "\u0110\u1ED3ng b\u1ED9 n\u01B0\u1EDBc r\xFAt 18:50"
        );
        console.log(`[BACKSTAGE SCHEDULER] [18:50 ${log.status.toUpperCase()}] ${log.message}`);
      } catch (err) {
        backstageSyncInProgress = false;
        console.warn(
          `[BACKSTAGE SCHEDULER] \u26A0\uFE0F Timeout/l\u1ED7i \u0111\u1ED3ng b\u1ED9 18:50: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
    const wdCfg = loadWatchdogConfig();
    if (wdCfg.enabled && !isWithinQuietHours(vnNow, wdCfg.quietHoursStart, wdCfg.quietHoursEnd)) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearScheduledJob = bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 10 || bsCfg.autoSyncEnabled && vnNow.minutesSinceMidnight >= 15 * 60 + 20 && vnNow.minutesSinceMidnight <= 15 * 60 + 40 || zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 5 || bsCfg.autoSyncEnabled && isLast5SprintDays && vnNow.minutesSinceMidnight >= 18 * 60 + 45 && vnNow.minutesSinceMidnight <= 19 * 60 + 2;
      if (!nearScheduledJob) {
        const wdState = loadWatchdogState();
        const intervalMs = Math.max(15, wdCfg.intervalMinutes || 60) * 6e4;
        if (Date.now() - (wdState.lastScanTs || 0) >= intervalMs) {
          try {
            await withHardTimeout(executeWatchdogScan("auto"), 12e4, "Qu\xE9t Watchdog Backstage");
          } catch (err) {
            backstageSyncInProgress = false;
            console.warn(
              `[WATCHDOG] \u26A0\uFE0F Timeout/l\u1ED7i: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      }
    }
    const recCfg = loadRecruiterConfig();
    if (recCfg.enabled && !isWithinQuietHours(vnNow, "00:00", "07:00")) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearKpiOrZalo = bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 15 || zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 10;
      if (!nearKpiOrZalo && !backstageSyncInProgress) {
        if (recruiterSlotAttemptDate !== vnNow.dateStr) {
          recruiterSlotAttemptDate = vnNow.dateStr;
          recruiterSlotAttempts.clear();
        }
        const recState = loadRecruiterState();
        const dueSlot = recCfg.scheduleTimes.find((slot) => {
          if (recState.completedSlotsToday.includes(slot)) return false;
          const att = recruiterSlotAttempts.get(slot);
          if (att && (att.count >= 2 || Date.now() - att.lastTs < 5 * 6e4)) return false;
          const slotMin = parseTimeToMinutes(slot);
          return vnNow.minutesSinceMidnight >= slotMin && vnNow.minutesSinceMidnight < slotMin + 45;
        });
        if (dueSlot) {
          const prevAtt = recruiterSlotAttempts.get(dueSlot) || { count: 0, lastTs: 0 };
          recruiterSlotAttempts.set(dueSlot, { count: prevAtt.count + 1, lastTs: Date.now() });
          console.log(
            `[RECRUITER SCHEDULER] \u{1F91D} \u0110\xFAng khung gi\u1EDD r\u1EA3nh ${dueSlot} VN (${vnNow.displayDate}) \u2014 B\u1EAFt \u0111\u1EA7u \u0111\u1EE3t tuy\u1EC3n d\u1EE5ng & ki\u1EC3m tra gia nh\u1EADp (${recCfg.dryRun ? "DRY-RUN" : "LIVE"})...`
          );
          try {
            const out = await withHardTimeout(
              executeAutoRecruiterRun("auto_schedule", { slotLabel: dueSlot }),
              9e5,
              "T\u1EF1 \u0111\u1ED9ng m\u1EDDi nh\xE0 s\xE1ng t\u1EA1o"
            );
            console.log(`[RECRUITER SCHEDULER] [${out.log.status.toUpperCase()}] ${out.log.message}`);
          } catch (err) {
            backstageSyncInProgress = false;
            console.warn(
              `[RECRUITER SCHEDULER] \u26A0\uFE0F Timeout/l\u1ED7i: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      }
    }
    if (recCfg.imReplyWatchdogEnabled !== false && !isWithinQuietHours(vnNow, "23:00", "08:00") && !backstageSyncInProgress) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearBusySlot = bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 15 || bsCfg.autoSyncEnabled && vnNow.minutesSinceMidnight >= 15 * 60 + 20 && vnNow.minutesSinceMidnight <= 15 * 60 + 40 || zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 10;
      if (!nearBusySlot) {
        const recState = loadRecruiterState();
        const imIntervalMs = Math.max(20, recCfg.imReplyScanIntervalMinutes || 60) * 6e4;
        if (Date.now() - (recState.lastImReplyScanTs || 0) >= imIntervalMs) {
          try {
            await withHardTimeout(
              executeImReplyWatchdogScan("auto"),
              12e4,
              "Qu\xE9t h\u1ED9p th\u01B0 IM Backstage"
            );
          } catch (err) {
            backstageSyncInProgress = false;
            console.warn(
              `[IM WATCHDOG] \u26A0\uFE0F Timeout/l\u1ED7i: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      }
    }
  } catch (err) {
    console.error("[CHROME SCHEDULER] Unexpected error:", err);
  } finally {
    chromeSchedulerBusy = false;
  }
}
async function executeImReplyWatchdogScan(trigger) {
  if (backstageSyncInProgress) {
    return {
      ok: false,
      msg: "\u0110ang c\xF3 ti\u1EBFn tr\xECnh Chrome Backstage kh\xE1c ch\u1EA1y, th\u1EED l\u1EA1i sau \xEDt ph\xFAt.",
      newRepliesCount: 0,
      state: loadRecruiterState()
    };
  }
  backstageSyncInProgress = true;
  const vnNow = getVnTimeParts();
  const bsCfg = loadBackstageConfig();
  const zCfg = loadZaloConfig();
  const state = loadRecruiterState();
  try {
    const scanRes = await scanBackstageImUnreadReplies(ROOT_DIR, bsCfg);
    state.lastImReplyScanAtVn = `${vnNow.displayDate} ${vnNow.fullTimeStr}`;
    state.lastImReplyScanTs = Date.now();
    if (scanRes.status !== "ok") {
      saveRecruiterState(state);
      return { ok: false, msg: scanRes.message, newRepliesCount: 0, state };
    }
    const diff = diffUnreadImReplies(scanRes.unreadItems, state, vnNow);
    state.seenImReplyKeys = diff.nextSeenKeys;
    state.recentImReplies = diff.nextRecentReplies;
    if (diff.zaloMessage && zCfg.targetGroupId.trim()) {
      const sendRes = await sendRawZaloMessage(zCfg, diff.zaloMessage);
      console.log(
        `[IM WATCHDOG] \u{1F4AC} ${trigger === "auto" ? "Auto" : "Manual"}: ph\xE1t hi\u1EC7n ${diff.newReplies.length} tin nh\u1EAFn ph\u1EA3n h\u1ED3i m\u1EDBi -> Zalo: ${sendRes.statusMessage}`
      );
    }
    saveRecruiterState(state);
    return {
      ok: true,
      msg: diff.newReplies.length > 0 ? `Ph\xE1t hi\u1EC7n ${diff.newReplies.length} \u1EE9ng vi\xEAn v\u1EEBa nh\u1EAFn tr\u1EA3 l\u1EDDi tr\xEAn Backstage IM (\u0111\xE3 b\xE1o Zalo)!` : scanRes.message,
      newRepliesCount: diff.newReplies.length,
      state
    };
  } finally {
    backstageSyncInProgress = false;
  }
}
var realtimeSchedulerBusy = false;
var lastRealtimeZaloFailTs = 0;
var primeTimeAttemptDate = "";
var primeTimeFailCountToday = 0;
var lastPrimeTimeAttemptTs = 0;
var sprintAttemptDate = "";
var sprintSlotAttempts = /* @__PURE__ */ new Map();
var primeStageAttemptDate = "";
var primeStageSlotAttempts = /* @__PURE__ */ new Map();
var leaderboardAttemptDate = "";
var leaderboardFailCountToday = 0;
var lastLeaderboardAttemptTs = 0;
async function runManagementCoachCycle(snapshot, vnNow) {
  const coachCfg = loadCoachConfig();
  const coachState = loadCoachState();
  const zCfg = loadZaloConfig();
  const rtState = loadRealtimeState();
  const mgmtGid = String(zCfg.targetGroupId || "").trim();
  const mgmtGname = String(zCfg.targetGroupName || mgmtGid).trim();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  let stateDirty = false;
  const inCoachQuietHours = isWithinQuietHours(vnNow, "00:00", "07:30");
  if (!inCoachQuietHours && snapshot && mgmtGid && coachCfg.alertPillarAbsentEnabled && Date.now() - lastRealtimeZaloFailTs >= 5 * 6e4) {
    const absRes = detectPillarAbsentAlerts({
      dataset,
      snapshot,
      config: coachCfg,
      state: coachState,
      vnNow
    });
    for (const al of absRes.alertsToSend.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, al.message);
      if (sendRes.ok) {
        coachState.lastAbsentAlertDate[normalizeIdolHandle(al.creatorId)] = vnNow.dateStr;
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      coachState.history.unshift({
        id: `${Date.now()}_abs_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: "pillar_absent",
        creatorId: al.creatorId,
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: al.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
      stateDirty = true;
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 1e3));
    }
  }
  if (snapshot) {
    const remMin = parseTimeToMinutes(coachCfg.personalReminderTime || "19:30");
    const inPersonalReminderWindow = vnNow.minutesSinceMidnight >= remMin && vnNow.minutesSinceMidnight < remMin + 45;
    const directEval = evaluateDirectIdolCoaching({
      dataset,
      snapshot,
      dailyLedger: rtState.dailyLedger,
      coachConfig: coachCfg,
      coachState,
      managementGroupId: mgmtGid,
      vnNow,
      allowDailyReminderNow: inPersonalReminderWindow
    });
    const prevMilestonesJson = JSON.stringify(coachState.knownCreatorMilestones || {});
    const nextMilestonesJson = JSON.stringify(directEval.nextKnownMilestones || {});
    if (prevMilestonesJson !== nextMilestonesJson) {
      coachState.knownCreatorMilestones = directEval.nextKnownMilestones;
      stateDirty = true;
    }
    if (!coachState.initializedMilestones) {
      coachState.initializedMilestones = true;
      stateDirty = true;
    }
    if (coachCfg.directIdolCoachingEnabled && directEval.messages.length > 0 && Date.now() - lastRealtimeZaloFailTs >= 5 * 6e4) {
      for (const m of directEval.messages.slice(0, 6)) {
        if (!m.targetGroupId || mgmtGid && m.targetGroupId === mgmtGid || m.message.includes("$")) {
          continue;
        }
        const sendRes = await sendRawZaloMessage(zCfg, m.message, {
          groupId: m.targetGroupId,
          groupName: m.targetGroupName
        });
        if (sendRes.ok) {
          if (m.kind === "personal_short_live" && !coachState.personalShortLiveSentToday.includes(m.dedupKey)) {
            coachState.personalShortLiveSentToday.push(m.dedupKey);
          } else if (m.kind === "personal_daily_goal" && !coachState.personalDailyGoalSentToday.includes(m.dedupKey)) {
            coachState.personalDailyGoalSentToday.push(m.dedupKey);
          } else if (m.kind === "personal_milestone_win" && !coachState.personalMilestoneSentKeys.includes(m.dedupKey)) {
            coachState.personalMilestoneSentKeys.push(m.dedupKey);
          }
        } else {
          lastRealtimeZaloFailTs = Date.now();
        }
        coachState.history.unshift({
          id: `${Date.now()}_per_${Math.random().toString(36).slice(2, 5)}`,
          sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
          kind: m.kind,
          creatorId: m.creatorId,
          targetGroupId: m.targetGroupId,
          targetGroupName: m.targetGroupName,
          summary: m.summary,
          ok: sendRes.ok,
          statusMessage: sendRes.statusMessage
        });
        stateDirty = true;
        if (!sendRes.ok) break;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }
  const [vnY, vnM] = vnNow.monthKey.split("-").map(Number);
  const daysInVnMonth = new Date(Date.UTC(vnY || 2026, vnM || 1, 0)).getUTCDate();
  const isFinalSprintDays = daysInVnMonth - vnNow.dayOfMonth < Math.max(1, coachCfg.sprintStartDayFromEnd || 7);
  if (coachCfg.sprintCountdownEnabled && isFinalSprintDays && mgmtGid) {
    if (sprintAttemptDate !== vnNow.dateStr) {
      sprintAttemptDate = vnNow.dateStr;
      sprintSlotAttempts.clear();
    }
    const dueSlot = coachCfg.sprintCountdownTimes.find((slot) => {
      if (coachState.completedSprintSlotsToday.includes(slot)) return false;
      const att = sprintSlotAttempts.get(slot);
      if (att && (att.count >= 2 || Date.now() - att.lastTs < 5 * 6e4)) return false;
      const sMin = parseTimeToMinutes(slot);
      return vnNow.minutesSinceMidnight >= sMin && vnNow.minutesSinceMidnight < sMin + 35;
    });
    if (dueSlot) {
      const prev = sprintSlotAttempts.get(dueSlot) || { count: 0, lastTs: 0 };
      sprintSlotAttempts.set(dueSlot, { count: prev.count + 1, lastTs: Date.now() });
      const msg = buildFinalSprintCountdownMessage({
        dataset,
        snapshot,
        dailyLedger: rtState.dailyLedger,
        vnNow
      });
      const sendRes = await sendRawZaloMessage(zCfg, msg);
      if (sendRes.ok) {
        coachState.completedSprintSlotsToday.push(dueSlot);
        console.log(`[COACH] \u{1F3C1} \u0110\xE3 g\u1EEDi \u0110\u1EBFm ng\u01B0\u1EE3c n\u01B0\u1EDBc r\xFAt Qu\u1EF9 3 (${dueSlot}) v\xE0o nh\xF3m qu\u1EA3n l\xFD!`);
      }
      coachState.history.unshift({
        id: `${Date.now()}_spr_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: "sprint_countdown",
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: `\u0110\u1EBFm ng\u01B0\u1EE3c ch\u1ED1t th\xE1ng & Qu\u1EF9 3 (${dueSlot})`,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
      stateDirty = true;
    }
  }
  if (!inCoachQuietHours && snapshot && mgmtGid && coachCfg.liveStruggleAlertEnabled && Date.now() - lastRealtimeZaloFailTs >= 5 * 6e4) {
    const strRes = detectLiveStruggleAlerts({
      dataset,
      snapshot,
      dailyLedger: rtState.dailyLedger,
      config: coachCfg,
      state: coachState,
      vnNow
    });
    for (const al of strRes.alertsToSend.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, al.message);
      if (sendRes.ok) {
        const cid = normalizeIdolHandle(al.creatorId);
        if (!coachState.liveStruggleSentToday.includes(cid)) {
          coachState.liveStruggleSentToday.push(cid);
        }
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      coachState.history.unshift({
        id: `${Date.now()}_str_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: "live_struggle",
        creatorId: al.creatorId,
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: al.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
      stateDirty = true;
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  if (coachCfg.primeStageAlertEnabled && mgmtGid) {
    if (primeStageAttemptDate !== vnNow.dateStr) {
      primeStageAttemptDate = vnNow.dateStr;
      primeStageSlotAttempts.clear();
    }
    const duePrimeSlot = (coachCfg.primeStageTimes || ["20:30", "21:30"]).find((slot) => {
      if (coachState.completedPrimeStageSlotsToday.includes(slot)) return false;
      const att = primeStageSlotAttempts.get(slot);
      if (att && (att.count >= 2 || Date.now() - att.lastTs < 5 * 6e4)) return false;
      const sMin = parseTimeToMinutes(slot);
      return vnNow.minutesSinceMidnight >= sMin && vnNow.minutesSinceMidnight < sMin + 30;
    });
    if (duePrimeSlot) {
      const prev = primeStageSlotAttempts.get(duePrimeSlot) || { count: 0, lastTs: 0 };
      primeStageSlotAttempts.set(duePrimeSlot, { count: prev.count + 1, lastTs: Date.now() });
      const msg = buildPrimeTimeStageAndPkMessage({
        dataset,
        snapshot,
        dailyLedger: rtState.dailyLedger,
        vnNow
      });
      const sendRes = await sendRawZaloMessage(zCfg, msg);
      if (sendRes.ok) {
        coachState.completedPrimeStageSlotsToday.push(duePrimeSlot);
        console.log(`[COACH] \u{1F94A} \u0110\xE3 g\u1EEDi \u0110i\u1EC3m danh Gi\u1EDD V\xE0ng & G\u1EE3i \xFD gh\xE9p PK (${duePrimeSlot}) v\xE0o nh\xF3m qu\u1EA3n l\xFD!`);
      }
      coachState.history.unshift({
        id: `${Date.now()}_pk_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: "prime_stage_pk",
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: `\u0110i\u1EC3m danh Gi\u1EDD V\xE0ng & G\u1EE3i \xFD gh\xE9p PK (${duePrimeSlot})`,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
      stateDirty = true;
    }
  }
  const lbGroupId = String(coachCfg.leaderboardGroupId || "").trim();
  if (coachCfg.leaderboardEnabled && lbGroupId && coachState.lastLeaderboardSentDate !== vnNow.dateStr) {
    if (leaderboardAttemptDate !== vnNow.dateStr) {
      leaderboardAttemptDate = vnNow.dateStr;
      leaderboardFailCountToday = 0;
    }
    const lbMin = parseTimeToMinutes(coachCfg.leaderboardTime || "23:30");
    const inLbWindow = vnNow.minutesSinceMidnight >= lbMin && vnNow.minutesSinceMidnight < lbMin + 45;
    if (inLbWindow && leaderboardFailCountToday < 2 && Date.now() - lastLeaderboardAttemptTs >= 5 * 6e4) {
      lastLeaderboardAttemptTs = Date.now();
      const lbMsg = buildDailyKcLeaderboardMessage({
        dataset,
        snapshot,
        dailyLedger: rtState.dailyLedger,
        vnNow
      });
      if (!lbMsg.includes("$")) {
        const sendRes = await sendRawZaloMessage(zCfg, lbMsg, {
          groupId: lbGroupId,
          groupName: coachCfg.leaderboardGroupName || lbGroupId
        });
        if (sendRes.ok) {
          coachState.lastLeaderboardSentDate = vnNow.dateStr;
          console.log(`[COACH] \u{1F3C6} \u0110\xE3 g\u1EEDi B\u1EA3ng \u0110ua Top KC h\xE0ng ng\xE0y v\xE0o nh\xF3m ${coachCfg.leaderboardGroupName || lbGroupId}!`);
        } else {
          leaderboardFailCountToday += 1;
        }
        coachState.history.unshift({
          id: `${Date.now()}_lb_${Math.random().toString(36).slice(2, 5)}`,
          sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
          kind: "daily_leaderboard",
          targetGroupId: lbGroupId,
          targetGroupName: coachCfg.leaderboardGroupName || lbGroupId,
          summary: `B\u1EA3ng \u0110ua Top KC Ng\xE0y (${coachCfg.leaderboardTime || "23:30"})`,
          ok: sendRes.ok,
          statusMessage: sendRes.statusMessage
        });
        stateDirty = true;
      }
    }
  }
  const recCfgForBootcamp = loadRecruiterConfig();
  if (recCfgForBootcamp.newIdolOnboardingAlertEnabled !== false && mgmtGid && vnNow.minutesSinceMidnight >= 9 * 60 && vnNow.minutesSinceMidnight < 21 * 60 && Date.now() - lastRealtimeZaloFailTs >= 5 * 6e4) {
    const recStateBoot = loadRecruiterState();
    const allDs = loadDatasets();
    const tracker = buildNewIdolOnboardingTracker(
      allDs,
      dataset.month,
      recStateBoot.onboardingAlertedIds || []
    );
    if (tracker.atRiskUnalerted.length > 0) {
      const bootMsg = buildNewIdolOnboardingAlertMessage(tracker.atRiskUnalerted, vnNow);
      if (bootMsg) {
        const sendRes = await sendRawZaloMessage(zCfg, bootMsg);
        if (sendRes.ok) {
          recStateBoot.onboardingAlertedIds = Array.from(
            /* @__PURE__ */ new Set([
              ...recStateBoot.onboardingAlertedIds || [],
              ...tracker.atRiskUnalerted.map((x) => x.creatorId.toLowerCase())
            ])
          ).slice(-200);
          saveRecruiterState(recStateBoot);
        } else {
          lastRealtimeZaloFailTs = Date.now();
        }
      }
    }
  }
  if (snapshot && mgmtGid && coachCfg.contractRenewalAlertEnabled !== false && vnNow.minutesSinceMidnight >= 9 * 60 && vnNow.minutesSinceMidnight < 21 * 60 && Date.now() - lastRealtimeZaloFailTs >= 5 * 6e4) {
    const ecoAudit = buildEcosystemSyncAudit({ dataset, snapshot });
    const contractRes = detectContractRenewalAlerts({
      audit: ecoAudit,
      config: coachCfg,
      state: coachState,
      vnNow
    });
    for (const al of contractRes.alertsToSend.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, al.message);
      if (sendRes.ok) {
        coachState.contractAlertedKeys = Array.from(
          /* @__PURE__ */ new Set([...coachState.contractAlertedKeys || [], al.dedupKey])
        ).slice(-300);
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      coachState.history.unshift({
        id: `${Date.now()}_ctr_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: "contract_renewal",
        creatorId: al.creatorId,
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: al.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
      stateDirty = true;
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  if (stateDirty) {
    coachState.lastRunDate = vnNow.dateStr;
    saveCoachState(coachState);
  }
}
async function executeRealtimePoll(trigger, options) {
  const rtCfg = loadRealtimeConfig();
  const rtState = loadRealtimeState();
  const zCfg = loadZaloConfig();
  const vnNow = getVnTimeParts();
  if (!rtCfg.username.trim() || !String(rtCfg.pin || "").trim()) {
    return {
      ok: false,
      msg: "Ch\u01B0a c\u1EA5u h\xECnh T\xEAn \u0111\u0103ng nh\u1EADp & M\xE3 PIN cho TikTok Idol Web (Port 8080).",
      alertsSent: 0,
      state: rtState,
      snapshot: null
    };
  }
  const fetched = await fetchIdolWebRealtimeSnapshot(rtCfg, {
    forceFresh: options?.forceFresh,
    bypassLoginCooldown: options?.bypassLoginCooldown
  });
  if (!fetched.ok || !fetched.snapshot) {
    rtState.lastStatus = fetched.authRequired ? "auth_required" : "error";
    rtState.lastMessage = fetched.msg;
    saveRealtimeState(rtState);
    return {
      ok: false,
      msg: fetched.msg,
      alertsSent: 0,
      state: rtState,
      snapshot: fetched.snapshot
    };
  }
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  rtState.dailyLedger = updateDailyRealtimeLedger(rtState.dailyLedger, fetched.snapshot, vnNow);
  const evaluated = evaluateRealtimeEventAlerts({
    dataset,
    snapshot: fetched.snapshot,
    config: rtCfg,
    state: rtState,
    vnNow
  });
  rtState.lastStatus = "ok";
  rtState.lastFetchAtVn = fetched.snapshot.fetchedAtVn;
  rtState.lastFetchTs = fetched.snapshot.fetchedAtTs;
  rtState.matchedCreatorsCount = evaluated.stats.matchedCreatorsCount;
  rtState.liveNowCount = evaluated.stats.liveNowCount;
  rtState.doneTodayCount = evaluated.stats.doneTodayCount;
  rtState.shortLiveRiskCount = evaluated.stats.shortLiveRiskCount;
  rtState.alertDate = vnNow.dateStr;
  rtState.lastMessage = `\u0110\xE3 k\u1EBFt n\u1ED1i Realtime (${fetched.snapshot.fetchedAtVn}): ${evaluated.stats.liveNowCount} \u0111ang LIVE \xB7 ${evaluated.stats.doneTodayCount} \u0111\xE3 xong \u2265 60p \xB7 ${evaluated.stats.matchedCreatorsCount}/${dataset.creators.length} Idol kh\u1EDBp.`;
  let alertsSent = 0;
  const inQuiet = isWithinQuietHours(vnNow, rtCfg.quietHoursStart, rtCfg.quietHoursEnd);
  const zaloBackoffReady = Date.now() - lastRealtimeZaloFailTs >= 5 * 6e4;
  if (options?.dispatchAlerts && !inQuiet && zaloBackoffReady && zCfg.targetGroupId.trim() && evaluated.alerts.length > 0) {
    const shortSet = new Set(rtState.alertedShortLiveIds);
    const nearSet = new Set(rtState.alertedNearTierKeys);
    for (const alert of evaluated.alerts.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, alert.message);
      if (sendRes.ok) {
        alertsSent += 1;
        if (alert.kind === "short_live_drop") shortSet.add(alert.dedupKey);
        if (alert.kind === "near_tier_live") nearSet.add(alert.dedupKey);
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      rtState.alertHistory.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: alert.kind,
        creatorId: alert.creatorId,
        summary: alert.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage
      });
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 1e3));
    }
    rtState.alertedShortLiveIds = Array.from(shortSet);
    rtState.alertedNearTierKeys = Array.from(nearSet);
    if (trigger === "auto" && alertsSent > 0) {
      console.log(`[REALTIME 8080] \u26A1 \u0110\xE3 g\u1EEDi ${alertsSent} c\u1EA3nh b\xE1o n\xF3ng Realtime v\xE0o Zalo!`);
    }
  }
  saveRealtimeState(rtState);
  return {
    ok: true,
    msg: rtState.lastMessage,
    alertsSent,
    state: rtState,
    snapshot: fetched.snapshot
  };
}
async function runRealtimeSchedulerTick() {
  if (realtimeSchedulerBusy) return;
  realtimeSchedulerBusy = true;
  try {
    const rtCfg = loadRealtimeConfig();
    const vnNow = getVnTimeParts();
    if (!rtCfg.enabled || !rtCfg.username.trim() || !String(rtCfg.pin || "").trim()) {
      if (!isWithinQuietHours(vnNow, "00:30", "07:00")) {
        await runManagementCoachCycle(null, vnNow);
      }
      return;
    }
    const rtState = loadRealtimeState();
    const zCfg = loadZaloConfig();
    const inQuiet = isWithinQuietHours(vnNow, rtCfg.quietHoursStart, rtCfg.quietHoursEnd);
    const elapsedMs = Date.now() - (rtState.lastFetchTs || 0);
    if (!inQuiet) {
      const intervalMs = Math.max(60, rtCfg.pollIntervalSeconds || 120) * 1e3;
      if (elapsedMs >= intervalMs) {
        const pollOut = await executeRealtimePoll("auto", { dispatchAlerts: true });
        await runManagementCoachCycle(pollOut.snapshot, vnNow);
      } else {
        await runManagementCoachCycle(getCachedIdolWebSnapshot(), vnNow);
      }
    } else {
      const isPreUtcBoundaryWindow = vnNow.minutesSinceMidnight >= 6 * 60 + 53 && vnNow.minutesSinceMidnight < 7 * 60;
      const silentIntervalMs = isPreUtcBoundaryWindow ? 2 * 6e4 : 10 * 6e4;
      if (elapsedMs >= silentIntervalMs) {
        await executeRealtimePoll("auto", { dispatchAlerts: false });
      }
    }
    if (primeTimeAttemptDate !== vnNow.dateStr) {
      primeTimeAttemptDate = vnNow.dateStr;
      primeTimeFailCountToday = 0;
    }
    const freshState = loadRealtimeState();
    if (rtCfg.primeTimeCheckEnabled && zCfg.targetGroupId.trim() && freshState.lastPrimeTimeCheckDate !== vnNow.dateStr && primeTimeFailCountToday < 3) {
      const targetMin = parseTimeToMinutes(rtCfg.primeTimeCheckTime || "21:30");
      const inPrimeWindow = vnNow.minutesSinceMidnight >= targetMin && vnNow.minutesSinceMidnight < targetMin + 45;
      const primeCooldownReady = primeTimeFailCountToday === 0 || Date.now() - lastPrimeTimeAttemptTs >= 3 * 6e4;
      if (inPrimeWindow && primeCooldownReady) {
        lastPrimeTimeAttemptTs = Date.now();
        const pollRes = await executeRealtimePoll("auto", {
          forceFresh: true,
          dispatchAlerts: false
        });
        if (pollRes.ok && pollRes.snapshot) {
          const dataset = selectCurrentDatasetForRealtime(loadDatasets());
          const latestState = loadRealtimeState();
          const msg = buildPrimeTimeRealtimeCheckMessage({
            dataset,
            snapshot: pollRes.snapshot,
            vnNow,
            dailyLedger: latestState.dailyLedger
          });
          if (msg) {
            const sendRes = await sendRawZaloMessage(zCfg, msg);
            latestState.alertHistory.unshift({
              id: `${Date.now()}_prime`,
              sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
              kind: "prime_time_check",
              summary: `\u0110i\u1EC3m danh gi\u1EDD v\xE0ng ${rtCfg.primeTimeCheckTime || "21:30"} (${pollRes.state.liveNowCount} \u0111ang LIVE \xB7 ${pollRes.state.doneTodayCount} \u0111\u1EE7 60p)`,
              ok: sendRes.ok,
              statusMessage: sendRes.statusMessage
            });
            if (sendRes.ok) {
              latestState.lastPrimeTimeCheckDate = vnNow.dateStr;
              primeTimeFailCountToday = 0;
              console.log(`[REALTIME 8080] \u23F0 \u0110\xE3 g\u1EEDi \u0110i\u1EC3m danh gi\u1EDD v\xE0ng ${rtCfg.primeTimeCheckTime} v\xE0o Zalo!`);
            } else {
              primeTimeFailCountToday += 1;
              console.warn(
                `[REALTIME 8080] \u26A0\uFE0F \u0110i\u1EC3m danh gi\u1EDD v\xE0ng l\u1EA7n ${primeTimeFailCountToday}/3 th\u1EA5t b\u1EA1i: ${sendRes.statusMessage}`
              );
            }
            saveRealtimeState(latestState);
          } else {
            latestState.lastPrimeTimeCheckDate = vnNow.dateStr;
            saveRealtimeState(latestState);
          }
        } else {
          primeTimeFailCountToday += 1;
        }
      }
    }
  } catch (err) {
    console.warn("[REALTIME 8080] Poll error:", err instanceof Error ? err.message : String(err));
  } finally {
    realtimeSchedulerBusy = false;
  }
}
async function runSchedulerTick() {
  try {
    loadDatasets();
  } catch {
  }
  await Promise.allSettled([
    runZaloSchedulerTick(),
    runChromeSchedulerTick(),
    runRealtimeSchedulerTick()
  ]);
}
var app = express();
app.use(express.json({ limit: "15mb" }));
app.use("/api/backstage", (req, res, next) => {
  const origin = req.headers.origin || "";
  if (origin === "https://live-backstage.tiktok.com" || origin.startsWith("http://127.0.0.1") || origin.startsWith("http://localhost")) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  return next();
});
app.get("/api/health", (_req, res) => {
  const vnNow = getVnTimeParts();
  const zCfg = loadZaloConfig();
  const zState = loadZaloState();
  const bsCfg = loadBackstageConfig();
  const bsState = loadBackstageState();
  const wdCfg = loadWatchdogConfig();
  const wdState = loadWatchdogState();
  res.json({
    ok: true,
    service: "tiktok-live-kpi-studio",
    port: PORT,
    vnTime: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    scheduleEnabled: zCfg.enabled,
    scheduleTime: zCfg.scheduleTime,
    eveningLiveReminderEnabled: zCfg.eveningLiveReminderEnabled !== false,
    eveningLiveReminderTime: zCfg.eveningLiveReminderTime || "19:00",
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName,
    lastAutoSentDate: zState.lastAutoSentDate,
    lastEveningReminderDate: zState.lastEveningReminderDate ?? null,
    failedAttemptsToday: zState.failedAttemptsToday,
    backstageAutoSyncEnabled: bsCfg.autoSyncEnabled,
    backstageSyncTime: bsCfg.syncTime,
    lastAutoSyncDate: bsState.lastAutoSyncDate,
    backstageLastStatus: bsState.lastStatus,
    watchdogEnabled: wdCfg.enabled,
    watchdogHealthScore: wdState.healthScore,
    recruiterEnabled: loadRecruiterConfig().enabled,
    recruiterDryRun: loadRecruiterConfig().dryRun,
    realtimeEnabled: loadRealtimeConfig().enabled,
    realtimeLastStatus: loadRealtimeState().lastStatus,
    realtimeLiveNowCount: loadRealtimeState().liveNowCount
  });
});
app.get("/api/datasets", (_req, res) => {
  res.json({ ok: true, datasets: loadDatasets() });
});
app.put("/api/datasets", (req, res) => {
  const datasets = req.body?.datasets;
  if (!Array.isArray(datasets) || datasets.length === 0) {
    return res.status(400).json({ ok: false, msg: "D\u1EEF li\u1EC7u datasets kh\xF4ng h\u1EE3p l\u1EC7" });
  }
  saveDatasets(datasets);
  return res.json({ ok: true, count: datasets.length });
});
app.get("/api/backstage/status", (_req, res) => {
  res.json({
    ok: true,
    config: loadBackstageConfig(),
    state: loadBackstageState(),
    vnTime: getVnTimeParts()
  });
});
app.put("/api/backstage/config", (req, res) => {
  const cur = loadBackstageConfig();
  const p = req.body?.config ?? req.body ?? {};
  const next = {
    ...cur,
    autoSyncEnabled: p.autoSyncEnabled !== void 0 ? Boolean(p.autoSyncEnabled) : cur.autoSyncEnabled,
    explicitlyDisabled: p.autoSyncEnabled !== void 0 ? !Boolean(p.autoSyncEnabled) : cur.explicitlyDisabled,
    syncTime: typeof p.syncTime === "string" && /^\d{2}:\d{2}$/.test(p.syncTime) ? p.syncTime : cur.syncTime,
    backstageUrl: typeof p.backstageUrl === "string" && p.backstageUrl.trim() ? p.backstageUrl.trim() : cur.backstageUrl,
    alertZaloOnAuthRequired: p.alertZaloOnAuthRequired !== void 0 ? Boolean(p.alertZaloOnAuthRequired) : cur.alertZaloOnAuthRequired,
    headless: p.headless !== void 0 ? Boolean(p.headless) : cur.headless,
    chromeProfileDir: typeof p.chromeProfileDir === "string" && p.chromeProfileDir.trim() ? p.chromeProfileDir.trim() : cur.chromeProfileDir
  };
  saveBackstageConfig(next);
  res.json({ ok: true, config: next, state: loadBackstageState() });
});
app.post("/api/backstage/sync", (req, res) => {
  const payload = req.body;
  if (!payload || !Array.isArray(payload.creators) || payload.creators.length === 0) {
    return res.status(400).json({ ok: false, msg: "Payload \u0111\u1ED3ng b\u1ED9 kh\xF4ng c\xF3 danh s\xE1ch Idol." });
  }
  try {
    const { log, datasets } = ingestBackstagePayload({
      ...payload,
      source: payload.source || "bookmarklet",
      capturedAt: payload.capturedAt || (/* @__PURE__ */ new Date()).toISOString()
    });
    return res.json({
      ok: true,
      creatorsSynced: log.creatorsSynced,
      deltaDiamonds: log.deltaDiamonds,
      totalDiamonds: log.totalDiamonds,
      totalBonus: log.totalBonus,
      log,
      datasets,
      state: loadBackstageState()
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      msg: `L\u1ED7i x\u1EED l\xFD d\u1EEF li\u1EC7u \u0111\u1ED3ng b\u1ED9: ${err instanceof Error ? err.message : String(err)}`
    });
  }
});
app.post("/api/backstage/run-chrome-sync", async (_req, res) => {
  const log = await executeChromeBackstageSync("chrome_manual");
  res.status(log.status === "ok" ? 200 : 400).json({
    ok: log.status === "ok",
    log,
    datasets: loadDatasets(),
    state: loadBackstageState()
  });
});
app.post("/api/backstage/open-login", async (_req, res) => {
  const cfg = loadBackstageConfig();
  openBackstageLoginSession(ROOT_DIR, cfg).catch((err) => {
    console.error("[BACKSTAGE LOGIN] Error:", err);
  });
  res.json({
    ok: true,
    msg: "\u0110ang m\u1EDF c\u1EEDa s\u1ED5 Chrome tr\xEAn m\xE0n h\xECnh Desktop c\u1EE7a VPS. Anh h\xE3y \u0111\u0103ng nh\u1EADp Backstage r\u1ED3i \u0111\xF3ng Chrome \u0111\u1EC3 l\u01B0u phi\xEAn!"
  });
});
app.get("/api/watchdog/status", (_req, res) => {
  res.json({
    ok: true,
    config: loadWatchdogConfig(),
    state: loadWatchdogState(),
    vnTime: getVnTimeParts()
  });
});
app.put("/api/watchdog/config", (req, res) => {
  const cur = loadWatchdogConfig();
  const p = req.body?.config ?? req.body ?? {};
  const next = {
    ...cur,
    enabled: p.enabled !== void 0 ? Boolean(p.enabled) : cur.enabled,
    explicitlyDisabled: p.enabled !== void 0 ? !Boolean(p.enabled) : cur.explicitlyDisabled,
    intervalMinutes: typeof p.intervalMinutes === "number" && p.intervalMinutes >= 15 ? Math.min(360, Math.round(p.intervalMinutes)) : cur.intervalMinutes,
    quietHoursStart: typeof p.quietHoursStart === "string" && /^\d{2}:\d{2}$/.test(p.quietHoursStart) ? p.quietHoursStart : cur.quietHoursStart,
    quietHoursEnd: typeof p.quietHoursEnd === "string" && /^\d{2}:\d{2}$/.test(p.quietHoursEnd) ? p.quietHoursEnd : cur.quietHoursEnd,
    alertViolationsImmediate: p.alertViolationsImmediate !== void 0 ? Boolean(p.alertViolationsImmediate) : cur.alertViolationsImmediate,
    alertAppealDeadline24h: p.alertAppealDeadline24h !== void 0 ? Boolean(p.alertAppealDeadline24h) : cur.alertAppealDeadline24h,
    alertScoreDrop: p.alertScoreDrop !== void 0 ? Boolean(p.alertScoreDrop) : cur.alertScoreDrop,
    alertNoticeViolation: p.alertNoticeViolation !== void 0 ? Boolean(p.alertNoticeViolation) : cur.alertNoticeViolation,
    alertNoticeCreator: p.alertNoticeCreator !== void 0 ? Boolean(p.alertNoticeCreator) : cur.alertNoticeCreator,
    alertNoticeOperation: p.alertNoticeOperation !== void 0 ? Boolean(p.alertNoticeOperation) : cur.alertNoticeOperation
  };
  saveWatchdogConfig(next);
  res.json({ ok: true, config: next, state: loadWatchdogState() });
});
app.post("/api/watchdog/scan-now", async (_req, res) => {
  const result = await executeWatchdogScan("manual");
  res.status(result.ok ? 200 : 400).json(result);
});
app.get("/api/recruiter/status", (_req, res) => {
  const cfg = loadRecruiterConfig();
  const state = loadRecruiterState();
  const datasets = loadDatasets();
  const activeDs = selectCurrentDatasetForRealtime(datasets);
  const onboarding = buildNewIdolOnboardingTracker(
    datasets,
    activeDs.month,
    state.onboardingAlertedIds || []
  );
  res.json({
    ok: true,
    config: cfg,
    state,
    onboardingTracker: onboarding.items,
    referralAnnouncementText: buildReferralAnnouncementMessage(cfg.contactZaloPhone),
    vnTime: getVnTimeParts()
  });
});
app.put("/api/recruiter/config", (req, res) => {
  const cur = loadRecruiterConfig();
  const p = req.body?.config ?? req.body ?? {};
  const years = Number(p.contractYears);
  const next = {
    ...cur,
    enabled: p.enabled !== void 0 ? Boolean(p.enabled) : cur.enabled,
    dryRun: p.dryRun !== void 0 ? Boolean(p.dryRun) : cur.dryRun,
    contractYears: years === 1 || years === 2 || years === 3 ? years : cur.contractYears,
    language: typeof p.language === "string" && p.language.trim() ? p.language.trim() : cur.language,
    includeExtraServices: p.includeExtraServices !== void 0 ? Boolean(p.includeExtraServices) : cur.includeExtraServices,
    includeMonthlyPayment: p.includeMonthlyPayment !== void 0 ? Boolean(p.includeMonthlyPayment) : cur.includeMonthlyPayment,
    maxInvitesPerDay: Number.isFinite(Number(p.maxInvitesPerDay)) && Number(p.maxInvitesPerDay) >= 1 ? Math.min(50, Math.round(Number(p.maxInvitesPerDay))) : cur.maxInvitesPerDay,
    maxInvitesPerRun: Number.isFinite(Number(p.maxInvitesPerRun)) && Number(p.maxInvitesPerRun) >= 1 ? Math.min(20, Math.round(Number(p.maxInvitesPerRun))) : cur.maxInvitesPerRun,
    outreachDiscoveryEnabled: p.outreachDiscoveryEnabled !== void 0 ? Boolean(p.outreachDiscoveryEnabled) : cur.outreachDiscoveryEnabled,
    maxOutreachPerDay: Number.isFinite(Number(p.maxOutreachPerDay)) && Number(p.maxOutreachPerDay) >= 1 ? Math.min(50, Math.round(Number(p.maxOutreachPerDay))) : cur.maxOutreachPerDay,
    maxOutreachPerRun: Number.isFinite(Number(p.maxOutreachPerRun)) && Number(p.maxOutreachPerRun) >= 1 ? Math.min(20, Math.round(Number(p.maxOutreachPerRun))) : cur.maxOutreachPerRun,
    outreachMessageTemplate: typeof p.outreachMessageTemplate === "string" && p.outreachMessageTemplate.trim() ? p.outreachMessageTemplate.trim() : cur.outreachMessageTemplate,
    scheduleTimes: Array.isArray(p.scheduleTimes) && p.scheduleTimes.length > 0 ? p.scheduleTimes.filter((s) => typeof s === "string" && /^\d{2}:\d{2}$/.test(s)) : cur.scheduleTimes,
    requireVideos: p.requireVideos !== void 0 ? Boolean(p.requireVideos) : cur.requireVideos,
    minFollowers: Number.isFinite(Number(p.minFollowers)) && Number(p.minFollowers) >= 0 ? Math.round(Number(p.minFollowers)) : cur.minFollowers,
    maxFollowers: Number.isFinite(Number(p.maxFollowers)) && Number(p.maxFollowers) >= 1e3 ? Math.min(2e5, Math.round(Number(p.maxFollowers))) : cur.maxFollowers,
    allowTrialLiveChallenge: p.allowTrialLiveChallenge !== void 0 ? Boolean(p.allowTrialLiveChallenge) : cur.allowTrialLiveChallenge,
    // Always default to true unless explicitly toggled
    onlyStandardInvites: p.onlyStandardInvites !== void 0 ? Boolean(p.onlyStandardInvites) : true,
    prioritizeAppliedLeads: p.prioritizeAppliedLeads !== void 0 ? Boolean(p.prioritizeAppliedLeads) : cur.prioritizeAppliedLeads,
    autoAssignBeforeOutreach: p.autoAssignBeforeOutreach !== void 0 ? Boolean(p.autoAssignBeforeOutreach) : cur.autoAssignBeforeOutreach,
    assignToAgent: typeof p.assignToAgent === "string" && p.assignToAgent.trim() ? p.assignToAgent.trim() : cur.assignToAgent,
    alertZaloSummary: p.alertZaloSummary !== void 0 ? Boolean(p.alertZaloSummary) : cur.alertZaloSummary,
    requireLiveActivity: p.requireLiveActivity !== void 0 ? Boolean(p.requireLiveActivity) : cur.requireLiveActivity,
    contactZaloPhone: typeof p.contactZaloPhone === "string" ? p.contactZaloPhone.trim() : cur.contactZaloPhone,
    includeZaloInIm: p.includeZaloInIm !== void 0 ? Boolean(p.includeZaloInIm) : cur.includeZaloInIm,
    imReplyWatchdogEnabled: p.imReplyWatchdogEnabled !== void 0 ? Boolean(p.imReplyWatchdogEnabled) : cur.imReplyWatchdogEnabled,
    imReplyScanIntervalMinutes: Number.isFinite(Number(p.imReplyScanIntervalMinutes)) && Number(p.imReplyScanIntervalMinutes) >= 20 ? Math.min(240, Math.round(Number(p.imReplyScanIntervalMinutes))) : cur.imReplyScanIntervalMinutes,
    newIdolOnboardingAlertEnabled: p.newIdolOnboardingAlertEnabled !== void 0 ? Boolean(p.newIdolOnboardingAlertEnabled) : cur.newIdolOnboardingAlertEnabled,
    throughputUpgradedV2: true,
    recruiterV3Upgraded: true
  };
  saveRecruiterConfig(next);
  res.json({
    ok: true,
    config: next,
    state: loadRecruiterState(),
    referralAnnouncementText: buildReferralAnnouncementMessage(next.contactZaloPhone)
  });
});
app.post("/api/recruiter/scan-im-replies", async (_req, res) => {
  const result = await executeImReplyWatchdogScan("manual");
  res.status(result.ok ? 200 : 400).json(result);
});
app.post("/api/recruiter/run-now", async (req, res) => {
  const dryRunOverride = req.body?.dryRun !== void 0 ? Boolean(req.body.dryRun) : void 0;
  const result = await executeAutoRecruiterRun("manual", { dryRunOverride });
  res.status(result.ok ? 200 : 400).json(result);
});
app.post("/api/recruiter/clear-processed", (_req, res) => {
  const st = loadRecruiterState();
  st.processedUsernames = {};
  st.completedSlotsToday = [];
  saveRecruiterState(st);
  res.json({ ok: true, state: st });
});
app.get("/api/zalo/config", (_req, res) => {
  const sanitized = sanitizeZaloConfigForClient(loadZaloConfig());
  res.json({
    ok: true,
    config: sanitized.config,
    authMeta: sanitized.authMeta,
    state: loadZaloState(),
    vnTime: getVnTimeParts()
  });
});
app.put("/api/zalo/config", (req, res) => {
  const cur = loadZaloConfig();
  const patch = req.body?.config ?? req.body ?? {};
  const clearToken = Boolean(req.body?.clearGatewayToken || patch.clearGatewayToken);
  const incomingToken = typeof patch.zaloGatewayToken === "string" ? patch.zaloGatewayToken.trim() : "";
  const nextToken = clearToken ? "" : incomingToken || cur.zaloGatewayToken || "";
  const nextAuthHeader = typeof patch.zaloGatewayAuthHeader === "string" && patch.zaloGatewayAuthHeader.trim() ? patch.zaloGatewayAuthHeader.trim() : cur.zaloGatewayAuthHeader || DEFAULT_ZALO_GW_AUTH_HEADER;
  const authChanged = nextToken !== (cur.zaloGatewayToken || "") || nextAuthHeader !== (cur.zaloGatewayAuthHeader || "");
  const next = {
    ...cur,
    enabled: patch.enabled !== void 0 ? Boolean(patch.enabled) : cur.enabled,
    explicitlyDisabled: patch.enabled !== void 0 ? !Boolean(patch.enabled) : cur.explicitlyDisabled,
    scheduleTime: typeof patch.scheduleTime === "string" && /^\d{2}:\d{2}$/.test(patch.scheduleTime) ? patch.scheduleTime : cur.scheduleTime,
    timezone: "Asia/Ho_Chi_Minh",
    zaloGatewayUrl: typeof patch.zaloGatewayUrl === "string" && patch.zaloGatewayUrl.trim() ? cleanGatewayUrl(patch.zaloGatewayUrl) : cur.zaloGatewayUrl,
    zaloGatewayAuthHeader: nextAuthHeader,
    zaloGatewayToken: nextToken,
    companyId: typeof patch.companyId === "string" && patch.companyId.trim() ? patch.companyId.trim() : cur.companyId,
    targetGroupId: typeof patch.targetGroupId === "string" ? patch.targetGroupId.trim() : cur.targetGroupId,
    targetGroupName: typeof patch.targetGroupName === "string" ? patch.targetGroupName.trim() : cur.targetGroupName,
    reportMonth: typeof patch.reportMonth === "string" && patch.reportMonth.trim() ? patch.reportMonth.trim() : cur.reportMonth,
    includeHealth: patch.includeHealth !== void 0 ? Boolean(patch.includeHealth) : cur.includeHealth,
    includeAlerts: patch.includeAlerts !== void 0 ? Boolean(patch.includeAlerts) : cur.includeAlerts,
    includeOpportunities: patch.includeOpportunities !== void 0 ? Boolean(patch.includeOpportunities) : cur.includeOpportunities,
    includeTopYesterday: patch.includeTopYesterday !== void 0 ? Boolean(patch.includeTopYesterday) : cur.includeTopYesterday,
    includeActionChecklist: patch.includeActionChecklist !== void 0 ? Boolean(patch.includeActionChecklist) : cur.includeActionChecklist,
    autoMonthlyWrapOnDay1: patch.autoMonthlyWrapOnDay1 !== void 0 ? Boolean(patch.autoMonthlyWrapOnDay1) : cur.autoMonthlyWrapOnDay1,
    eveningLiveReminderEnabled: patch.eveningLiveReminderEnabled !== void 0 ? Boolean(patch.eveningLiveReminderEnabled) : cur.eveningLiveReminderEnabled !== false,
    eveningLiveReminderTime: typeof patch.eveningLiveReminderTime === "string" && /^\d{2}:\d{2}$/.test(patch.eveningLiveReminderTime) ? patch.eveningLiveReminderTime : cur.eveningLiveReminderTime || "19:00",
    dashboardUrl: typeof patch.dashboardUrl === "string" ? patch.dashboardUrl.trim() : cur.dashboardUrl
  };
  saveZaloConfig(next);
  if (authChanged) {
    const zState = loadZaloState();
    zState.failedAttemptsToday = 0;
    saveZaloState(zState);
    eveningReminderFailCountToday = 0;
  }
  const sanitized = sanitizeZaloConfigForClient(next);
  res.json({ ok: true, config: sanitized.config, authMeta: sanitized.authMeta });
});
app.get("/api/zalo/gateway-health", async (req, res) => {
  const cfg = loadZaloConfig();
  const url = typeof req.query.url === "string" && req.query.url.trim() ? req.query.url.trim() : cfg.zaloGatewayUrl;
  const health = await checkZaloGatewayHealth(url, { cfg });
  res.json(health);
});
app.post("/api/zalo/gateway-health", async (req, res) => {
  const cfg = loadZaloConfig();
  const url = typeof req.body?.url === "string" && req.body.url.trim() ? req.body.url.trim() : cfg.zaloGatewayUrl;
  const authHeader = typeof req.body?.authHeader === "string" && req.body.authHeader.trim() ? req.body.authHeader.trim() : void 0;
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : void 0;
  const health = await checkZaloGatewayHealth(url, { cfg, authHeader, token });
  res.json(health);
});
app.get("/api/zalo/groups", async (req, res) => {
  const cfg = loadZaloConfig();
  const url = typeof req.query.url === "string" && req.query.url.trim() ? req.query.url.trim() : cfg.zaloGatewayUrl;
  const companyId = typeof req.query.companyId === "string" && req.query.companyId.trim() ? req.query.companyId.trim() : cfg.companyId;
  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  const result = await fetchZaloGroups(url, companyId, refresh, cfg);
  res.json(result);
});
app.post("/api/zalo/preview", async (req, res) => {
  const saved = loadZaloConfig();
  const incoming = req.body?.config || {};
  const cfg = {
    ...saved,
    ...incoming,
    zaloGatewayToken: incoming.zaloGatewayToken?.trim() || saved.zaloGatewayToken || ""
  };
  const forceReportType = req.body?.reportType === "monthly_wrap" ? "monthly_wrap" : req.body?.reportType === "evening_live" ? "evening_live" : req.body?.reportType === "daily" ? "daily" : void 0;
  const realtimeSnapshot = forceReportType !== "monthly_wrap" ? await getFreshRealtimeSnapshotIfEnabled() ?? getCachedIdolWebSnapshot() : null;
  const realtimeDailyLedger = realtimeSnapshot ? loadRealtimeState().dailyLedger : void 0;
  const built = buildZaloReportMessage(loadDatasets(), cfg, {
    forceReportType,
    watchdogSummary: buildWatchdogDailySummary(),
    realtimeSnapshot,
    realtimeDailyLedger,
    trialStuckUsernames: loadRecruiterState().seenTrialStuckUsernames
  });
  res.json({ ok: true, ...built });
});
app.get("/api/realtime/status", (_req, res) => {
  const cfg = loadRealtimeConfig();
  const sanitized = sanitizeRealtimeConfigForClient(cfg);
  const state = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const liveSummary = buildRealtimeUiSummary(dataset, getCachedIdolWebSnapshot(), state.dailyLedger);
  res.json({
    ok: true,
    config: sanitized.config,
    authMeta: sanitized.authMeta,
    state: { ...state, dailyLedger: void 0 },
    liveSummary,
    vnTime: getVnTimeParts()
  });
});
app.put("/api/realtime/config", async (req, res) => {
  const cur = loadRealtimeConfig();
  const p = req.body?.config ?? req.body ?? {};
  const clearPin = Boolean(req.body?.clearPin || p.clearPin);
  const incomingPin = typeof p.pin === "string" ? p.pin.trim() : "";
  const nextPin = clearPin ? "" : incomingPin || cur.pin || "";
  const nextUsername = typeof p.username === "string" ? p.username.trim() : cur.username;
  const nextBaseUrl = typeof p.baseUrl === "string" && p.baseUrl.trim() ? p.baseUrl.trim().replace(/\/+$/, "") : cur.baseUrl;
  const credsChanged = nextBaseUrl !== cur.baseUrl || nextUsername !== cur.username || nextPin !== (cur.pin || "");
  const next = {
    ...cur,
    enabled: p.enabled !== void 0 ? Boolean(p.enabled) : cur.enabled,
    baseUrl: nextBaseUrl,
    username: nextUsername,
    pin: nextPin,
    companyId: typeof p.companyId === "string" ? p.companyId.trim() : cur.companyId,
    pollIntervalSeconds: Number.isFinite(Number(p.pollIntervalSeconds)) && Number(p.pollIntervalSeconds) >= 60 ? Math.min(900, Math.round(Number(p.pollIntervalSeconds))) : cur.pollIntervalSeconds,
    alertShortLiveDrop: p.alertShortLiveDrop !== void 0 ? Boolean(p.alertShortLiveDrop) : cur.alertShortLiveDrop,
    shortLiveMinMinutes: Number.isFinite(Number(p.shortLiveMinMinutes)) && Number(p.shortLiveMinMinutes) >= 10 ? Math.min(55, Math.round(Number(p.shortLiveMinMinutes))) : cur.shortLiveMinMinutes,
    shortLiveGraceSeconds: Number.isFinite(Number(p.shortLiveGraceSeconds)) && Number(p.shortLiveGraceSeconds) >= 60 ? Math.min(900, Math.round(Number(p.shortLiveGraceSeconds))) : cur.shortLiveGraceSeconds,
    alertNearTierInLive: p.alertNearTierInLive !== void 0 ? Boolean(p.alertNearTierInLive) : cur.alertNearTierInLive,
    nearTierGapDiamonds: Number.isFinite(Number(p.nearTierGapDiamonds)) && Number(p.nearTierGapDiamonds) >= 500 ? Math.min(5e4, Math.round(Number(p.nearTierGapDiamonds))) : cur.nearTierGapDiamonds,
    primeTimeCheckEnabled: p.primeTimeCheckEnabled !== void 0 ? Boolean(p.primeTimeCheckEnabled) : cur.primeTimeCheckEnabled,
    primeTimeCheckTime: typeof p.primeTimeCheckTime === "string" && /^\d{2}:\d{2}$/.test(p.primeTimeCheckTime) ? p.primeTimeCheckTime : cur.primeTimeCheckTime,
    quietHoursStart: typeof p.quietHoursStart === "string" && /^\d{2}:\d{2}$/.test(p.quietHoursStart) ? p.quietHoursStart : cur.quietHoursStart,
    quietHoursEnd: typeof p.quietHoursEnd === "string" && /^\d{2}:\d{2}$/.test(p.quietHoursEnd) ? p.quietHoursEnd : cur.quietHoursEnd
  };
  if (credsChanged) {
    resetIdolWebSessionCache();
  }
  saveRealtimeConfig(next);
  let pollMsg = "";
  let pollOk = true;
  if (req.body?.connectNow && next.username.trim() && String(next.pin || "").trim()) {
    const pollRes = await executeRealtimePoll("manual", {
      bypassLoginCooldown: true,
      forceFresh: true,
      dispatchAlerts: false
    });
    pollOk = pollRes.ok;
    pollMsg = pollRes.msg;
  }
  const sanitized = sanitizeRealtimeConfigForClient(next);
  const latestSt = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  res.json({
    ok: pollOk,
    msg: pollMsg || "\u0110\xE3 l\u01B0u c\u1EA5u h\xECnh Realtime TikTok Idol Web.",
    config: sanitized.config,
    authMeta: sanitized.authMeta,
    state: { ...latestSt, dailyLedger: void 0 },
    liveSummary: buildRealtimeUiSummary(dataset, getCachedIdolWebSnapshot(), latestSt.dailyLedger)
  });
});
app.post("/api/realtime/poll-now", async (req, res) => {
  const dispatchAlerts = Boolean(req.body?.dispatchAlerts);
  const result = await executeRealtimePoll("manual", {
    bypassLoginCooldown: true,
    forceFresh: true,
    dispatchAlerts
  });
  const cfg = loadRealtimeConfig();
  const sanitized = sanitizeRealtimeConfigForClient(cfg);
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  res.status(result.ok ? 200 : 400).json({
    ok: result.ok,
    msg: result.msg,
    alertsSent: result.alertsSent,
    authMeta: sanitized.authMeta,
    state: { ...result.state, dailyLedger: void 0 },
    liveSummary: buildRealtimeUiSummary(dataset, result.snapshot, result.state.dailyLedger)
  });
});
app.post("/api/realtime/send-prime-check", async (_req, res) => {
  const zCfg = loadZaloConfig();
  if (!zCfg.targetGroupId.trim()) {
    return res.status(400).json({ ok: false, msg: "Ch\u01B0a c\u1EA5u h\xECnh Nh\xF3m Zalo nh\u1EADn b\xE1o c\xE1o." });
  }
  const pollRes = await executeRealtimePoll("manual", {
    bypassLoginCooldown: true,
    forceFresh: true,
    dispatchAlerts: false
  });
  if (!pollRes.ok || !pollRes.snapshot) {
    return res.status(400).json({ ok: false, msg: pollRes.msg });
  }
  const vnNow = getVnTimeParts();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const stNow = loadRealtimeState();
  const msg = buildPrimeTimeRealtimeCheckMessage({
    dataset,
    snapshot: pollRes.snapshot,
    vnNow,
    dailyLedger: stNow.dailyLedger
  });
  if (!msg) {
    return res.json({
      ok: true,
      msg: "T\u1EA5t c\u1EA3 Idol \u01B0u ti\xEAn hi\u1EC7n \u0111ang ON LIVE ho\u1EB7c \u0111\xE3 ho\xE0n th\xE0nh \u2265 60 ph\xFAt h\xF4m nay \u2014 kh\xF4ng c\u1EA7n nh\u1EAFc th\xEAm!",
      state: loadRealtimeState()
    });
  }
  const sendRes = await sendRawZaloMessage(zCfg, msg);
  const st = loadRealtimeState();
  st.alertHistory.unshift({
    id: `${Date.now()}_prime_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: "prime_time_check",
    summary: `G\u1EEDi tay \u0110i\u1EC3m danh gi\u1EDD v\xE0ng Realtime (${st.liveNowCount} \u0111ang LIVE \xB7 ${st.doneTodayCount} \u0111\u1EE7 60p)`,
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage
  });
  saveRealtimeState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: st
  });
});
app.post("/api/zalo/send-now", async (req, res) => {
  const saved = loadZaloConfig();
  const incoming = req.body?.config || {};
  const cfg = {
    ...saved,
    ...incoming,
    zaloGatewayAuthHeader: typeof incoming.zaloGatewayAuthHeader === "string" && incoming.zaloGatewayAuthHeader.trim() || saved.zaloGatewayAuthHeader || DEFAULT_ZALO_GW_AUTH_HEADER,
    zaloGatewayToken: typeof incoming.zaloGatewayToken === "string" && incoming.zaloGatewayToken.trim() || saved.zaloGatewayToken || ""
  };
  const forceReportType = req.body?.reportType === "monthly_wrap" ? "monthly_wrap" : req.body?.reportType === "evening_live" ? "evening_live" : req.body?.reportType === "daily" ? "daily" : void 0;
  const log = await dispatchZaloReport(cfg, "manual_test", {
    forceReportType,
    customMessage: typeof req.body?.customMessage === "string" ? req.body.customMessage : void 0
  });
  const state = loadZaloState();
  state.history.unshift(log);
  saveZaloState(state);
  res.status(log.ok ? 200 : 400).json({ ok: log.ok, log, state });
});
app.get("/api/coach/status", (_req, res) => {
  const vnNow = getVnTimeParts();
  const coachCfg = loadCoachConfig();
  const coachState = loadCoachState();
  const zCfg = loadZaloConfig();
  const rtState = loadRealtimeState();
  const snapshot = getCachedIdolWebSnapshot();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const rtIndex = indexRealtimeRecords(snapshot, 60 * 6e4);
  const reconciled = rtIndex.fresh ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    dailyLedger: rtState.dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn
  }) : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const keepVsBounce = buildTierKeepVsBounceAnalysis(effDataset);
  const absentRes = snapshot ? detectPillarAbsentAlerts({
    dataset: effDataset,
    snapshot,
    config: coachCfg,
    state: coachState,
    vnNow
  }) : { allAbsentPillars: [], alertsToSend: [] };
  const mappedIdols = resolveMappedIdolPrivateGroups({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    coachConfig: coachCfg,
    managementGroupId: zCfg.targetGroupId
  });
  const sprintPreview = buildFinalSprintCountdownMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow
  });
  const xray = buildAgencyXRayReport({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    coachConfig: coachCfg
  });
  const primeStagePreview = buildPrimeTimeStageAndPkMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow
  });
  const leaderboardPreview = buildDailyKcLeaderboardMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow
  });
  const ecosystemAudit = buildEcosystemSyncAudit({
    dataset: effDataset,
    snapshot,
    mappedPrivateGroups: mappedIdols
  });
  res.json({
    ok: true,
    config: coachCfg,
    state: {
      ...coachState,
      knownCreatorMilestones: void 0
    },
    strategy: {
      keepVsBounce,
      absentPillars: absentRes.allAbsentPillars,
      mappedIdols,
      sprintPreview,
      reconciliationLine: reconciled?.meta.summaryLine || null,
      xray,
      primeStagePreview,
      leaderboardPreview,
      ecosystemAudit
    },
    vnTime: vnNow
  });
});
app.put("/api/coach/config", (req, res) => {
  const cur = loadCoachConfig();
  const p = req.body?.config ?? req.body ?? {};
  const next = {
    ...cur,
    alertPillarAbsentEnabled: p.alertPillarAbsentEnabled !== void 0 ? Boolean(p.alertPillarAbsentEnabled) : cur.alertPillarAbsentEnabled,
    pillarAbsentDaysThreshold: Number.isFinite(Number(p.pillarAbsentDaysThreshold)) && Number(p.pillarAbsentDaysThreshold) >= 2 ? Math.min(7, Math.round(Number(p.pillarAbsentDaysThreshold))) : cur.pillarAbsentDaysThreshold,
    includeKeepVsBounceInMorning: p.includeKeepVsBounceInMorning !== void 0 ? Boolean(p.includeKeepVsBounceInMorning) : cur.includeKeepVsBounceInMorning,
    sprintCountdownEnabled: p.sprintCountdownEnabled !== void 0 ? Boolean(p.sprintCountdownEnabled) : cur.sprintCountdownEnabled,
    sprintCountdownTimes: Array.isArray(p.sprintCountdownTimes) && p.sprintCountdownTimes.length > 0 ? p.sprintCountdownTimes.filter((t) => typeof t === "string" && /^\d{2}:\d{2}$/.test(t)) : cur.sprintCountdownTimes,
    sprintStartDayFromEnd: Number.isFinite(Number(p.sprintStartDayFromEnd)) && Number(p.sprintStartDayFromEnd) >= 3 ? Math.min(15, Math.round(Number(p.sprintStartDayFromEnd))) : cur.sprintStartDayFromEnd,
    directIdolCoachingEnabled: p.directIdolCoachingEnabled !== void 0 ? Boolean(p.directIdolCoachingEnabled) : cur.directIdolCoachingEnabled,
    enabledIdolIds: Array.isArray(p.enabledIdolIds) ? Array.from(new Set(p.enabledIdolIds.map((x) => normalizeIdolHandle(x)).filter(Boolean))) : cur.enabledIdolIds,
    idolGroupOverrides: p.idolGroupOverrides && typeof p.idolGroupOverrides === "object" ? p.idolGroupOverrides : cur.idolGroupOverrides,
    personalShortLiveRescue: p.personalShortLiveRescue !== void 0 ? Boolean(p.personalShortLiveRescue) : cur.personalShortLiveRescue,
    personalDailyGoalReminder: p.personalDailyGoalReminder !== void 0 ? Boolean(p.personalDailyGoalReminder) : cur.personalDailyGoalReminder,
    personalReminderTime: typeof p.personalReminderTime === "string" && /^\d{2}:\d{2}$/.test(p.personalReminderTime) ? p.personalReminderTime : cur.personalReminderTime,
    personalMilestoneCongrats: p.personalMilestoneCongrats !== void 0 ? Boolean(p.personalMilestoneCongrats) : cur.personalMilestoneCongrats,
    liveStruggleAlertEnabled: p.liveStruggleAlertEnabled !== void 0 ? Boolean(p.liveStruggleAlertEnabled) : cur.liveStruggleAlertEnabled,
    liveStruggleMinMinutes: Number.isFinite(Number(p.liveStruggleMinMinutes)) && Number(p.liveStruggleMinMinutes) >= 15 ? Math.min(180, Math.round(Number(p.liveStruggleMinMinutes))) : cur.liveStruggleMinMinutes,
    liveStruggleMaxKc: Number.isFinite(Number(p.liveStruggleMaxKc)) && Number(p.liveStruggleMaxKc) >= 10 ? Math.min(5e3, Math.round(Number(p.liveStruggleMaxKc))) : cur.liveStruggleMaxKc,
    liveStruggleMinViewers: Number.isFinite(Number(p.liveStruggleMinViewers)) && Number(p.liveStruggleMinViewers) >= 1 ? Math.min(50, Math.round(Number(p.liveStruggleMinViewers))) : cur.liveStruggleMinViewers,
    primeStageAlertEnabled: p.primeStageAlertEnabled !== void 0 ? Boolean(p.primeStageAlertEnabled) : cur.primeStageAlertEnabled,
    primeStageTimes: Array.isArray(p.primeStageTimes) && p.primeStageTimes.length > 0 ? p.primeStageTimes.filter((t) => typeof t === "string" && /^\d{2}:\d{2}$/.test(t)) : cur.primeStageTimes,
    leaderboardEnabled: p.leaderboardEnabled !== void 0 ? Boolean(p.leaderboardEnabled) : cur.leaderboardEnabled,
    leaderboardGroupId: typeof p.leaderboardGroupId === "string" ? p.leaderboardGroupId.trim() : cur.leaderboardGroupId,
    leaderboardGroupName: typeof p.leaderboardGroupName === "string" ? p.leaderboardGroupName.trim() : cur.leaderboardGroupName,
    leaderboardTime: typeof p.leaderboardTime === "string" && /^\d{2}:\d{2}$/.test(p.leaderboardTime) ? p.leaderboardTime : cur.leaderboardTime,
    contractRenewalAlertEnabled: p.contractRenewalAlertEnabled !== void 0 ? Boolean(p.contractRenewalAlertEnabled) : cur.contractRenewalAlertEnabled,
    forwardViolationToIdolEnabled: p.forwardViolationToIdolEnabled !== void 0 ? Boolean(p.forwardViolationToIdolEnabled) : cur.forwardViolationToIdolEnabled
  };
  saveCoachConfig(next);
  res.json({ ok: true, config: next });
});
app.post("/api/coach/send-sprint-now", async (_req, res) => {
  const zCfg = loadZaloConfig();
  if (!zCfg.targetGroupId.trim()) {
    return res.status(400).json({ ok: false, msg: "Ch\u01B0a c\u1EA5u h\xECnh Nh\xF3m Zalo Qu\u1EA3n l\xFD." });
  }
  const vnNow = getVnTimeParts();
  const snapshot = await getFreshRealtimeSnapshotIfEnabled();
  const rtState = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const msg = buildFinalSprintCountdownMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow
  });
  const sendRes = await sendRawZaloMessage(zCfg, msg);
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_spr_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: "sprint_countdown",
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName || zCfg.targetGroupId,
    summary: "G\u1EEDi tay Chi\u1EBFn l\u01B0\u1EE3c K\xE9o/Bu\xF4ng & \u0110\u1EBFm ng\u01B0\u1EE3c Qu\u1EF9 3",
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: { ...st, knownCreatorMilestones: void 0 }
  });
});
app.post("/api/coach/send-idol-test", async (req, res) => {
  const creatorId = normalizeIdolHandle(req.body?.creatorId);
  if (!creatorId) {
    return res.status(400).json({ ok: false, msg: "Thi\u1EBFu creatorId c\u1EA7n g\u1EEDi th\u1EED." });
  }
  const zCfg = loadZaloConfig();
  const coachCfg = loadCoachConfig();
  const rtState = loadRealtimeState();
  const snapshot = await getFreshRealtimeSnapshotIfEnabled() ?? getCachedIdolWebSnapshot();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const mapped = resolveMappedIdolPrivateGroups({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    coachConfig: coachCfg,
    managementGroupId: zCfg.targetGroupId
  });
  const target = mapped.find((m) => m.creatorId === creatorId);
  if (!target || !target.isSafePrivateGroup || !target.groupId) {
    return res.status(400).json({
      ok: false,
      msg: target?.unsafeReason || "Idol n\xE0y ch\u01B0a c\xF3 nh\xF3m Zalo ri\xEAng an to\xE0n (kh\xF4ng g\u1EEDi v\xE0o nh\xF3m chung)."
    });
  }
  const customText = typeof req.body?.customMessage === "string" && req.body.customMessage.trim() ? req.body.customMessage.trim().replace(/\$[\d.,]+/g, "").replace(/\$/g, "") : target.sampleMessage;
  const sendRes = await sendRawZaloMessage(zCfg, customText, {
    groupId: target.groupId,
    groupName: target.groupName
  });
  const vnNow = getVnTimeParts();
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_per_test`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: "personal_daily_goal",
    creatorId: target.displayId,
    targetGroupId: target.groupId,
    targetGroupName: target.groupName,
    summary: `G\u1EEDi th\u1EED nh\xF3m ri\xEAng @${target.displayId} (${target.groupName})`,
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    state: { ...st, knownCreatorMilestones: void 0 }
  });
});
app.post("/api/coach/send-prime-stage-now", async (_req, res) => {
  const zCfg = loadZaloConfig();
  if (!zCfg.targetGroupId.trim()) {
    return res.status(400).json({ ok: false, msg: "Ch\u01B0a c\u1EA5u h\xECnh Nh\xF3m Zalo Qu\u1EA3n l\xFD." });
  }
  const vnNow = getVnTimeParts();
  const snapshot = await getFreshRealtimeSnapshotIfEnabled() ?? getCachedIdolWebSnapshot();
  const rtState = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const msg = buildPrimeTimeStageAndPkMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow
  });
  const sendRes = await sendRawZaloMessage(zCfg, msg);
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_pk_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: "prime_stage_pk",
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName || zCfg.targetGroupId,
    summary: "G\u1EEDi tay \u0110i\u1EC3m danh Gi\u1EDD V\xE0ng & G\u1EE3i \xFD gh\xE9p PK",
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: { ...st, knownCreatorMilestones: void 0 }
  });
});
app.post("/api/coach/send-leaderboard-now", async (req, res) => {
  const zCfg = loadZaloConfig();
  const coachCfg = loadCoachConfig();
  const targetGroupId = String(req.body?.targetGroupId || coachCfg.leaderboardGroupId || "").trim();
  const targetGroupName = String(
    req.body?.targetGroupName || coachCfg.leaderboardGroupName || targetGroupId
  ).trim();
  if (!targetGroupId) {
    return res.status(400).json({
      ok: false,
      msg: "Vui l\xF2ng nh\u1EADp Group ID nh\xF3m Zalo c\u1ED9ng \u0111\u1ED3ng Idol (ho\u1EB7c nh\xF3m mu\u1ED1n g\u1EEDi B\u1EA3ng \u0110ua Top) tr\u01B0\u1EDBc khi g\u1EEDi!"
    });
  }
  const vnNow = getVnTimeParts();
  const snapshot = await getFreshRealtimeSnapshotIfEnabled() ?? getCachedIdolWebSnapshot();
  const rtState = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const msg = buildDailyKcLeaderboardMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow
  });
  if (msg.includes("$")) {
    return res.status(500).json({ ok: false, msg: "L\u1ED7i kh\xF3a an to\xE0n: ph\xE1t hi\u1EC7n k\xFD t\u1EF1 USD trong b\u1EA3ng \u0111ua top." });
  }
  const sendRes = await sendRawZaloMessage(zCfg, msg, {
    groupId: targetGroupId,
    groupName: targetGroupName
  });
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_lb_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: "daily_leaderboard",
    targetGroupId,
    targetGroupName,
    summary: `G\u1EEDi tay B\u1EA3ng \u0110ua Top KC \u2192 ${targetGroupName}`,
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: { ...st, knownCreatorMilestones: void 0 }
  });
});
if (fs2.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path2.join(DIST_DIR, "index.html"));
  });
}
app.listen(PORT, HOST, () => {
  const vnNow = getVnTimeParts();
  console.log("===============================================================");
  console.log(`\u{1F680} TikTok LIVE KPI Studio Server running on http://${HOST}:${PORT}`);
  console.log(`\u{1F552} Gi\u1EDD Vi\u1EC7t Nam: ${vnNow.displayDate} ${vnNow.fullTimeStr} (Asia/Ho_Chi_Minh)`);
  console.log(`\u{1F4C1} Data Dir: ${DATA_DIR}`);
  console.log(`\u{1F4F1} Shared Zalo Gateway (read/send only): ${loadZaloConfig().zaloGatewayUrl}`);
  console.log(
    `\u{1F504} Backstage Auto-Sync: ${loadBackstageConfig().autoSyncEnabled ? `ON (${loadBackstageConfig().syncTime} VN)` : "OFF"}`
  );
  console.log("===============================================================");
  setInterval(() => {
    runSchedulerTick().catch(() => {
    });
  }, 3e4);
  runSchedulerTick().catch(() => {
  });
});
