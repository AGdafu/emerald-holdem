// 德州扑克牌力评估：从 5~7 张中取最优 5 张，给出可比较的牌力值。

import type { Card } from "./cards";

export type HandCategory = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export const HAND_CATEGORY = {
  HIGH_CARD: 1,
  PAIR: 2,
  TWO_PAIR: 3,
  TRIPS: 4,
  STRAIGHT: 5,
  FLUSH: 6,
  FULL_HOUSE: 7,
  QUADS: 8,
  STRAIGHT_FLUSH: 9,
} as const;

export const CATEGORY_LABEL: Record<HandCategory, string> = {
  1: "高牌",
  2: "一对",
  3: "两对",
  4: "三条",
  5: "顺子",
  6: "同花",
  7: "葫芦",
  8: "四条",
  9: "同花顺",
};

export interface HandValue {
  category: HandCategory;
  tiebreakers: number[]; // 按重要性降序的比较序列
  cards: Card[]; // 构成该牌力的 5 张（供 UI 高亮）
}

function isFlush5(cards: Card[]): boolean {
  return cards.every((c) => c.suit === cards[0].suit);
}

// 仅对恰好 5 张求值
function eval5(cards: Card[]): HandValue {
  const ranksDesc = cards.map((c) => c.rank).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  for (const r of ranksDesc) counts.set(r, (counts.get(r) ?? 0) + 1);
  // 先按出现次数降序，再按点数降序
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const flush = isFlush5(cards);
  const distinct = [...new Set(ranksDesc)];

  let straight = false;
  let straightTop = 0;
  if (distinct.length === 5) {
    if (distinct[0] - distinct[4] === 4) {
      straight = true;
      straightTop = distinct[0];
    } else if (distinct[0] === 14 && distinct[1] === 5 && distinct[4] === 2) {
      // A-2-3-4-5 轮子顺，A 当作 5 高
      straight = true;
      straightTop = 5;
    }
  }

  if (straight && flush) return { category: 9, tiebreakers: [straightTop], cards };
  if (groups[0][1] === 4) return { category: 8, tiebreakers: [groups[0][0], groups[1][0]], cards };
  if (groups[0][1] === 3 && groups[1][1] === 2)
    return { category: 7, tiebreakers: [groups[0][0], groups[1][0]], cards };
  if (flush) return { category: 6, tiebreakers: ranksDesc, cards };
  if (straight) return { category: 5, tiebreakers: [straightTop], cards };
  if (groups[0][1] === 3) {
    const kick = groups.slice(1).map((g) => g[0]).sort((a, b) => b - a);
    return { category: 4, tiebreakers: [groups[0][0], ...kick], cards };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const hi = Math.max(groups[0][0], groups[1][0]);
    const lo = Math.min(groups[0][0], groups[1][0]);
    return { category: 3, tiebreakers: [hi, lo, groups[2][0]], cards };
  }
  if (groups[0][1] === 2) {
    const kick = groups.slice(1).map((g) => g[0]).sort((a, b) => b - a);
    return { category: 2, tiebreakers: [groups[0][0], ...kick], cards };
  }
  return { category: 1, tiebreakers: ranksDesc, cards };
}

function* combinations<T>(arr: T[], k: number): Generator<T[]> {
  const n = arr.length;
  const idx = Array.from({ length: k }, (_, i) => i);
  while (true) {
    yield idx.map((i) => arr[i]);
    let i = k - 1;
    while (i >= 0 && idx[i] === i + n - k) i--;
    if (i < 0) return;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

export function compareHandValues(a: HandValue, b: HandValue): number {
  if (a.category !== b.category) return a.category - b.category;
  const n = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < n; i++) {
    const x = a.tiebreakers[i] ?? 0;
    const y = b.tiebreakers[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

export function evaluateBest(cards: Card[]): HandValue {
  if (cards.length < 5) throw new Error("评牌至少需要 5 张");
  if (cards.length === 5) return eval5(cards);
  let best: HandValue | null = null;
  for (const combo of combinations(cards, 5)) {
    const v = eval5(combo);
    if (!best || compareHandValues(v, best) > 0) best = v;
  }
  return best as HandValue;
}

// 组成该牌型的“关键牌”，不含踢脚：用于 UI 只高亮真正决定牌型的那几张。
// 例：一对只返回成对的 2 张；两对返回 4 张；顺子/同花/葫芦返回全 5 张。
export function definingCards(hv: HandValue): Card[] {
  const cs = hv.cards;
  switch (hv.category) {
    case 9: // 同花顺
    case 7: // 葫芦
    case 6: // 同花
    case 5: // 顺子
      return cs; // 整手 5 张都是牌型本身
    case 8: // 四条
    case 4: // 三条
    case 2: {
      // 一对
      const r = hv.tiebreakers[0];
      return cs.filter((c) => c.rank === r);
    }
    case 3: {
      // 两对
      const hi = hv.tiebreakers[0];
      const lo = hv.tiebreakers[1];
      return cs.filter((c) => c.rank === hi || c.rank === lo);
    }
    default: {
      // 高牌：只点最大那一张
      const r = hv.tiebreakers[0];
      const top = cs.find((c) => c.rank === r);
      return top ? [top] : [];
    }
  }
}
