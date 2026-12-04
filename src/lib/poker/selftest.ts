// 引擎自测：用 `npx tsx src/lib/poker/selftest.ts` 运行。
// 覆盖：评牌正确性、轮子顺、同花踢脚、7 张取最优、整局筹码守恒、多人边池、AI 自动对打不崩。

import type { Card, Rank, Suit } from "./cards";
import { evaluateBest, compareHandValues, CATEGORY_LABEL } from "./handEval";
import { createTable, startHand, applyAction, potTotal } from "./engine";
import { decideAction } from "./ai";
import type { TableState } from "./types";

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string): void {
  if (cond) {
    pass++;
  } else {
    fail++;
    console.error("  ✗ FAIL:", msg);
  }
}

function c(rank: Rank, suit: Suit): Card {
  return { rank, suit };
}

// ---- 评牌器 ----
const royal = evaluateBest([c(10, "s"), c(11, "s"), c(12, "s"), c(13, "s"), c(14, "s")]);
assert(royal.category === 9 && royal.tiebreakers[0] === 14, "皇家同花顺 = 同花顺(14)");

const wheelSF = evaluateBest([c(14, "h"), c(2, "h"), c(3, "h"), c(4, "h"), c(5, "h")]);
assert(wheelSF.category === 9 && wheelSF.tiebreakers[0] === 5, "轮子同花顺 = 5 高");

const quads = evaluateBest([c(9, "c"), c(9, "d"), c(9, "h"), c(9, "s"), c(2, "c")]);
assert(quads.category === 8, "四条");
assert(compareHandValues(royal, quads) > 0, "同花顺 > 四条");

const fh = evaluateBest([c(3, "c"), c(3, "d"), c(3, "h"), c(6, "s"), c(6, "c")]);
assert(fh.category === 7, "葫芦");

const flush = evaluateBest([c(2, "h"), c(5, "h"), c(9, "h"), c(11, "h"), c(13, "h")]);
assert(flush.category === 6 && flush.tiebreakers[0] === 13, "同花，K 高");

const wheel = evaluateBest([c(14, "h"), c(2, "c"), c(3, "d"), c(4, "s"), c(5, "h")]);
assert(wheel.category === 5 && wheel.tiebreakers[0] === 5, "轮子顺 = 5 高顺子");

const twoPair = evaluateBest([c(10, "c"), c(10, "d"), c(4, "h"), c(4, "s"), c(13, "c")]);
assert(twoPair.category === 3 && twoPair.tiebreakers[0] === 10 && twoPair.tiebreakers[2] === 13, "两对(10,4) K 踢脚");

// 7 张取最优：底牌 A K + 公共 Q J 10 同花
const seven = evaluateBest([
  c(14, "s"), c(13, "s"), c(12, "s"), c(11, "s"), c(10, "s"), c(2, "c"), c(7, "d"),
]);
assert(seven.category === 9 && seven.tiebreakers[0] === 14, "7 张取出皇家同花顺");

// 两手平手（同花高牌相同）
const a = evaluateBest([c(14, "s"), c(13, "d"), c(9, "c"), c(7, "h"), c(5, "s")]);
const b = evaluateBest([c(14, "h"), c(13, "s"), c(9, "d"), c(7, "c"), c(5, "h")]);
assert(compareHandValues(a, b) === 0, "相同高牌应平手");

// ---- 整局模拟：筹码守恒 ----
function autoPlayHand(state: TableState): TableState {
  let s = startHand(state);
  let guard = 0;
  while (s.street !== "handComplete") {
    if (guard++ > 2000) throw new Error("行动循环未收敛（疑似死循环）");
    s = applyAction(s, decideAction(s));
  }
  return s;
}

function runTable(numPlayers: number, hands: number, seed: number): void {
  const players = Array.from({ length: numPlayers }, (_, i) => ({
    id: `p${i}`,
    name: `AI${i}`,
    isAI: true,
  }));
  const stack = 1000;
  const total = numPlayers * stack;
  let s = createTable({ players, smallBlind: 5, bigBlind: 10, startingStack: stack, seed });
  let played = 0;
  for (let h = 0; h < hands; h++) {
    if (s.seats.filter((p) => p.stack > 0).length < 2) break; // 有人破产则停
    s = autoPlayHand(s);
    const sum = s.seats.reduce((acc, p) => acc + p.stack, 0);
    assert(sum === total, `${numPlayers}人桌 第${h + 1}手后筹码守恒 (${sum}/${total})`);
    assert(s.seats.every((p) => p.stack >= 0), `${numPlayers}人桌 无负筹码`);
    played++;
  }
  console.log(`  ${numPlayers} 人桌：模拟 ${played} 手完成`);
}

console.log("评牌与平手判定…");
console.log("整局模拟（筹码守恒 / 边池 / AI 不崩）…");
runTable(2, 60, 12345); // 单挑
runTable(6, 40, 67890); // 多人 + 边池
runTable(9, 30, 24680);

// 抽样打印一手摊牌，肉眼瞄一眼
const demo = autoPlayHand(
  createTable({
    players: [
      { id: "you", name: "你", isAI: true },
      { id: "ai", name: "电脑", isAI: true },
    ],
    smallBlind: 5,
    bigBlind: 10,
    startingStack: 1000,
    seed: 999,
  }),
);
console.log("\n样例牌局日志：");
for (const line of demo.log) console.log("   " + line);
if (demo.result) {
  for (const sd of demo.result.showdown) {
    if (sd.hand) console.log(`   ${sd.id} 牌型：${CATEGORY_LABEL[sd.hand.category]}`);
  }
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exitCode = fail > 0 ? 1 : 0;
