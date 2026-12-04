// 牌桌状态机的数据类型。全部为可序列化的纯数据，便于在 React 状态与网络间传输。

import type { Card } from "./cards";
import type { HandValue } from "./handEval";

export type Street =
  | "preflop"
  | "flop"
  | "turn"
  | "river"
  | "showdown"
  | "handComplete";

export interface SeatState {
  id: string;
  name: string;
  isAI: boolean;
  stack: number; // 座位后手筹码
  hole: Card[]; // 底牌（UI 层决定是否对他人隐藏）
  committedRound: number; // 本轮已投入
  committedTotal: number; // 本手累计投入（用于建边池）
  folded: boolean;
  allIn: boolean;
  actedThisRound: boolean;
  inHand: boolean; // 本手是否参与（发牌前 stack>0）
}

export type PlayerAction =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  | { type: "bet"; to: number } // to = 本轮想达到的总投入
  | { type: "raise"; to: number }
  | { type: "allin" };

export interface PotResult {
  amount: number;
  winners: string[];
}

export interface ShowdownEntry {
  id: string;
  hand: HandValue | null; // 仅一人未弃牌时为 null（无需亮牌）
}

export interface HandResult {
  pots: PotResult[];
  showdown: ShowdownEntry[];
  payouts: Record<string, number>; // id -> 本手赢得筹码（毛）
}

export interface TableState {
  seats: SeatState[];
  button: number;
  smallBlind: number;
  bigBlind: number;
  street: Street;
  board: Card[];
  deck: Card[];
  currentBet: number; // 本轮最高 committedRound
  minRaise: number; // 最小加注增量
  toAct: number; // 当前行动座位下标，-1 表示无人
  lastAggressor: number;
  handNumber: number;
  rngState: number;
  log: string[];
  result: HandResult | null;
}

export interface LegalActions {
  toAct: number;
  toCall: number;
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canBet: boolean;
  betMin: number;
  betMax: number;
  canRaise: boolean;
  raiseMin: number;
  raiseMax: number;
}
