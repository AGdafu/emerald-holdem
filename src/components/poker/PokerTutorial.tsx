"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import type { Card } from "@/lib/poker/cards";
import CardView from "./CardView";
import { CHIP_IMAGE, TABLE_SKINS } from "./skins";

const HERO: Card[] = [{ rank: 14, suit: "s" }, { rank: 13, suit: "s" }];
const RIVAL: Card[] = [{ rank: 14, suit: "d" }, { rank: 12, suit: "c" }];
const BOARD: Card[] = [
  { rank: 14, suit: "h" }, { rank: 7, suit: "c" }, { rank: 2, suit: "d" },
  { rank: 4, suit: "s" }, { rank: 9, suit: "s" },
];

const STEPS = [
  { title: "先看你的底牌", detail: "每人得到两张只有自己能看的底牌。点击下方两张牌，把它们分别掀开。之后会逐轮发出五张所有人共用的公共牌。", action: "先认牌型" },
  { title: "牌型怎样比大小？", detail: "最终从自己的两张底牌和五张公共牌中，挑出最强的五张。下面按从强到弱排列；同一牌型再比组成牌型的点数和剩余关键牌。", action: "继续看盲注" },
  { title: "小盲、大盲是什么意思？", detail: "“盲”就是还没看牌，先把规定的筹码放进底池。这样每手一开始就有筹码可争；小盲放得少，大盲放得多。", action: "跟注 5" },
  { title: "翻牌：一次亮三张", detail: "前三张公共牌一起亮出。你用 A♠ 和桌上的 A♥ 组成一对 A。阿杰先过牌，你现在下注 10；他随后跟注 10。", action: "下注 10" },
  { title: "转牌：再补一张", detail: "第四张公共牌是转牌。阿杰先过牌，因为这一轮还没人下注，你也可以过牌，不投入筹码就继续。", action: "过牌" },
  { title: "河牌：最后一张", detail: "第五张公共牌是河牌。阿杰再次过牌；你也过牌后，这一轮结束，可以摊牌比较。", action: "过牌并摊牌" },
  { title: "摊牌与结算", detail: "双方都有一对 A。对子的点数相同，就按剩下的牌从大到小比较：你的 K 大于阿杰的 Q，因此你赢得 40 筹码底池。", action: "进入人机对战" },
] as const;

const HAND_RANKS = [
  ["皇家同花顺", "同花色的 10、J、Q、K、A"],
  ["同花顺", "同花色且连续的五张"],
  ["四条", "四张同点数"],
  ["葫芦", "三张同点数加一对"],
  ["同花", "五张同花色"],
  ["顺子", "五张连续点数"],
  ["三条", "三张同点数"],
  ["两对", "两组对子"],
  ["一对", "一组对子"],
  ["高牌", "没有以上组合，比单张"],
] as const;

export default function PokerTutorial({ onBack, onStartGame }: { onBack: () => void; onStartGame: () => void }) {
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState<[boolean, boolean]>([false, false]);
  const boardCount = step < 3 ? 0 : step === 3 ? 3 : step === 4 ? 4 : 5;
  const heroStack = step === 6 ? 120 : step >= 4 ? 80 : step === 3 ? 90 : 95;
  const rivalStack = step >= 4 ? 80 : 90;
  const pot = step === 6 ? 0 : step >= 4 ? 40 : step === 3 ? 20 : 15;

  return (
    <div className="pk-type pk-theme-green min-h-dvh bg-[#101a19] px-3 py-4 text-zinc-100 sm:px-5" style={{ "--pk-table-image": `url("${TABLE_SKINS[0].image}")` } as CSSProperties}>
      <header className="mx-auto mb-4 flex max-w-6xl items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10">← 返回模式选择</button>
        <h1 className="text-base font-semibold tracking-widest">德州扑克 · 新手教程</h1>
        <button type="button" onClick={() => { setStep(0); setRevealed([false, false]); }} className="rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs text-zinc-300 hover:bg-white/10">重新体验</button>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row">
        <div className="relative h-[63dvh] min-h-[440px] max-h-[650px] w-full shrink-0 rounded-[30px] md:w-[calc(100%-320px)]">
          <div className="pk-table-rail absolute inset-0 rounded-[30px]" />
          <div className="pk-table-felt absolute inset-2 overflow-hidden rounded-[24px] sm:inset-3"><div className="absolute inset-[5%] rounded-[18px] border border-white/15" /></div>

          <div className="absolute left-1/2 top-[5%] z-10 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-white/15 bg-[#132c22]/90 px-3 py-1.5 text-sm shadow-lg">
            <span className="font-semibold">AI 阿杰</span><span className="text-[10px] text-[#dec98e]">BB 10</span><img src={CHIP_IMAGE.red} alt="" className="h-5 w-5" /><strong className="tabular-nums">{rivalStack}</strong>
          </div>
          <div className="absolute left-1/2 top-[15%] z-10 flex -translate-x-1/2 gap-2">
            {RIVAL.map((card, i) => <CardView key={i} card={card} hidden={step < 6} size="sm" />)}
          </div>

          <div className="absolute left-1/2 top-[32%] z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-white/10 bg-[#10251c]/85 px-3 py-1 text-sm">
            <img src={CHIP_IMAGE.red} alt="" className="h-7 w-7" /><span>底池 <strong className="ml-1 text-lg tabular-nums text-[#ffe9af]">{pot}</strong></span>
          </div>
          <div className="absolute left-1/2 top-[48%] z-10 flex -translate-x-1/2 gap-1.5">
            {BOARD.map((card, i) => <div key={i} className={i >= 3 ? "ml-2" : ""}>{i < boardCount ? <CardView card={card} size="md" deal delayMs={i * 50} /> : <div className="pk-board-slot h-[4.8rem] w-[3.4rem] rounded-lg border border-white/20" />}</div>)}
          </div>
          <div className="absolute bottom-[8%] left-1/2 z-10 flex -translate-x-1/2 items-center gap-3">
            <div className="flex flex-col items-center text-sm font-bold tabular-nums text-[#ffe9af]"><span className="text-[10px] text-zinc-200">你 · D / SB</span><img src={CHIP_IMAGE.red} alt="" className="h-10 w-10" />{heroStack}</div>
            {HERO.map((card, i) => <button key={i} type="button" disabled={step !== 0 || revealed[i]} onClick={() => setRevealed((current) => current.map((value, n) => n === i ? true : value) as [boolean, boolean])} aria-label={revealed[i] ? `第${i + 1}张底牌已翻开` : `点击翻开第${i + 1}张底牌`} className="pk-card-slot"><CardView card={card} hidden={!revealed[i]} size="md" /></button>)}
          </div>
          {step === 6 ? <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#d8c48a] px-4 py-1 text-sm font-bold text-[#203326]">底池 40 → 你</div> : null}
        </div>

        <section className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="rounded-xl border border-white/15 bg-[#1b2e27] p-4 shadow-xl">
            <div className="flex items-center justify-between text-xs text-[#d8c48a]"><span>教学牌局</span><span>{step + 1} / {STEPS.length}</span></div>
            <div className="mt-3 flex gap-1">{STEPS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[#d8c48a]" : "bg-white/10"}`} />)}</div>
            <h2 className="mt-5 text-xl font-semibold text-white">{STEPS[step].title}</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">{STEPS[step].detail}</p>
            {step === 0 ? <p className="mt-3 text-xs text-[#d8c48a]">{revealed.filter(Boolean).length} / 2 张底牌已翻开</p> : null}
            {step === 2 ? <div className="mt-4 rounded-lg border border-[#d8c48a]/25 bg-black/20 p-3 text-xs leading-5 text-zinc-300">
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-md bg-white/5 p-2"><span className="block text-zinc-400">你 · 庄家 D</span><span className="block text-zinc-400">小盲 SB</span><strong className="text-base text-[#e8d49c]">已放 5</strong></div>
                <div className="rounded-md bg-white/5 p-2"><span className="block text-zinc-400">阿杰</span><span className="block text-zinc-400">大盲 BB</span><strong className="text-base text-[#e8d49c]">已放 10</strong></div>
              </div>
              <p className="mt-3"><strong className="text-[#e8d49c]">现在：</strong>你补 5，双方都放到 10，这叫跟注；阿杰随后过牌，进入翻牌。</p>
              <p className="mt-2 text-zinc-400">双人局的庄家也是小盲：翻牌前你先行动，翻牌后阿杰先行动；下手位置互换。</p>
            </div> : null}
            {step === 3 ? <div className="mt-4 rounded-lg border border-[#d8c48a]/25 bg-black/20 p-3 text-xs leading-5 text-zinc-300">你下注 10 后，阿杰不能直接过牌：他要么跟注 10，要么加注更多，要么弃牌。本局他跟注，双方这一轮投入相同，才发转牌。</div> : null}
            {step === 4 || step === 5 ? <div className="mt-4 rounded-lg border border-[#d8c48a]/25 bg-black/20 p-3 text-xs leading-5 text-zinc-300">只有当前没有需要跟的下注时，才能过牌。若阿杰先下注，你必须选择跟注、加注或弃牌；不能过牌。</div> : null}
            {step === 1 ? <ol className="mt-4 grid gap-1.5 rounded-lg border border-[#d8c48a]/25 bg-black/20 p-3 text-xs text-zinc-300">
              {HAND_RANKS.map(([name, meaning], i) => <li key={name} className="flex gap-2"><span className="w-4 shrink-0 text-[#e8d49c]">{i + 1}</span><strong className="w-20 shrink-0 text-white">{name}</strong><span>{meaning}</span></li>)}
              <li className="mt-1 border-t border-white/10 pt-2 leading-5">同牌型先比组合，再逐张比剩余的牌；花色不分大小。A 通常最大，顺子 A-2-3-4-5 中的 A 算最小。</li>
            </ol> : null}
            {step === 6 ? <p className="mt-3 text-xs text-zinc-400">这手用到的最好五张牌：A♠、A♥、K♠、9♠、7♣。</p> : null}
            <button type="button" disabled={step === 0 && !revealed.every(Boolean)} onClick={() => step === 6 ? onStartGame() : setStep(step + 1)} className="mt-6 w-full rounded-lg bg-[#d8c48a] px-4 py-3 text-sm font-bold text-[#17251d] hover:bg-[#f0daa0] disabled:cursor-not-allowed disabled:bg-[#657263] disabled:text-zinc-300">{STEPS[step].action} →</button>
          </div>
          <details className="rounded-xl border border-white/10 bg-[#172821] p-4 text-xs leading-6 text-zinc-300">
            <summary className="cursor-pointer font-semibold text-white">操作速查 · 弃牌 / 跟注 / 过牌 / 加注 / 全下</summary>
            <div className="mt-3 border-t border-white/10 pt-3">
              <p><strong className="text-zinc-100">弃牌</strong>：退出这手，已投入的筹码留在底池。</p>
              <p><strong className="text-zinc-100">跟注</strong>：对方下注或加注后，补足差额以继续。对方也要回应你的下注。</p>
              <p><strong className="text-zinc-100">过牌</strong>：本轮没有待跟的下注时，不加筹码继续；有人下注后不能过牌。</p>
              <p><strong className="text-zinc-100">下注 / 加注</strong>：投入筹码，或提高别人已下的金额；其他仍在牌局中的玩家要跟注、加注或弃牌。</p>
              <p><strong className="text-zinc-100">全下</strong>：投入自己剩余的全部筹码。</p>
            </div>
          </details>
        </section>
      </main>
    </div>
  );
}
