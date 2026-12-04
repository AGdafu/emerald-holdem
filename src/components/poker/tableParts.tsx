"use client";

// 共享的扑克牌桌外观件：从人机版 PokerTable 抽出的纯展示组件，
// 供「联机对战」页面复用，使双人对战与人机对战视觉一致。
// 注意:人机版 PokerTable.tsx 保留自有副本、未被改动,避免动到已验证的好版本。

import type { ReactNode } from "react";
import type { Card } from "@/lib/poker/cards";
import type { LegalActions } from "@/lib/poker/types";
import CardView from "./CardView";

import { CHIP_IMAGE, type ChipSkin, type CardSkin } from "./skins";

// 氛围层:顶部金色聚光 + 台面暖反光 + 柔和深绿暗角(放在根容器内,绝对定位铺满)
export function FeltAmbience() {
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(58% 40% at 50% -2%, rgba(255,214,140,0.16), transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(85% 65% at 50% 44%, rgba(70,190,140,0.12), transparent 72%)" }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: "inset 0 0 240px 80px rgba(6,28,20,0.5)" }}
      />
    </>
  );
}

// 软包皮革围栏 + 金线 + 毛毡台面的牌桌框。children = 居中底池/公共牌 + 各座位(由调用方绝对定位)。
export function TableFelt({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-0 w-full max-w-5xl flex-1 items-center justify-center">
      <div className="relative aspect-[3/4] h-full max-h-full max-w-full sm:aspect-[16/10]">
        {/* 外圈:软包皮革围栏(皮质渐变 + 顶部高光 + 内沿软包明暗 + 外缘金线) */}
        <div
          className="pk-table-rail absolute inset-0 rounded-full"
          style={{ boxShadow: "0 34px 90px rgba(0,0,0,0.75)" }}
        />
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ background: "radial-gradient(72% 46% at 50% 3%, rgba(228,184,122,0.30), transparent 60%)" }}
        />
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ boxShadow: "inset 0 2px 3px rgba(255,228,186,0.20), inset 0 -12px 24px rgba(0,0,0,0.55)" }}
        />
        <div className="absolute inset-0 rounded-full ring-2 ring-amber-300/40" />
        {/* 毛毡台面 */}
        <div
          className="pk-table-felt absolute inset-5 overflow-hidden rounded-full sm:inset-7"
        >
          <div className="pointer-events-none absolute inset-[8%] rounded-full border border-amber-100/15" />
        </div>
        {/* 金色滚边:贴着台面外沿的描金 */}
        <div
          className="pointer-events-none absolute inset-5 rounded-full sm:inset-7"
          style={{ boxShadow: "0 0 0 2px rgba(252,211,77,0.55), 0 0 12px rgba(252,211,77,0.28)" }}
        />
        {children}
      </div>
    </div>
  );
}

// 归一化的座位数据(本地状态 / 服务端快照都能映射进来)
export interface PodSeat {
  name: string;
  stack: number;
  hole: (Card | null)[]; // null = 暗置(牌背);空数组 = 尚未发牌
  committedRound: number;
  folded: boolean;
  allIn: boolean;
  isAI?: boolean;
}

// 一个座位单元:名牌 + 手牌 + 本轮下注,按位置编排朝向
export function SeatPod({
  seat,
  isHero,
  cardSkin,
  chipSkin,
  handCards,
  active,
  isDealer,
}: {
  seat: PodSeat;
  cardSkin: CardSkin;
  chipSkin: ChipSkin;
  handCards?: ReactNode;
  isHero: boolean;
  active: boolean;
  isDealer: boolean;
}) {
  const size = isHero ? "lg" : "sm";
  const hole = (
    <div className="flex gap-1">
      {handCards ?? (seat.hole.length === 0 ? (
        <>
          <CardView hidden size={size} skin={cardSkin} />
          <CardView hidden size={size} skin={cardSkin} />
        </>
      ) : (
        seat.hole.map((c, i) =>
          c ? (
            <CardView key={i} card={c} size={size} skin={cardSkin} dim={seat.folded} deal delayMs={i * 70} />
          ) : (
            <CardView key={i} hidden size={size} skin={cardSkin} />
          ),
        )
      ))}
    </div>
  );
  const chips = <ChipStack skin={chipSkin} amount={seat.committedRound} />;
  const plate = <Plate chipSkin={chipSkin} seat={seat} active={active} isDealer={isDealer} />;

  // 你:下注在上(朝底池)、大手牌、名牌在下;对手:名牌在上、手牌、下注在下
  return isHero ? (
    <div className="flex flex-col items-center gap-1.5">
      {chips}
      {hole}
      {plate}
    </div>
  ) : (
    <div className="flex flex-col items-center gap-1">
      {plate}
      {hole}
      {chips}
    </div>
  );
}

// 坐在围栏上的名牌:圆头像 + 名字 + 筹码
function Plate({ seat, active, isDealer, chipSkin }: { chipSkin: ChipSkin; seat: PodSeat; active: boolean; isDealer: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 bg-zinc-700 text-lg shadow-md ${
          active ? "border-amber-300 shadow-amber-400/40" : "border-zinc-300/70"
        } ${seat.folded ? "opacity-50" : ""}`}
      >
        {seat.isAI ? "🤖" : "🙂"}
      </div>
      <div
        className={`rounded-md px-2.5 py-1 text-center leading-tight shadow-md ${
          active ? "bg-amber-400 text-zinc-900" : "bg-zinc-800/95 text-zinc-100"
        }`}
      >
        <div className="flex items-center justify-center gap-1 text-[11px] font-medium">
          {seat.name}
          {isDealer ? (
            <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-white text-[9px] font-bold text-zinc-900">
              D
            </span>
          ) : null}
        </div>
        <div className="flex items-center justify-center gap-1 text-sm font-bold tabular-nums">
          <img src={CHIP_IMAGE[chipSkin]} alt="" width={16} height={16} />
          {seat.stack}
        </div>
        {seat.folded ? (
          <div className="text-[10px] font-medium text-zinc-400">已弃牌</div>
        ) : seat.allIn ? (
          <div className="text-[10px] font-medium text-rose-400">全下</div>
        ) : null}
      </div>
    </div>
  );
}

function ChipStack({amount,skin}: {amount:number;skin:ChipSkin}) {
  if (!amount) return null;
  return <div className="pk-pop flex items-center gap-1 rounded bg-black/45 px-2 py-1 text-xs tabular-nums">
    <img src={CHIP_IMAGE[skin]} alt="" width={18} height={18} />{amount}
  </div>;
}

// 操作台:弃牌 / 过牌·跟注 / 下注·加注(滑杆 + 快捷预设)/ 全下
export function ActionBar({
  la,
  betTo,
  setBetTo,
  pot,
  currentBet,
  onFold,
  onCheck,
  onCall,
  onBet,
  onAllIn,
}: {
  la: LegalActions;
  betTo: number;
  setBetTo: (n: number) => void;
  pot: number;
  currentBet: number;
  onFold: () => void;
  onCheck: () => void;
  onCall: () => void;
  onBet: () => void;
  onAllIn: () => void;
}) {
  const canSlide = la.canBet || la.canRaise;
  const min = la.canBet ? la.betMin : la.raiseMin;
  const max = la.canBet ? la.betMax : la.raiseMax;
  const base = la.canBet ? 0 : currentBet;
  const clampBet = (v: number) => Math.max(min, Math.min(max, Math.round(v)));
  const presets = canSlide
    ? [
        { label: "最小", to: min },
        { label: "½池", to: clampBet(base + 0.5 * pot) },
        { label: "底池", to: clampBet(base + pot) },
      ]
    : [];

  const btnBase =
    "rounded-xl px-5 py-2.5 text-sm font-bold tracking-wide ring-1 transition-all duration-100 active:translate-y-[2px]";
  const raised = "pk-key";

  return (
    <div
      className="flex flex-col gap-3 rounded-2xl pk-console-panel p-4 ring-1 ring-white/10"
      style={{ boxShadow: "0 -6px 24px rgba(0,0,0,0.45)" }}
    >
      <div className="flex flex-wrap gap-2.5">
        {la.canFold ? (
          <button
            onClick={onFold}
            className={`${btnBase} ${raised} bg-gradient-to-b from-zinc-500 to-zinc-700 text-zinc-100 ring-white/10 hover:from-zinc-400 hover:to-zinc-600`}
          >
            弃牌
          </button>
        ) : null}
        {la.canCheck ? (
          <button
            onClick={onCheck}
            className={`${btnBase} ${raised} bg-gradient-to-b from-sky-400 to-blue-600 text-white ring-white/20 hover:from-sky-300 hover:to-blue-500`}
          >
            过牌
          </button>
        ) : la.canCall ? (
          <button
            onClick={onCall}
            className={`${btnBase} ${raised} bg-gradient-to-b from-sky-400 to-blue-600 text-white ring-white/20 hover:from-sky-300 hover:to-blue-500`}
          >
            跟注 {la.callAmount}
          </button>
        ) : null}
        {canSlide ? (
          <button
            onClick={onBet}
            className={`${btnBase} ${raised} bg-gradient-to-b from-emerald-400 to-green-600 text-white ring-white/20 hover:from-emerald-300 hover:to-green-500`}
          >
            {la.canBet ? "下注" : "加注至"} {betTo}
          </button>
        ) : null}
        <button
          onClick={onAllIn}
          className={`${btnBase} pk-key-allin ml-auto bg-gradient-to-b from-rose-400 to-red-600 text-white ring-white/25 hover:from-rose-300 hover:to-red-500`}
        >
          全下
        </button>
      </div>
      {canSlide && max > min ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-500">快捷</span>
            {presets.map((p) => (
              <button
                key={p.label}
                onClick={() => setBetTo(p.to)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  betTo === p.to ? "bg-emerald-600 text-white" : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={min}
              max={max}
              value={betTo}
              onChange={(e) => setBetTo(Number(e.target.value))}
              className="flex-1 pk-console-range"
            />
            <span className="w-16 text-right text-sm tabular-nums">{betTo}</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
