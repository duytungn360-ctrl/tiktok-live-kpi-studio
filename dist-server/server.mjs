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
  const maintainCandidates = baseSummary.creatorEvaluations.filter((ev) => {
    if (ev.tierStatus !== "dropped" || !ev.meetsActivityGate || ev.diamondsToMaintainTier <= 0) {
      return false;
    }
    const dailyNeed = ev.diamondsToMaintainTier / remainingDays;
    const realDailyPace = ev.creator.diamonds / elapsedDays;
    const maxRealisticDaily = Math.max(12e3, realDailyPace * 5);
    return ev.diamondsToMaintainTier <= Math.max(25e3, minAgencyGap * 0.45) && dailyNeed <= maxRealisticDaily;
  }).sort((a, b) => a.diamondsToMaintainTier - b.diamondsToMaintainTier);
  for (const ev of maintainCandidates) {
    const mult = (0.025 + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100;
    addCreatorTask(
      ev.creator.id,
      ev.diamondsToMaintainTier,
      0,
      0,
      `Gi\u1EEF B\u1EADc ${ev.creator.prevMonthTier} (0% \u2192 2.5%)`,
      mult
    );
  }
  const upgradeFromMaintain = baseSummary.creatorEvaluations.filter(
    (ev) => ev.tierStatus === "maintained" && ev.meetsActivityGate && ev.nextTierTargetDiamonds !== null && ev.diamondsToNextTier > 0 && ev.diamondsToNextTier <= Math.max(6e4, minAgencyGap)
  ).sort((a, b) => a.diamondsToNextTier - b.diamondsToNextTier);
  for (const ev of upgradeFromMaintain) {
    if (allocatedDiamonds >= minAgencyGap && ev.diamondsToNextTier > 45e3) continue;
    const mult = (0.04 + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100;
    addCreatorTask(
      ev.creator.id,
      ev.diamondsToNextTier,
      0,
      0,
      `L\xEAn B\u1EADc ${ev.currentTier + 1} (2.5% \u2192 4%)`,
      mult
    );
  }
  if (allocatedDiamonds < minAgencyGap) {
    const remainingGap = () => Math.max(0, minAgencyGap - allocatedDiamonds);
    const highMultCreators = baseSummary.creatorEvaluations.filter((ev) => ev.creator.diamonds >= 4e4 && ev.meetsActivityGate).map((ev) => {
      const currentRec = simMap.get(ev.creator.id);
      const projectedTierRate = ev.tierStatus === "upgraded" || currentRec.diamonds >= getMinDiamondsForTier(ev.creator.prevMonthTier + 1) ? 0.04 : 0.025;
      const totalMult = (projectedTierRate + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100;
      const nextTierGap = ev.nextTierTargetDiamonds !== null ? Math.max(0, ev.nextTierTargetDiamonds - currentRec.diamonds) : 0;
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
  return {
    currentBonus: summary.totalBonus,
    currentDiamonds: summary.totalDiamonds,
    remainingDays,
    milestone1Safe,
    milestone2Stretch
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
    enabled: false,
    scheduleTime: "08:00",
    timezone: "Asia/Ho_Chi_Minh",
    zaloGatewayUrl: "http://127.0.0.1:5055",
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
    dashboardUrl: ""
  };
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
    options?.watchdogSummary
  );
  return {
    reportType: "daily",
    datasetMonth: current.month,
    message: messages.map((m, i) => messages.length > 1 ? `\u2500\u2500 [TIN NH\u1EAEN ${i + 1}/${messages.length}] \u2500\u2500
${m}` : m).join("\n\n"),
    messages
  };
}
function buildDailyBriefingMessages(dataset, prevDataset, config, vnNow, nowDate, watchdogSummary) {
  const summary = evaluateMonth(dataset);
  const prevSummary = prevDataset ? evaluateMonth(prevDataset) : null;
  const remainingDays = getRemainingDaysUtc(dataset, nowDate);
  const effectiveRemDays = Math.max(1, remainingDays);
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
  m1.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
  if (config.includeHealth) {
    m1.push("");
    m1.push(`\u{1F4B0} T\u1ED4NG TH\u01AF\u1EDENG T\u1EA0M T\xCDNH: ${formatUsd(summary.totalBonus)} (${summary.effectiveAgencyRatePct.toFixed(2)}%)`);
    m1.push(
      `\u{1F48E} Kim c\u01B0\u01A1ng: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}%)${momPct !== null ? ` \xB7 MoM ${momPct >= 0 ? "+" : ""}${momPct.toFixed(1)}%` : ""}`
    );
    m1.push(
      `\u{1F465} \u0110\u1ED9i ng\u0169: ${summary.activeCreatorsCount}/${summary.totalEligibleCreators} ho\u1EA1t \u0111\u1ED9ng \xB7 LIVE: ${summary.validLiveRatePct.toFixed(2)}%`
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
    } else if (ev.nextTierTargetDiamonds !== null && ev.diamondsToNextTier > 0 && ev.diamondsToNextTier <= 115e3) {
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
    const headlineTarget = m2Tier ? `${formatUsd(m2Tier.projectedSummary.totalBonus)}` : m1Tier ? `${formatUsd(m1Tier.projectedSummary.totalBonus)}` : formatUsd(summary.totalBonus);
    const m2 = [];
    m2.push(`\u{1F3AF} L\u1ED8 TR\xCCNH CH\u1ED0T ${headlineTarget} TH\u01AF\u1EDENG`);
    m2.push(`\u{1F5D3}\uFE0F ${vnNow.displayDate}  |  \u23F3 C\xF2n ${remainingDays} ng\xE0y ch\u1ED1t UTC+0`);
    m2.push(`\u{1F4CD} Hi\u1EC7n t\u1EA1i: ${formatUsd(summary.totalBonus)} (C\u1EA5p ${summary.revenueLevel} - ${(summary.revenueRate * 100).toFixed(0)}%)`);
    m2.push(`\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550`);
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
          m2.push(`\u23F1\uFE0F Kh\xF3a th\xEAm gi\u1EDD LIVE (0 c\u1EA7n KC):`);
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
    autoSyncEnabled: false,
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

// src/engine/watchdogEngine.ts
function getDefaultWatchdogConfig() {
  return {
    enabled: false,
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
  const commonOpts = {
    headless,
    viewport: { width: 1440, height: 900 },
    args: ["--disable-blink-features=AutomationControlled", "--no-first-run"]
  };
  const channels = ["chrome", "msedge"];
  let lastErr = null;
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
        'iframe[src*="captcha" i], .secsdk-captcha-drag-wrapper, .captcha_verify_container, [class*="captcha-modal" i], [id*="secsdk-captcha" i]'
      )
    );
    const hasVisibleCaptcha = captchaEls.some(isVisibleEl);
    if (dashboardLoaded && !hasVisibleCaptcha) {
      return { dashboardLoaded: true, hasVisibleCaptcha: false, hasLoginBtn: false, hasVerifyText: false };
    }
    const hasLoginBtn = !dashboardLoaded && /(?:^|\n)\s*(?:Đăng nhập|Log in)\s*(?:\n|$)/i.test(txt);
    const hasVerifyText = !dashboardLoaded && /(?:kéo thanh trượt để khớp hình|verify to continue|complete the puzzle|xác minh để tiếp tục)/i.test(txt);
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
      (th) => (th.innerText || "").trim().toLowerCase()
    );
    const rows = Array.from(table.querySelectorAll("tbody tr.semi-table-row")).map(
      (tr) => Array.from(tr.querySelectorAll("td")).map((td) => (td.innerText || "").trim())
    );
    return { headers, rows };
  });
}
async function readVisibleSemiTableRows(page) {
  const { rows } = await readVisibleSemiTableWithHeaders(page);
  return rows;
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
    const authIssue = await detectAuthOrCaptcha(page);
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
    const authIssue = await detectAuthOrCaptcha(page);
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
    const violationRows = await readVisibleSemiTableRows(page);
    for (const cells of violationRows) {
      if (cells.length < 6) continue;
      const reason = (cells[0] || "").trim();
      if (!reason || reason.toLowerCase().includes("ch\u01B0a c\xF3 d\u1EEF li\u1EC7u")) continue;
      const rawAccount = (cells[1] || "").split(/\r?\n/)[0].trim().replace(/^@/, "");
      const violationTime = (cells[2] || "").replace(/\r?\n/g, " ").trim();
      const penalty = (cells[3] || "").replace(/\r?\n/g, " / ").trim();
      const appealStatus = (cells[4] || "").replace(/\r?\n/g, " ").trim();
      const appealDeadline = (cells[5] || "").replace(/\r?\n/g, " ").trim();
      const manager = (cells[6] || "").trim();
      const vid = `${ym}_${rawAccount || "unknown"}_${violationTime}_${reason.slice(0, 32)}`;
      violationMap.set(vid, {
        id: vid,
        creatorId: rawAccount || "Kh\xF4ng r\xF5",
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

// server/index.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var ROOT_DIR = path2.resolve(__dirname, "..");
var DATA_DIR = path2.resolve(process.env.KPI_DATA_DIR || path2.join(ROOT_DIR, "data"));
var DIST_DIR = path2.resolve(ROOT_DIR, "dist");
var PORT = Number(process.env.PORT || 5178);
var HOST = process.env.HOST || "0.0.0.0";
var DEFAULT_ZALO_GW = process.env.ZALO_GATEWAY_URL || "http://127.0.0.1:5055";
var DATASETS_FILE = path2.join(DATA_DIR, "datasets.json");
var ZALO_CONFIG_FILE = path2.join(DATA_DIR, "zalo_report_config.json");
var ZALO_STATE_FILE = path2.join(DATA_DIR, "zalo_report_state.json");
var BS_CONFIG_FILE = path2.join(DATA_DIR, "backstage_sync_config.json");
var BS_STATE_FILE = path2.join(DATA_DIR, "backstage_sync_state.json");
var WD_CONFIG_FILE = path2.join(DATA_DIR, "watchdog_config.json");
var WD_STATE_FILE = path2.join(DATA_DIR, "watchdog_state.json");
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
        return { ...defaults, ...parsed };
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
    lastAttemptDate: null,
    failedAttemptsToday: 0,
    history: []
  };
  try {
    if (fs2.existsSync(ZALO_STATE_FILE)) {
      const parsed = JSON.parse(fs2.readFileSync(ZALO_STATE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        return { ...empty, ...parsed, history: Array.isArray(parsed.history) ? parsed.history : [] };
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
        return { ...defaults, ...parsed };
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
        return { ...defaults, ...parsed };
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
async function checkZaloGatewayHealth(gatewayUrl) {
  const base = cleanGatewayUrl(gatewayUrl);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4e3);
    const resp = await fetch(`${base}/api/zalo/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) {
      return {
        reachable: true,
        ok: false,
        has_active_bot: false,
        default_bot_name: "",
        error: `Zalo Gateway HTTP ${resp.status}`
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
async function fetchZaloGroups(gatewayUrl, companyId, refresh = false) {
  const base = cleanGatewayUrl(gatewayUrl);
  const cid = encodeURIComponent(companyId || "comp_default");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8e3);
    const resp = await fetch(
      `${base}/api/zalo/groups/${cid}${refresh ? "?refresh=1" : ""}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    const data = await resp.json();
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
async function sendRawZaloMessage(config, rawText) {
  const safeMessage = rawText.trim().replace(/^#+/, "\u{1F4CA} ");
  const targetGroupId = String(config.targetGroupId || "").trim();
  const targetGroupName = String(config.targetGroupName || targetGroupId).trim();
  const companyId = String(config.companyId || "comp_default").trim();
  const base = cleanGatewayUrl(config.zaloGatewayUrl);
  if (!targetGroupId) {
    return {
      ok: false,
      statusMessage: "Ch\u01B0a c\u1EA5u h\xECnh Nh\xF3m Zalo nh\u1EADn b\xE1o c\xE1o (strict_group=true ch\u1EB7n g\u1EEDi nh\u1EA7m)."
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12e3);
    const resp = await fetch(`${base}/api/zalo/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        company_id: companyId,
        group_id: targetGroupId,
        group_name: targetGroupName,
        strict_group: true,
        is_user: false,
        message: safeMessage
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
      return {
        ok: true,
        statusMessage: `${data.msg || "\u0110\xE3 g\u1EEDi Zalo th\xE0nh c\xF4ng"}${data.resolved_target_id ? ` (Group ID: ${data.resolved_target_id})` : ""}`
      };
    }
    return {
      ok: false,
      statusMessage: `Gateway b\xE1o l\u1ED7i (HTTP ${resp.status}): ${data.msg || data.error || "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
    };
  } catch (err) {
    return {
      ok: false,
      statusMessage: `Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c Zalo Gateway (${base}): ${err instanceof Error ? err.message : String(err)}`
    };
  }
}
async function dispatchZaloReport(config, trigger, options) {
  const vnNow = getVnTimeParts();
  const datasets = loadDatasets();
  const built = buildZaloReportMessage(datasets, config, {
    forceReportType: options?.forceReportType,
    watchdogSummary: buildWatchdogDailySummary()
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
var chromeSchedulerBusy = false;
var zaloSchedulerBusy = false;
var autoSyncAttemptDate = "";
var autoSyncFailCountToday = 0;
var lastAutoSyncAttemptTs = 0;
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
    if (!zCfg.enabled || !zCfg.targetGroupId.trim()) return;
    const zState = loadZaloState();
    if (zState.lastAutoSentDate === vnNow.dateStr) return;
    if (zState.lastAttemptDate !== vnNow.dateStr) {
      zState.failedAttemptsToday = 0;
    }
    const targetMin = parseTimeToMinutes(zCfg.scheduleTime);
    const inZaloWindow = vnNow.minutesSinceMidnight >= targetMin && vnNow.minutesSinceMidnight < targetMin + 60;
    if (!inZaloWindow || zState.failedAttemptsToday >= 3) return;
    if (backstageSyncInProgress && vnNow.minutesSinceMidnight < targetMin + 2) {
      return;
    }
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
        `[KPI SCHEDULER] \u26A0\uFE0F L\u1EA7n th\u1EED ${zState.failedAttemptsToday}/3 th\u1EA5t b\u1EA1i: ${log.statusMessage}`
      );
    }
    saveZaloState(zState);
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
    const wdCfg = loadWatchdogConfig();
    if (wdCfg.enabled && !isWithinQuietHours(vnNow, wdCfg.quietHoursStart, wdCfg.quietHoursEnd)) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearScheduledJob = bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 10 || zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 5;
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
  } catch (err) {
    console.error("[CHROME SCHEDULER] Unexpected error:", err);
  } finally {
    chromeSchedulerBusy = false;
  }
}
async function runSchedulerTick() {
  try {
    loadDatasets();
  } catch {
  }
  await Promise.allSettled([runZaloSchedulerTick(), runChromeSchedulerTick()]);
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
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName,
    lastAutoSentDate: zState.lastAutoSentDate,
    failedAttemptsToday: zState.failedAttemptsToday,
    backstageAutoSyncEnabled: bsCfg.autoSyncEnabled,
    backstageSyncTime: bsCfg.syncTime,
    lastAutoSyncDate: bsState.lastAutoSyncDate,
    backstageLastStatus: bsState.lastStatus,
    watchdogEnabled: wdCfg.enabled,
    watchdogHealthScore: wdState.healthScore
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
app.get("/api/zalo/config", (_req, res) => {
  res.json({
    ok: true,
    config: loadZaloConfig(),
    state: loadZaloState(),
    vnTime: getVnTimeParts()
  });
});
app.put("/api/zalo/config", (req, res) => {
  const cur = loadZaloConfig();
  const patch = req.body?.config ?? req.body ?? {};
  const next = {
    ...cur,
    enabled: patch.enabled !== void 0 ? Boolean(patch.enabled) : cur.enabled,
    scheduleTime: typeof patch.scheduleTime === "string" && /^\d{2}:\d{2}$/.test(patch.scheduleTime) ? patch.scheduleTime : cur.scheduleTime,
    timezone: "Asia/Ho_Chi_Minh",
    zaloGatewayUrl: typeof patch.zaloGatewayUrl === "string" && patch.zaloGatewayUrl.trim() ? cleanGatewayUrl(patch.zaloGatewayUrl) : cur.zaloGatewayUrl,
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
    dashboardUrl: typeof patch.dashboardUrl === "string" ? patch.dashboardUrl.trim() : cur.dashboardUrl
  };
  saveZaloConfig(next);
  res.json({ ok: true, config: next });
});
app.get("/api/zalo/gateway-health", async (req, res) => {
  const cfg = loadZaloConfig();
  const url = typeof req.query.url === "string" && req.query.url.trim() ? req.query.url.trim() : cfg.zaloGatewayUrl;
  const health = await checkZaloGatewayHealth(url);
  res.json(health);
});
app.get("/api/zalo/groups", async (req, res) => {
  const cfg = loadZaloConfig();
  const url = typeof req.query.url === "string" && req.query.url.trim() ? req.query.url.trim() : cfg.zaloGatewayUrl;
  const companyId = typeof req.query.companyId === "string" && req.query.companyId.trim() ? req.query.companyId.trim() : cfg.companyId;
  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  const result = await fetchZaloGroups(url, companyId, refresh);
  res.json(result);
});
app.post("/api/zalo/preview", (req, res) => {
  const cfg = { ...loadZaloConfig(), ...req.body?.config || {} };
  const forceReportType = req.body?.reportType === "monthly_wrap" ? "monthly_wrap" : req.body?.reportType === "daily" ? "daily" : void 0;
  const built = buildZaloReportMessage(loadDatasets(), cfg, {
    forceReportType,
    watchdogSummary: buildWatchdogDailySummary()
  });
  res.json({ ok: true, ...built });
});
app.post("/api/zalo/send-now", async (req, res) => {
  const cfg = { ...loadZaloConfig(), ...req.body?.config || {} };
  const forceReportType = req.body?.reportType === "monthly_wrap" ? "monthly_wrap" : req.body?.reportType === "daily" ? "daily" : void 0;
  const log = await dispatchZaloReport(cfg, "manual_test", {
    forceReportType,
    customMessage: typeof req.body?.customMessage === "string" ? req.body.customMessage : void 0
  });
  const state = loadZaloState();
  state.history.unshift(log);
  saveZaloState(state);
  res.status(log.ok ? 200 : 400).json({ ok: log.ok, log, state });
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
