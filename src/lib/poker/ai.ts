// 规则启发式 AI：蒙特卡洛估算当前胜率，结合人数、成牌、底池赔率与少量随机性决策。
// 目标是“好玩、像人”，不是 GTO 最优。

import { createDeck, cardCode } from "./cards";
import type { Card } from "./cards";
import { evaluateBest, compareHandValues } from "./handEval";
import { legalActions } from "./engine";
import { levels, type Difficulty } from "./difficulty";
import type { TableState, PlayerAction } from "./types";

function remainingDeck(known: Card[]): Card[] {
  const used = new Set(known.map(cardCode));
  return createDeck().filter((c) => !used.has(cardCode(c)));
}

function shuffleInPlace(a: Card[]): void {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
}

// 估算 hole 在当前 board 下对 numOpp 个随机对手的底池份额。
function estimateEquity(hole: Card[], board: Card[], numOpp: number, iters: number, weightBettor: boolean): number {
  if (numOpp <= 0) return 1;
  let score = 0;
  let totalWeight = 0;
  const need = 5 - board.length;
  const available = remainingDeck([...hole, ...board]);
  for (let it = 0; it < iters; it++) {
    const deck = available.slice();
    shuffleInPlace(deck);
    let idx = 0;
    const fullBoard = board.concat(deck.slice(idx, idx + need));
    idx += need;
    const my = evaluateBest(hole.concat(fullBoard));
    let lose = false;
    let weight = 1;
    let tiedPlayers = 1;
    for (let o = 0; o < numOpp; o++) {
      const oh = [deck[idx++], deck[idx++]];
      // One simulated opponent represents the bettor. Weight only information available on this street.
      if (weightBettor && o === 0) {
        if (board.length === 0) {
          if (oh[0].rank === oh[1].rank || Math.min(oh[0].rank, oh[1].rank) >= 10) weight = 4;
        } else {
          const paired = oh.some(card => board.some(publicCard => publicCard.rank === card.rank));
          if (paired || evaluateBest(oh.concat(board)).category >= 3) weight = 3;
        }
      }
      const cmp = compareHandValues(evaluateBest(oh.concat(fullBoard)), my);
      if (cmp > 0) {
        lose = true;
        break;
      } else if (cmp === 0) tiedPlayers++;
    }
    score += lose ? 0 : weight / tiedPlayers;
    totalWeight += weight;
  }
  return score / totalWeight;
}

export function decideAction(s: TableState, difficulty: Difficulty = "intermediate"): PlayerAction {
  const la = legalActions(s);
  const seat = s.seats[la.toAct];
  const numOpp = s.seats.filter((p) => p.inHand && !p.folded && p !== seat).length;
  const board = s.board;
  const profile = levels[difficulty];
  const positional = difficulty === "advanced" || difficulty === "nightmare";
  const lastToAct = positional && board.length > 0 && s.seats.every(p =>
    p === seat || !p.inHand || p.folded || p.allIn || p.actedThisRound);
  const weightBettor = difficulty === "nightmare" && la.toCall >= 2 * s.bigBlind;
  const eq = estimateEquity(seat.hole, board, numOpp, profile.samples, weightBettor);
  const pot = s.seats.reduce((a, p) => a + p.committedTotal, 0);
  const r = Math.random();
  const shortStack = seat.stack <= s.bigBlind * 2;
  const fairShare = 1 / (numOpp + 1);
  const premium = eq >= 0.84;
  const [first, second] = seat.hole;
  const high = Math.max(first.rank, second.rank);
  const low = Math.min(first.rank, second.rank);
  const preflopStrong = eq >= fairShare + 0.1 && (first.rank === second.rank && high >= 9 || high === 14 && low >= 11 || first.suit === second.suit && high >= 12 && low >= 10);
  const made = board.length >= 3 ? evaluateBest(seat.hole.concat(board)).category : 1;
  const connectsToBoard = first.rank === second.rank || seat.hole.some((card) => board.some((community) => community.rank === card.rank));
  const valueThreshold = Math.max(0.44, fairShare + (lastToAct ? 0.08 : 0.13));
  const strong = board.length === 0 ? preflopStrong : eq >= valueThreshold && (made >= 3 || connectsToBoard);
  const medium = board.length >= 3 && eq >= Math.max(0.38, fairShare + 0.06) && (made >= 3 || connectsToBoard);
  const safeMax = seat.committedRound + Math.max(0, seat.stack - s.bigBlind);

  const roundToBB = (x: number) => Math.max(s.bigBlind, Math.round(x / s.bigBlind) * s.bigBlind);
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  // 已投入的盲注与主动下注分开看。对手再加注时，随机底牌的胜率会高估边缘牌。
  const forcedBet = board.length === 0 && s.currentBet <= s.bigBlind;
  const facingRaise = !forcedBet && seat.committedRound > (board.length === 0 ? s.bigBlind : 0);
  const headsUpPressure = difficulty === "nightmare" && numOpp === 1;
  const openThreshold = headsUpPressure ? fairShare - 0.025 : fairShare + 0.075;
  const valueSize = positional && eq >= 0.74 ? (eq >= 0.86 ? 1 : 0.75) : 0.48;
  const premiumShove = premium && r < 0.025 && (!headsUpPressure || seat.stack <= 2 * pot);

  // 极少数单挑局面用全下诈唬，避免全下直接暴露强牌。
  if (numOpp === 1 && !shortStack && eq < 0.35 && r < 0.0002 && (la.canBet || la.canRaise)) {
    return { type: "allin" };
  }

  if (la.toCall === 0) {
    if (positional && forcedBet && la.canRaise && eq > openThreshold + 0.015 && safeMax >= la.raiseMin && r < profile.valueBet) {
      return { type: "raise", to: clamp(roundToBB(s.currentBet + pot), la.raiseMin, safeMax) };
    }
    if (la.canRaise && strong && safeMax >= la.raiseMin && r < profile.raise) {
      return { type: "raise", to: clamp(roundToBB(s.currentBet + 0.6 * pot), la.raiseMin, safeMax) };
    }
    // 可过牌或下注
    if (la.canBet) {
      if (premiumShove || (shortStack && strong && r < 0.3)) return { type: "allin" };
      if (safeMax >= la.betMin) {
        if (strong && r < profile.valueBet) return { type: "bet", to: clamp(roundToBB(valueSize * pot), la.betMin, safeMax) };
        if (medium && r < (lastToAct ? 0.55 : 0.3)) return { type: "bet", to: clamp(roundToBB(0.32 * pot), la.betMin, safeMax) };
        // 后位被过牌，有一定摊牌胜率时，用小注争取直接收池。
        if (headsUpPressure && lastToAct && eq >= 0.32 && r < (board.length < 5 ? 0.42 : 0.16)) {
          return { type: "bet", to: clamp(roundToBB(0.36 * pot), la.betMin, safeMax) };
        }
        if (eq < fairShare + 0.03 && r < (numOpp <= 2 ? 0.012 : 0.002)) return { type: "bet", to: la.betMin };
      }
    }
    return { type: "check" };
  }

  // 面对下注
  const callOdds = la.callAmount / (pot + la.callAmount);
  if (positional && !forcedBet) {
    const potBeforeBet = Math.max(s.bigBlind, pot - la.toCall);
    const pressure = Math.min(1, la.toCall / potBeforeBet);
    // 单挑下，跟主动大注要比跟小注更强。多人牌局保留底池赔率的下限。
    const required = board.length === 0
      ? fairShare - 0.03 + pressure * 0.09
      : fairShare - 0.09 + pressure * 0.17;
    const rangeDiscount = weightBettor ? 0.10 : 0;
    const commitment = la.callAmount === seat.stack && !shortStack ? 0.12 : 0;
    if (eq < Math.max(callOdds + 0.025, required + (facingRaise ? 0.13 : 0) + commitment - rangeDiscount)) return { type: "fold" };
  }
  if (la.callAmount >= seat.stack && !shortStack && !premium && !(positional && eq > callOdds + 0.16)) return { type: "fold" };
  if (premiumShove || (shortStack && strong && r < 0.25)) return { type: "allin" };
  const valueRaise = positional
    ? (forcedBet ? eq >= openThreshold : strong && eq >= Math.max(fairShare + 0.23, facingRaise ? 0.87 : 0.74))
    : strong;
  if (la.canRaise && safeMax >= la.raiseMin && valueRaise && eq > callOdds + 0.18 && r < (positional && forcedBet ? profile.valueBet : profile.raise)) {
    const fraction = positional ? (forcedBet ? 1.25 : valueSize) : 0.5;
    return { type: "raise", to: clamp(roundToBB(s.currentBet + fraction * pot), la.raiseMin, safeMax) };
  }
  if (difficulty === "beginner" && la.callAmount <= s.bigBlind && r < 0.65) return { type: "call" };
  const margin = positional ? (lastToAct || s.street === "river" ? 0.015 : 0.045) : (board.length === 0 ? 0.05 : 0.09);
  if (eq >= callOdds + margin) return { type: "call" };
  if (eq > callOdds * 0.85 && r < 0.12) return { type: "call" };
  return { type: "fold" };
}
