"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { Card } from "@/lib/poker/cards";
import CardView from "./CardView";
import { sound } from "./sound";

// 例牌：从大到小排列，配一句人话说明。皇家同花顺单列为同花顺的最强特例。
const RANKINGS: { name: string; en: string; desc: string; cards: Card[] }[] = [
  {
    name: "皇家同花顺",
    en: "Royal Flush",
    desc: "同一花色的 10-J-Q-K-A，扑克里最大的牌，可遇不可求。",
    cards: [{ rank: 14, suit: "s" }, { rank: 13, suit: "s" }, { rank: 12, suit: "s" }, { rank: 11, suit: "s" }, { rank: 10, suit: "s" }],
  },
  {
    name: "同花顺",
    en: "Straight Flush",
    desc: "同一花色且点数相连的 5 张，例如红心 5-6-7-8-9。",
    cards: [{ rank: 9, suit: "h" }, { rank: 8, suit: "h" }, { rank: 7, suit: "h" }, { rank: 6, suit: "h" }, { rank: 5, suit: "h" }],
  },
  {
    name: "四条",
    en: "Four of a Kind",
    desc: "四张点数相同 + 任意一张，例如四个 K。",
    cards: [{ rank: 13, suit: "s" }, { rank: 13, suit: "h" }, { rank: 13, suit: "d" }, { rank: 13, suit: "c" }, { rank: 4, suit: "s" }],
  },
  {
    name: "葫芦",
    en: "Full House",
    desc: "三条 + 一对，例如三个 Q 加两个 J。比的是三条大小。",
    cards: [{ rank: 12, suit: "s" }, { rank: 12, suit: "h" }, { rank: 12, suit: "d" }, { rank: 11, suit: "s" }, { rank: 11, suit: "h" }],
  },
  {
    name: "同花",
    en: "Flush",
    desc: "五张同花色但点数不连，例如五张黑桃。比最大的牌。",
    cards: [{ rank: 14, suit: "s" }, { rank: 11, suit: "s" }, { rank: 8, suit: "s" }, { rank: 5, suit: "s" }, { rank: 2, suit: "s" }],
  },
  {
    name: "顺子",
    en: "Straight",
    desc: "五张点数相连但花色不同，例如 6-7-8-9-10。",
    cards: [{ rank: 10, suit: "c" }, { rank: 9, suit: "d" }, { rank: 8, suit: "h" }, { rank: 7, suit: "s" }, { rank: 6, suit: "d" }],
  },
  {
    name: "三条",
    en: "Three of a Kind",
    desc: "三张点数相同 + 两张杂牌，例如三个 8。",
    cards: [{ rank: 8, suit: "s" }, { rank: 8, suit: "h" }, { rank: 8, suit: "d" }, { rank: 13, suit: "c" }, { rank: 4, suit: "s" }],
  },
  {
    name: "两对",
    en: "Two Pair",
    desc: "两个对子 + 一张杂牌，例如一对 A 加一对 9。",
    cards: [{ rank: 14, suit: "s" }, { rank: 14, suit: "h" }, { rank: 9, suit: "d" }, { rank: 9, suit: "c" }, { rank: 5, suit: "s" }],
  },
  {
    name: "一对",
    en: "One Pair",
    desc: "两张点数相同 + 三张杂牌，例如一对 10。",
    cards: [{ rank: 10, suit: "s" }, { rank: 10, suit: "h" }, { rank: 14, suit: "d" }, { rank: 7, suit: "c" }, { rank: 3, suit: "s" }],
  },
  {
    name: "高牌",
    en: "High Card",
    desc: "啥都没凑成，只比最大的单张，例如 A 高。最小的牌型。",
    cards: [{ rank: 14, suit: "s" }, { rank: 13, suit: "h" }, { rank: 11, suit: "d" }, { rank: 8, suit: "c" }, { rank: 4, suit: "s" }],
  },
];

export default function HandGuide() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* 工具入口位于顶栏，避开牌桌和操作区 */}
      <button
        onClick={() => {
          sound.click();
          setOpen((o) => !o);
        }}
        aria-label="查看牌型大小"
        className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          open
            ? "border-white/30 bg-[#36584b] text-white"
            : "border-white/15 bg-[#172720] text-zinc-200 hover:bg-[#284236]"
        }`}
      >
        <span className="grid h-4 w-4 place-items-center rounded-full border border-white/20 text-[10px]">?</span>
        牌型大小
      </button>

      {open ? createPortal(
        // 悬浮小窗停靠在入口下方
        <div
          className="pk-rise fixed right-3 top-14 z-50 flex max-h-[66vh] w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-white/15 bg-zinc-900/95 backdrop-blur-md sm:right-5 sm:w-[21rem]"
          style={{ boxShadow: "0 22px 60px rgba(0,0,0,0.6)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-amber-500/15 to-transparent px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-amber-400 text-[11px] font-bold text-zinc-900">
                ♠
              </span>
              <div className="leading-tight">
                <h2 className="text-sm font-bold text-amber-300">牌型大小</h2>
                <p className="text-[10px] text-zinc-500">从大到小，越靠上越值钱</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="关闭"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-sm text-zinc-300 hover:bg-white/20"
            >
              ✕
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-1">
            {RANKINGS.map((r, i) => (
              <div key={r.en} className="flex items-start gap-2 border-b border-white/5 py-2 last:border-0">
                <div className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-amber-400/15 text-[11px] font-bold text-amber-300">
                  {i + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[13px] font-semibold text-zinc-100">{r.name}</span>
                    <span className="text-[9px] uppercase tracking-wide text-zinc-500">{r.en}</span>
                  </div>
                  <div className="mt-1 flex gap-0.5">
                    {r.cards.map((c, j) => (
                      <CardView key={j} card={c} size="sm" />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-zinc-400">{r.desc}</p>
                </div>
              </div>
            ))}
            <p className="px-1 py-2 text-center text-[10px] leading-relaxed text-zinc-500">
              同牌型再比关键牌点数（A 最大、2 最小）。手牌 + 5 张公共牌里凑出最大的 5 张。
            </p>
          </div>
        </div>
      , document.body) : null}
    </>
  );
}
