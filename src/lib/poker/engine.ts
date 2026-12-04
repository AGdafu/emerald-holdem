// 德州扑克状态机：纯函数式推进，applyAction 返回新状态。
// 设计成 GameModule 的雏形——同一份引擎将来在服务端做多人权威判定时复用。

import { createDeck, shuffle, makeRng, cardToString } from "./cards";
import { evaluateBest, compareHandValues } from "./handEval";
import type { HandValue } from "./handEval";
import type {
  TableState,
  SeatState,
  PlayerAction,
  PotResult,
  HandResult,
  LegalActions,
} from "./types";

function clone(s: TableState): TableState {
  return structuredClone(s);
}

function canAct(seat: SeatState): boolean {
  return seat.inHand && !seat.folded && !seat.allIn && seat.stack > 0;
}

// 从 from 之后第一个满足 pred 的座位
function nextIndex(s: TableState, from: number, pred: (seat: SeatState) => boolean): number {
  const n = s.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = ((from + k) % n + n) % n;
    if (pred(s.seats[i])) return i;
  }
  return -1;
}

// 下一个仍需行动的座位
function nextToAct(s: TableState, from: number): number {
  const n = s.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = ((from + k) % n + n) % n;
    const seat = s.seats[i];
    if (canAct(seat) && (!seat.actedThisRound || seat.committedRound < s.currentBet)) return i;
  }
  return -1;
}

export function createTable(opts: {
  players: { id: string; name: string; isAI: boolean }[];
  smallBlind: number;
  bigBlind: number;
  startingStack: number;
  seed?: number;
  button?: number;
}): TableState {
  return {
    seats: opts.players.map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      stack: opts.startingStack,
      hole: [],
      committedRound: 0,
      committedTotal: 0,
      folded: false,
      allIn: false,
      actedThisRound: false,
      inHand: false,
    })),
    button: opts.button ?? -1, // startHand 会推进到第一个有筹码的座位
    smallBlind: opts.smallBlind,
    bigBlind: opts.bigBlind,
    street: "handComplete",
    board: [],
    deck: [],
    currentBet: 0,
    minRaise: opts.bigBlind,
    toAct: -1,
    lastAggressor: -1,
    handNumber: 0,
    rngState: opts.seed ?? (Date.now() >>> 0),
    log: [],
    result: null,
  };
}

function postBlind(s: TableState, i: number, amount: number): void {
  const seat = s.seats[i];
  const pay = Math.min(amount, seat.stack);
  seat.stack -= pay;
  seat.committedRound += pay;
  seat.committedTotal += pay;
  if (seat.stack === 0) seat.allIn = true;
  s.log.push(`${seat.name} 下盲注 ${pay}`);
}

export function startHand(state: TableState): TableState {
  const s = clone(state);
  s.result = null;
  s.board = [];
  s.log = [];

  for (const p of s.seats) {
    p.hole = [];
    p.committedRound = 0;
    p.committedTotal = 0;
    p.folded = false;
    p.allIn = false;
    p.actedThisRound = false;
    p.inHand = p.stack > 0;
  }

  const active = s.seats.filter((p) => p.inHand);
  if (active.length < 2) throw new Error("至少需要 2 名有筹码的玩家");

  s.button = nextIndex(s, s.button, (p) => p.inHand);
  s.handNumber += 1;

  const headsUp = active.length === 2;
  let sbIndex: number;
  let bbIndex: number;
  let firstToAct: number;
  if (headsUp) {
    sbIndex = s.button; // 单挑：按钮位下小盲、且翻前先行动
    bbIndex = nextIndex(s, s.button, (p) => p.inHand);
    firstToAct = s.button;
  } else {
    sbIndex = nextIndex(s, s.button, (p) => p.inHand);
    bbIndex = nextIndex(s, sbIndex, (p) => p.inHand);
    firstToAct = nextIndex(s, bbIndex, (p) => p.inHand);
  }

  const rng = makeRng(s.rngState);
  s.deck = shuffle(createDeck(), rng);
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;

  // 从按钮左侧第一位起，逐位发 2 张
  let deal = nextIndex(s, s.button, (p) => p.inHand);
  for (let round = 0; round < 2; round++) {
    for (let k = 0; k < active.length; k++) {
      s.seats[deal].hole.push(s.deck.pop() as never);
      deal = nextIndex(s, deal, (p) => p.inHand);
    }
  }

  postBlind(s, sbIndex, s.smallBlind);
  postBlind(s, bbIndex, s.bigBlind);
  s.currentBet = Math.max(...s.seats.map((p) => p.committedRound));
  s.minRaise = s.bigBlind;
  for (const p of s.seats) p.actedThisRound = false; // 盲注不算“已行动”，让盲注位仍有选择权

  s.street = "preflop";
  s.lastAggressor = bbIndex;
  s.toAct = nextToAct(s, ((firstToAct - 1) % s.seats.length + s.seats.length) % s.seats.length);
  s.log.push(`手 #${s.handNumber} 开始，按钮在 ${s.seats[s.button].name}`);
  return s;
}

export function legalActions(s: TableState): LegalActions {
  const i = s.toAct;
  const seat = s.seats[i];
  const toCall = Math.max(0, s.currentBet - seat.committedRound);
  const maxTo = seat.committedRound + seat.stack;

  const canCheck = toCall === 0;
  const canCall = toCall > 0 && seat.stack > 0;
  const callAmount = Math.min(toCall, seat.stack);

  const canBet = s.currentBet === 0 && seat.stack > 0;
  const betMin = Math.min(maxTo, s.bigBlind);
  const betMax = maxTo;

  const canRaise = s.currentBet > 0 && seat.stack > toCall;
  const raiseMin = Math.min(maxTo, s.currentBet + s.minRaise);
  const raiseMax = maxTo;

  return {
    toAct: i,
    toCall,
    canFold: true,
    canCheck,
    canCall,
    callAmount,
    canBet,
    betMin,
    betMax,
    canRaise,
    raiseMin,
    raiseMax,
  };
}

function commitChips(seat: SeatState, pay: number): void {
  seat.stack -= pay;
  seat.committedRound += pay;
  seat.committedTotal += pay;
  if (seat.stack === 0) seat.allIn = true;
}

export function applyAction(state: TableState, action: PlayerAction): TableState {
  const s = clone(state);
  if (s.street === "showdown" || s.street === "handComplete") throw new Error("本手已结束");
  const i = s.toAct;
  if (i < 0) throw new Error("当前无人可行动");
  const seat = s.seats[i];
  const toCall = Math.max(0, s.currentBet - seat.committedRound);

  switch (action.type) {
    case "fold":
      seat.folded = true;
      seat.actedThisRound = true;
      s.log.push(`${seat.name} 弃牌`);
      break;
    case "check":
      if (toCall !== 0) throw new Error("面对下注不能过牌");
      seat.actedThisRound = true;
      s.log.push(`${seat.name} 过牌`);
      break;
    case "call": {
      const pay = Math.min(toCall, seat.stack);
      commitChips(seat, pay);
      seat.actedThisRound = true;
      s.log.push(`${seat.name} 跟注 ${pay}${seat.allIn ? "（全下）" : ""}`);
      break;
    }
    case "bet":
    case "raise":
    case "allin": {
      const maxTo = seat.committedRound + seat.stack;
      let to = action.type === "allin" ? maxTo : action.to;
      if (to > maxTo) to = maxTo;
      const pay = to - seat.committedRound;
      if (pay <= 0) throw new Error("下注额无效");
      if (to <= s.currentBet && to < maxTo) throw new Error("加注必须超过当前注");
      commitChips(seat, pay);
      if (to > s.currentBet) {
        const increment = to - s.currentBet;
        s.currentBet = to;
        s.minRaise = Math.max(increment, s.bigBlind);
        s.lastAggressor = i;
        // 有人加注，其余可行动者需重新表态
        // 注：短码全下不足一个最小加注时不应重开加注权，这是 v1 简化，单挑场景无影响，多人里程碑再补。
        for (const p of s.seats) if (p !== seat && canAct(p)) p.actedThisRound = false;
        s.log.push(`${seat.name} ${action.type === "bet" ? "下注" : "加注至"} ${to}${seat.allIn ? "（全下）" : ""}`);
      } else {
        s.log.push(`${seat.name} 全下 ${pay}`);
      }
      seat.actedThisRound = true;
      break;
    }
  }

  return advance(s);
}

function roundComplete(s: TableState): boolean {
  for (const p of s.seats) {
    if (!canAct(p)) continue;
    if (!p.actedThisRound || p.committedRound < s.currentBet) return false;
  }
  return true;
}

function dealNextStreet(s: TableState): void {
  if (s.street === "preflop") {
    s.board.push(s.deck.pop() as never, s.deck.pop() as never, s.deck.pop() as never);
    s.street = "flop";
    s.log.push(`翻牌: ${s.board.slice(0, 3).map(cardToString).join(" ")}`);
  } else if (s.street === "flop") {
    s.board.push(s.deck.pop() as never);
    s.street = "turn";
    s.log.push(`转牌: ${cardToString(s.board[3])}`);
  } else if (s.street === "turn") {
    s.board.push(s.deck.pop() as never);
    s.street = "river";
    s.log.push(`河牌: ${cardToString(s.board[4])}`);
  }
}

function liveSeats(s: TableState): SeatState[] {
  return s.seats.filter((p) => p.inHand && !p.folded);
}

function advance(s: TableState): TableState {
  if (liveSeats(s).length <= 1) return settle(s);
  if (roundComplete(s)) return endStreet(s);
  const next = nextToAct(s, s.toAct);
  if (next === -1) return endStreet(s);
  s.toAct = next;
  return s;
}

function endStreet(s: TableState): TableState {
  for (const p of s.seats) {
    p.committedRound = 0;
    p.actedThisRound = false;
  }
  s.currentBet = 0;
  s.minRaise = s.bigBlind;

  if (s.street === "river") return settle(s);

  dealNextStreet(s);

  // 跑马：若仅剩 ≤1 人能行动但仍有 ≥2 人未弃牌，发完剩余公共牌直接摊牌
  // 用 board.length < 5（牌面未发满）作循环条件：等价于「还没到河牌」，又能避开 TS
  // 在第 298 行 `=== "river"` 提前返回后对 s.street 的窄化误报。
  while (
    s.board.length < 5 &&
    s.seats.filter((p) => canAct(p)).length <= 1 &&
    liveSeats(s).length >= 2
  ) {
    dealNextStreet(s);
  }
  if (s.seats.filter((p) => canAct(p)).length <= 1 && liveSeats(s).length >= 2) {
    return settle(s);
  }

  const next = nextToAct(s, s.button);
  if (next === -1) return settle(s);
  s.toAct = next;
  return s;
}

function nameOf(s: TableState, id: string): string {
  return s.seats.find((p) => p.id === id)?.name ?? id;
}

function winnersInSeatOrder(s: TableState, winners: string[]): string[] {
  const n = s.seats.length;
  const res: string[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (s.button + k) % n;
    if (winners.includes(s.seats[i].id)) res.push(s.seats[i].id);
  }
  return res;
}

function distribute(
  s: TableState,
  amount: number,
  winners: string[],
  payouts: Record<string, number>,
): void {
  const base = Math.floor(amount / winners.length);
  let remainder = amount - base * winners.length;
  for (const id of winners) payouts[id] += base;
  // 零头从按钮左侧第一位赢家起逐枚分配
  const order = winnersInSeatOrder(s, winners);
  let k = 0;
  while (remainder > 0 && order.length > 0) {
    payouts[order[k % order.length]] += 1;
    remainder--;
    k++;
  }
}

function settle(s: TableState): TableState {
  // 按各座位 committedTotal 分层建（边）池
  const commit = new Map<string, number>();
  for (const p of s.seats) commit.set(p.id, p.committedTotal);

  const pots: { amount: number; eligible: string[] }[] = [];
  while (true) {
    const positive = s.seats.filter((p) => (commit.get(p.id) ?? 0) > 0);
    if (positive.length === 0) break;
    const min = Math.min(...positive.map((p) => commit.get(p.id) as number));
    let amount = 0;
    for (const p of positive) {
      commit.set(p.id, (commit.get(p.id) as number) - min);
      amount += min;
    }
    const eligible = positive.filter((p) => !p.folded).map((p) => p.id);
    if (eligible.length > 0) {
      pots.push({ amount, eligible });
    } else if (pots.length > 0) {
      pots[pots.length - 1].amount += amount; // 全弃牌层的死筹归上一池（极少见）
    }
  }

  const live = liveSeats(s);
  const payouts: Record<string, number> = {};
  for (const p of s.seats) payouts[p.id] = 0;

  const handById = new Map<string, HandValue>();
  const showdown: { id: string; hand: HandValue | null }[] = [];
  if (live.length > 1) {
    for (const p of live) {
      const hv = evaluateBest(p.hole.concat(s.board));
      handById.set(p.id, hv);
      showdown.push({ id: p.id, hand: hv });
    }
  } else if (live.length === 1) {
    showdown.push({ id: live[0].id, hand: null });
  }

  const potResults: PotResult[] = [];
  for (const pot of pots) {
    const contenders = pot.eligible.filter((id) => live.some((p) => p.id === id));
    let winners: string[];
    if (live.length <= 1) {
      winners = live.map((p) => p.id);
    } else if (contenders.length === 0) {
      winners = live.map((p) => p.id);
    } else {
      let best: HandValue | null = null;
      winners = [];
      for (const id of contenders) {
        const hv = handById.get(id) as HandValue;
        const cmp = best ? compareHandValues(hv, best) : 1;
        if (cmp > 0) {
          best = hv;
          winners = [id];
        } else if (cmp === 0) {
          winners.push(id);
        }
      }
    }
    distribute(s, pot.amount, winners, payouts);
    potResults.push({ amount: pot.amount, winners });
  }

  for (const p of s.seats) p.stack += payouts[p.id];

  s.result = { pots: potResults, showdown, payouts };
  s.street = "handComplete";
  s.toAct = -1;
  for (const pr of potResults) {
    s.log.push(`底池 ${pr.amount} → ${pr.winners.map((id) => nameOf(s, id)).join(", ")}`);
  }
  return s;
}

export function potTotal(s: TableState): number {
  return s.seats.reduce((a, p) => a + p.committedTotal, 0);
}
