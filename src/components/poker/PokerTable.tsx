"use client";

import { useState, useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { createTable, startHand, applyAction, legalActions, potTotal } from "@/lib/poker/engine";
import { levels, type Difficulty } from "@/lib/poker/difficulty";
import { decideAction } from "@/lib/poker/ai";
import { CATEGORY_LABEL, definingCards, evaluateBest } from "@/lib/poker/handEval";
import { cardCode } from "@/lib/poker/cards";
import type { TableState, SeatState, PlayerAction } from "@/lib/poker/types";
import CardView from "./CardView";
import HandGuide from "./HandGuide";
import { ChipPile, ChipStack } from "./ChipPile";
import { CHIP_IMAGE } from "./skins";
import { AppearanceButton, useAppearance } from "./Appearance";
import { HoleCard } from "./HoleCard";
import type { CardSkin, ChipSkin } from "./skins";
import { sound } from "./sound";
import ExitToLobby from "@/components/ExitToLobby";

const HUMAN = "you";
const SMALL_BLIND = 5;
const BIG_BLIND = 10;

const PLAYERS_KEY = "arcade.poker.players";


// AI 对手名字池（取前 n-1 个）
const AI_NAMES = ["阿杰", "小美", "老张", "Lucky", "Nova"];

type Orient = "top" | "bottom" | "left" | "right";
interface Anchor { left: number; top: number; orient: Orient }
interface ChipFlight {
  id: number;
  seatIndex: number;
  fromX: string;
  fromY: string;
  toX: string;
  toY: string;
  amount: number;
}

// 座位锚点（百分比，相对牌桌方框）。index 0 = 你（永远底部），其余为对手，绕桌分布。
const SEAT_LAYOUT: Record<number, Anchor[]> = {
  2: [
    { left: 50, top: 84, orient: "bottom" },
    { left: 50, top: 12, orient: "top" },
  ],
  3: [
    { left: 50, top: 84, orient: "bottom" },
    { left: 18, top: 18, orient: "top" },
    { left: 82, top: 18, orient: "top" },
  ],
  4: [
    { left: 50, top: 84, orient: "bottom" },
    { left: 12, top: 40, orient: "left" },
    { left: 50, top: 11, orient: "top" },
    { left: 88, top: 40, orient: "right" },
  ],
  5: [
    { left: 50, top: 84, orient: "bottom" },
    { left: 12, top: 30, orient: "left" },
    { left: 34, top: 12, orient: "top" },
    { left: 66, top: 12, orient: "top" },
    { left: 88, top: 30, orient: "right" },
  ],
  6: [
    { left: 50, top: 84, orient: "bottom" },
    { left: 11, top: 42, orient: "left" },
    { left: 20, top: 13, orient: "top" },
    { left: 50, top: 9, orient: "top" },
    { left: 80, top: 13, orient: "top" },
    { left: 89, top: 42, orient: "right" },
  ],
};

function seatChipSkin(index: number, selected: ChipSkin): ChipSkin {
  if (index === 0) return selected;
  const otherSkins = (["red", "blue", "black"] as const).filter((skin) => skin !== selected);
  return otherSkins[(index - 1) % 2];
}

function freshTable(n: number, startingStack: number): TableState {
  const players = [{ id: HUMAN, name: "你", isAI: false }];
  for (let i = 0; i < n - 1; i++) {
    players.push({ id: `cpu${i}`, name: AI_NAMES[i] ?? `电脑${i + 1}`, isAI: true });
  }
  return startHand(
    createTable({ players, smallBlind: SMALL_BLIND, bigBlind: BIG_BLIND, startingStack }),
  );
}

export default function PokerTable({ difficulty }: { difficulty: Difficulty }) {
  const { stack: startingStack, label } = levels[difficulty];
  const [numPlayers, setNumPlayers] = useState(2);
  const [state, setState] = useState<TableState | null>(null);
  const [betTo, setBetTo] = useState(0);
  const [muted, setMutedState] = useState(false);
  const [revealedCards, setRevealedCards] = useState<[boolean, boolean]>([false, false]);
  const [openedCards, setOpenedCards] = useState<[boolean, boolean]>([false, false]);
  const [showReactions, setShowReactions] = useState(false);
  const [reaction, setReaction] = useState<{ face: string; id: number } | null>(null);
  const [dealPhase, setDealPhase] = useState<"shuffle" | "deal" | "ready">("shuffle");
  const [chipFlights, setChipFlights] = useState<ChipFlight[]>([]);
  const [resultVisible, setResultVisible] = useState(false);
  const appearance = useAppearance();
  const {cardSkin, chipSkin, tableSkin, flipMode} = appearance;
  const flightId = useRef(0);

  useEffect(() => {
    if (!reaction) return;
    const timer = setTimeout(() => setReaction(null), 1600);
    return () => clearTimeout(timer);
  }, [reaction]);

  // 仅在客户端发牌：渲染期发牌会用 Date.now() 种子，服务端/客户端洗牌不一致会触发 hydration 报错
  useEffect(() => {
    let n = 2;
    try {
      const s = Number(localStorage.getItem(PLAYERS_KEY));
      if (s >= 2 && s <= 6) n = s;
    } catch {
      /* ignore */
    }
    setNumPlayers(n);
    setState(freshTable(n, startingStack));
    setMutedState(sound.isMuted());
  }, [startingStack]);

  const seat = state ? state.seats[state.toAct] : null;
  const myTurn = !!state && dealPhase === "ready" && state.street !== "handComplete" && !!seat && !seat.isAI;
  const la = state && myTurn ? legalActions(state) : null;
  const decisionSig = state ? `${state.handNumber}:${state.street}:${state.toAct}:${state.currentBet}` : "";

  useEffect(() => {
    if (!state || dealPhase === "ready") return;
    const timer = setTimeout(() => {
      if (dealPhase === "shuffle") {
        setDealPhase("deal");
        sound.dealMany(state.seats.filter((seat) => seat.hole.length > 0).length * 2);
      } else {
        setDealPhase("ready");
      }
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : dealPhase === "shuffle" ? 1200 : 1250);
    return () => clearTimeout(timer);
  }, [dealPhase, state]);

  // 音效：跟踪手数/公共牌/结束的变化来触发发牌、收池、胜负音
  const prevHand = useRef(0);
  const prevBoard = useRef(0);
  const prevDone = useRef(true);
  useEffect(() => {
    if (!state) return;
    if (state.handNumber !== prevHand.current) {
      prevHand.current = state.handNumber;
      prevBoard.current = 0;
      setRevealedCards([false, false]);
      setOpenedCards([false, false]);
      setReaction(null);
    }
    if (state.board.length > prevBoard.current) {
      sound.dealMany(state.board.length - prevBoard.current);
      prevBoard.current = state.board.length;
    }
    const done = state.street === "handComplete";
    if (done && !prevDone.current) {
      setRevealedCards([true, true]);
      setOpenedCards([true, true]);
      const youSeat = state.seats.find((p) => p.id === HUMAN);
      const net = (state.result?.payouts[HUMAN] ?? 0) - (youSeat?.committedTotal ?? 0);
      if (net > 0) sound.win();
      else if (net < 0) sound.lose();
    }
    prevDone.current = done;
  }, [state]);

  useEffect(() => {
    if (!state || state.street !== "handComplete") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const payoutTimer = setTimeout(() => {
      const payouts = state.seats.flatMap((seat, i) => {
        const amount = state.result?.payouts[seat.id] ?? 0;
        if (amount === 0) return [];
        const anchor = SEAT_LAYOUT[state.seats.length][i];
        return [{
          id: ++flightId.current,
          seatIndex: i,
          fromX: "50%",
          fromY: "32%",
          toX: i === 0 ? "calc(50% - 102px)" : `${anchor.left}%`,
          toY: i === 0 ? "82%" : `${anchor.top}%`,
          amount,
        }];
      });
      setChipFlights((flights) => [...flights, ...payouts]);
    }, reducedMotion ? 0 : 700);
    const resultTimer = setTimeout(() => setResultVisible(true), reducedMotion || state.seats[0].stack === 0 ? 0 : 1750);
    return () => { clearTimeout(payoutTimer); clearTimeout(resultTimer); };
  }, [state]);

  // AI 到点自动行动（带一点延迟，像在思考）+ 行动音
  useEffect(() => {
    if (!state || state.street === "handComplete" || dealPhase !== "ready") return;
    const s = state.seats[state.toAct];
    if (!s || !s.isAI) return;
    const t = setTimeout(() => {
      const action = decideAction(state, difficulty);
      if (action.type === "fold") sound.fold();
      else if (action.type === "check") sound.check();
      else sound.chip();
      playAction(state, action);
    }, 750);
    return () => clearTimeout(t);
  }, [state, dealPhase, difficulty]);

  // 轮到我时把下注滑杆初始化到最小合法值（用 decisionSig 当依赖，避免拖动被打回）
  useEffect(() => {
    if (!myTurn || !la) return;
    setBetTo(la.canBet ? la.betMin : la.canRaise ? la.raiseMin : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decisionSig, myTurn]);

  function playAction(current: TableState, action: PlayerAction) {
    const acting = current.toAct;
    const next = applyAction(current, action);
    const spent = next.seats[acting].committedTotal - current.seats[acting].committedTotal;
    if (spent > 0) {
      const anchor = SEAT_LAYOUT[current.seats.length][acting];
      setChipFlights((flights) => [...flights, {
        id: ++flightId.current,
        seatIndex: acting,
        fromX: acting === 0 ? "calc(50% - 102px)" : `${anchor.left}%`,
        fromY: acting === 0 ? "82%" : `${anchor.top}%`,
        toX: "50%",
        toY: "32%",
        amount: spent,
      }]);
    }
    setState(next);
  }

  function act(action: PlayerAction) {
    if (!state) return;
    if (action.type === "fold") sound.fold();
    else if (action.type === "check") sound.check();
    else sound.chip();
    playAction(state, action);
  }

  function nextHand() {
    setRevealedCards([false, false]);
    setOpenedCards([false, false]);
    setReaction(null);
    setChipFlights([]);
    setResultVisible(false);
    setDealPhase("shuffle");
    setState((s) => {
      if (!s) return s;
      const withChips = s.seats.filter((p) => p.stack > 0).length;
      return s.seats[0].stack === 0 || withChips < 2 ? freshTable(numPlayers, startingStack) : startHand(s);
    });
  }

  function changePlayers(n: number) {
    sound.click();
    setNumPlayers(n);
    setRevealedCards([false, false]);
    setOpenedCards([false, false]);
    setChipFlights([]);
    setResultVisible(false);
    setDealPhase("shuffle");
    try {
      localStorage.setItem(PLAYERS_KEY, String(n));
    } catch {
      /* ignore */
    }
    setState(freshTable(n, startingStack));
  }

  function toggleMute() {
    const m = !muted;
    sound.setMuted(m);
    setMutedState(m);
    if (!m) sound.click();
  }

  if (!state) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#0a1411] text-sm text-zinc-400">发牌中…</div>
    );
  }

  const you = state.seats.find((p) => p.id === HUMAN) as SeatState;
  const done = state.street === "handComplete";
  const knownCards: [boolean, boolean] = flipMode === "open" ? [true, true] : revealedCards;
  const shownCards: [boolean, boolean] = flipMode === "peel" ? openedCards : knownCards;
  const pot = potTotal(state);
  const anchors = SEAT_LAYOUT[state.seats.length] ?? SEAT_LAYOUT[2];
  const activeIndices = state.seats.map((player, i) => player.inHand ? i : -1).filter((i) => i >= 0);
  const buttonPosition = activeIndices.indexOf(state.button);
  const smallBlindIndex = activeIndices[(buttonPosition + (activeIndices.length === 2 ? 0 : 1)) % activeIndices.length];
  const bigBlindIndex = activeIndices[(buttonPosition + (activeIndices.length === 2 ? 1 : 2)) % activeIndices.length];
  const roundIndex = ({ preflop: 0, flop: 1, turn: 2, river: 3, showdown: 3, handComplete: 3 })[state.street];

  // 实时牌型：翻牌后用你的两张底牌 + 公共牌算当前最佳牌型（高牌不算“成型”，不亮牌）
  const heroLive =
    !done && knownCards.every(Boolean) && you.hole.length === 2 && state.board.length >= 3
      ? evaluateBest([...you.hole, ...state.board])
      : null;
  const liveLabel = heroLive ? CATEGORY_LABEL[heroLive.category] : null;

  // 成牌高亮：
  //  · 行动中 → 蓝色标出你当前已成型的关键牌（任意人数，帮你读牌）。
  //  · 摊牌时仅 1V1 启用 → 蓝=你的成牌、红=对手的成牌（按归属上色，赢/输都一致），
  //    输了也能一眼看懂差在哪；若为高牌（没成任何对）则直接亮该玩家两张底牌。
  //    3 人及以上不做红蓝高亮（“对手”不唯一，反而花眼），仅保留亮牌与牌型文字。
  const headsUp = state.seats.length === 2;
  const youGlow = new Set<string>(); // 你的成牌 → 蓝
  const oppGlow = new Set<string>(); // 对手的成牌 → 红
  let heroWonShowdown = false;
  if (!done) {
    if (heroLive && heroLive.category > 1) for (const c of definingCards(heroLive)) youGlow.add(cardCode(c));
  } else if (headsUp) {
    const winners = new Set<string>();
    for (const p of state.result?.pots ?? []) for (const w of p.winners) winners.add(w);
    heroWonShowdown = winners.has(HUMAN);
    for (const e of state.result?.showdown ?? []) {
      if (!e.hand) continue;
      // 高牌（category 1）= 没成任何对 → 直接亮该玩家两张底牌；其余亮决定牌型的关键牌
      const seatHole = state.seats.find((x) => x.id === e.id)?.hole ?? [];
      const codes = (e.hand.category === 1 ? seatHole : definingCards(e.hand)).map(cardCode);
      if (e.id === HUMAN) for (const c of codes) youGlow.add(c);
      else for (const c of codes) oppGlow.add(c);
    }
  }
  // 公共牌可能同时属于双方成牌：让赢家颜色优先，使赢家那 5 张读起来是完整一手。
  const cardGlow = (code: string): "win" | "you" | undefined => {
    const mine = youGlow.has(code);
    const opp = oppGlow.has(code);
    if (mine && opp) return heroWonShowdown ? "you" : "win";
    if (opp) return "win";
    if (mine) return "you";
    return undefined;
  };

  const seatHandLabel = (s: SeatState): string | null => {
    if (!done) return null;
    const hv = state.result?.showdown.find((x) => x.id === s.id)?.hand;
    return hv ? CATEGORY_LABEL[hv.category] : null;
  };
  const seatReveal = (s: SeatState): boolean =>
    s.id === HUMAN ? true : done && state.result?.showdown.find((x) => x.id === s.id)?.hand != null;

  return (
    <div
      className={`pk-type relative flex min-h-dvh flex-col items-center gap-2 overflow-x-hidden px-3 py-3 text-zinc-100 sm:px-4 pk-theme-${tableSkin}`}
      style={appearance.style}
    >

      {/* 顶栏 */}
      <header className="relative z-40 flex w-full max-w-5xl shrink-0 items-center justify-between gap-2">
        <ExitToLobby />
        <h1 className="text-base font-semibold tracking-[0.12em] text-zinc-100">德州扑克 · {label}</h1>
        <div className="flex items-center gap-2">
          {!done ? <HandGuide /> : null}
          <AppearanceButton appearance={appearance} />
          <label className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200">
            <span className="text-zinc-400">人数</span>
            <select
              value={numPlayers}
              onChange={(e) => changePlayers(Number(e.target.value))}
              className="cursor-pointer rounded bg-transparent font-medium text-zinc-100 outline-none [&>option]:text-zinc-900"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n} 人</option>
              ))}
            </select>
          </label>
          <button
            onClick={toggleMute}
            aria-label={muted ? "开启音效" : "静音"}
            className="grid h-8 w-8 place-items-center rounded-md border border-white/10 bg-white/5 text-sm hover:bg-white/10"
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex w-full max-w-6xl flex-col gap-3 md:flex-row md:items-stretch">
      {/* 参考真实牌桌：宽阔的绿毡台面占满主要视野 */}
      <div className="relative flex h-[74dvh] min-h-[460px] max-h-[680px] w-full shrink-0 items-center justify-center md:h-[calc(100dvh-86px)] md:w-[calc(100%-264px)] lg:w-[calc(100%-318px)]">
        <div className="relative h-full w-full rounded-[30px]">
        <div className="pk-table-rail absolute inset-0 rounded-[30px]" />
        {/* 毛毡台面 */}
        <div
          className="pk-table-felt absolute inset-2 overflow-hidden rounded-[24px] sm:inset-3"
        >
          <div className="pointer-events-none absolute inset-[5%] rounded-[18px] border border-white/15" />
        </div>

        {dealPhase !== "ready" ? (
          <div className="pointer-events-none absolute inset-0 z-30" aria-live="polite" aria-label={dealPhase === "shuffle" ? "洗牌中" : "正在发牌"}>
            <div className={`pk-deck ${dealPhase === "shuffle" ? "is-shuffling" : ""}`}>
              {[0, 1, 2, 3].map((i) => <span key={i} className="pk-animation-card" />)}
            </div>
            {dealPhase === "deal" ? state.seats.flatMap((seat, i) => {
              if (seat.hole.length === 0) return [];
              const anchor = anchors[i];
              return [0, 1].map((cardIndex) => (
                <span
                  key={`${seat.id}-${cardIndex}`}
                  className="pk-dealt-card pk-animation-card"
                  style={{
                    "--target-x": `calc(${anchor.left}% + ${cardIndex === 0 ? -19 : 19}px)`,
                    "--target-y": `${anchor.top}%`,
                    animationDelay: `${i * 85 + cardIndex * 140}ms`,
                  } as CSSProperties}
                />
              ));
            }) : null}
            {dealPhase === "shuffle" ? (
              <div className="absolute left-1/2 top-[64%] -translate-x-1/2 text-xs tracking-[0.2em] text-white/80">洗牌中</div>
            ) : null}
          </div>
        ) : null}

        {/* 桌角表情入口，选中的表情短暂显示在自己的牌位旁 */}
        <div className="absolute left-5 top-4 z-30 flex items-start gap-2">
          <button
            type="button"
            onClick={() => setShowReactions((open) => !open)}
            aria-label="打开表情"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/30 bg-[#173c2c]/80 text-white hover:bg-[#285b40]"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <circle cx="9" cy="10" r="0.8" fill="currentColor" stroke="none" />
              <circle cx="15" cy="10" r="0.8" fill="currentColor" stroke="none" />
              <path d="M8 14c1 1.6 2.3 2.4 4 2.4s3-.8 4-2.4" />
            </svg>
          </button>
          {showReactions ? (
            <div className="flex gap-1 rounded-lg border border-white/20 bg-[#102d23]/95 p-1.5 shadow-xl">
              {["🙂", "😄", "😮", "👏", "😅"].map((face) => (
                <button key={face} type="button" onClick={() => { setReaction({ face, id: Date.now() }); setShowReactions(false); }} className="rounded-md px-1.5 py-1 text-xl hover:bg-white/10" aria-label={`发送${face}表情`}>{face}</button>
              ))}
            </div>
          ) : null}
        </div>

        {/* 中央：底池 + 公共牌 */}
        <div className="absolute left-1/2 top-[43%] z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2">
          {pot > 0 ? (
            <div key={pot} className="pk-pop flex items-center gap-2 rounded-lg border border-white/10 bg-[#10231e]/80 px-2.5 py-1 text-xs tabular-nums text-zinc-300">
              <div className="-translate-y-px"><ChipPile amount={pot} skin={chipSkin} layerSkins={state.seats.flatMap((seat, i) => seat.committedTotal > 0 ? [seatChipSkin(i, chipSkin)] : [])} /></div>
              <span>底池 <strong className="ml-1 text-base font-extrabold" style={{ color: "var(--pk-chip-color)" }}>{pot}</strong></span>
            </div>
          ) : null}
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => {
              const c = state.board[i];
              return (
                <div key={i} className={i >= 3 ? "ml-3" : ""}>
                  {c ? (
                    <CardView card={c} size="md" skin={cardSkin} glow={cardGlow(cardCode(c))} deal delayMs={i * 30} />
                  ) : (
                    <div className="pk-board-slot h-[4.8rem] w-[3.4rem] rounded-lg border border-white/20" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 自己的两张底牌：可从角落掀开、点击翻开或直接亮牌 */}
        <div className="absolute bottom-[7%] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="relative flex gap-3">
            <div className="absolute -left-[58px] top-1"><ChipPile amount={you.stack} showAmount skin={chipSkin} /></div>
            {you.hole.map((card, i) => (
              <HoleCard key={state.handNumber+"-"+i+"-"+flipMode} card={card} index={i} flipMode={flipMode}
                cardSkin={cardSkin} ready={dealPhase==="ready"} shown={shownCards[i]} glow={cardGlow(cardCode(card))}
                onReveal={open => {
                  if (flipMode==="peel") setOpenedCards(cards => cards.map((v,n)=>n===i?open:v) as [boolean,boolean]);
                  if (open) setRevealedCards(cards => cards.map((v,n)=>n===i || v) as [boolean,boolean]);
                }} />
            ))}
          </div>
          {dealPhase !== "ready" || flipMode === "peel" || !shownCards.every(Boolean) ? <div className="text-xs text-white/85">{dealPhase !== "ready" ? "等待发牌" : flipMode === "peel" ? "右下角掀开 · 左上角盖回" : "点击底牌，逐张翻开"}</div> : null}
          {reaction ? <span key={reaction.id} className="pk-reaction absolute -right-12 top-4 text-3xl" aria-label={`你的表情${reaction.face}`}>{reaction.face}</span> : null}
        </div>

        {/* 座位 */}
        {state.seats.map((s, i) => {
          const a = anchors[i] ?? anchors[0];
          const isHero = s.id === HUMAN;
          if (isHero) return null;
          return (
            <div
              key={s.id}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 ${state.seats.length >= 5 ? "scale-90" : ""}`}
              style={{ left: `${a.left}%`, top: `${a.top}%` }}
            >
              <SeatPod
                seat={s}
                orient={a.orient}
                active={!done && state.toAct === i}
                isDealer={state.button === i}
                blindLabel={i === smallBlindIndex ? "SB" : i === bigBlindIndex ? "BB" : undefined}
                reveal={seatReveal(s)}
                dealt={dealPhase === "ready"}
                cardGlow={cardGlow}
                handLabel={seatHandLabel(s)}
                cardSkin={cardSkin}
                chipSkin={seatChipSkin(i, chipSkin)}
              />
            </div>
          );
        })}
        <div className="pointer-events-none absolute inset-0 z-30">
          {chipFlights.flatMap((flight) => {
            const discs = Math.min(7, Math.max(3, Math.ceil(flight.amount / 20)));
            return Array.from({ length: discs }, (_, i) => (
              <img
                key={`${flight.id}-${i}`}
                className="pk-chip-flight"
                src={CHIP_IMAGE[seatChipSkin(flight.seatIndex, chipSkin)]}
                alt=""
                style={{
                  "--from-x": flight.fromX,
                  "--from-y": flight.fromY,
                  "--to-x": flight.toX,
                  "--to-y": flight.toY,
                  "--arc-x": `${(i % 2 ? 1 : -1) * (12 + i * 2)}px`,
                  "--arc-y": `${25 + i * 4}px`,
                  animationDelay: `${i * 85}ms`,
                } as CSSProperties}
                onAnimationEnd={i === discs - 1 ? () => setChipFlights((flights) => flights.filter((item) => item.id !== flight.id)) : undefined}
              />
            ));
          })}
        </div>
        </div>
      </div>

      <aside className="flex min-w-0 flex-1 flex-col gap-3 md:w-[252px] lg:w-[306px]">
      {/* 席位信息和牌型留在桌外，给桌面上的底牌留足空间 */}
      <div className="pk-console-panel flex w-full shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-lg">
        <Plate seat={you} active={!done && state.toAct === 0} isDealer={state.button === 0} blindLabel={smallBlindIndex === 0 ? "SB" : bigBlindIndex === 0 ? "BB" : undefined} handLabel={seatHandLabel(you)} chipSkin={chipSkin} />
        {you.committedRound > 0 ? <div className="pk-console-muted text-xs tabular-nums">本轮已下 {you.committedRound}</div> : null}
        {!done ? (
          <div className="pk-console-line min-w-0 border-l pl-3 text-right md:w-full md:border-l-0 md:border-t md:pl-0 md:pt-2 md:text-left">
            <div className="pk-console-muted text-xs">当前牌型</div>
            <div className="truncate text-base font-medium text-zinc-100">{liveLabel ?? (knownCards.every(Boolean) ? "翻牌后显示" : "掀开底牌后显示")}</div>
          </div>
        ) : null}
      </div>

      {/* 操作区 */}
      <div className="flex w-full flex-col gap-2">

        {done && resultVisible ? (
          <div role="status" aria-label="本手结算" className="pk-console-panel pk-result-card pk-rise rounded-xl border p-4 text-zinc-100 shadow-xl">
            <div className="pk-console-line pk-console-muted mb-3 flex items-center justify-between border-b pb-2 text-[11px] tracking-[0.18em]">
              <span>本手结算</span><span>HAND {state.handNumber}</span>
            </div>
            <ResultBanner state={state} youId={HUMAN} />
            {you.stack === 0 ? <p className="mt-3 text-xs text-zinc-300">筹码已归零。本局报告已完成，重新开局后每人恢复 {startingStack} 筹码。</p> : null}
            {state.seats.filter((p) => p.stack > 0).length < 2 && you.stack > 0 ? <p className="mt-3 text-xs text-zinc-300">你赢得了本局。</p> : null}
            <button onClick={() => { sound.click(); nextHand(); }} className="pk-console-primary mt-4 w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors">
              {you.stack === 0 || state.seats.filter((p) => p.stack > 0).length < 2 ? "重新开局 →" : "立即开始下一手 →"}
            </button>
          </div>
        ) : done ? (
          <div className="pk-console-panel rounded-xl border px-4 py-8 text-center text-sm tracking-wide text-zinc-200">底池分配中…</div>
        ) : dealPhase !== "ready" ? (
          <div className="pk-console-panel rounded-xl border px-4 py-8 text-center text-sm tracking-wide text-zinc-200">
            {dealPhase === "shuffle" ? "正在洗牌，请稍候" : "正在向每位玩家发牌"}
          </div>
        ) : myTurn && la ? (
          <ActionBar
            la={la}
            betTo={betTo}
            setBetTo={setBetTo}
            pot={pot}
            currentBet={state.currentBet}
            onFold={() => act({ type: "fold" })}
            onCheck={() => act({ type: "check" })}
            onCall={() => act({ type: "call" })}
            onBet={() => act({ type: la.canBet ? "bet" : "raise", to: betTo })}
            onAllIn={() => act({ type: "allin" })}
          />
        ) : (
          <div className="py-3 text-center text-sm text-zinc-400">
            {state.seats[state.toAct]?.name ?? "对手"} 思考中…
          </div>
        )}

        <div className="pk-console-subpanel rounded-xl border px-3 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-200">本手进度</span>
            <span className="pk-console-muted text-xs tabular-nums">小盲 {state.smallBlind} · 大盲 {state.bigBlind}</span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {["翻牌前", "翻牌", "转牌", "河牌"].map((label, i) => (
              <div key={label} className="min-w-0 text-center">
                <div className={`h-1 rounded-full ${i <= roundIndex ? "pk-console-progress" : "bg-white/10"}`} />
                <div className={`mt-1.5 text-[11px] ${i === roundIndex ? "font-medium text-white" : "text-zinc-400"}`}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 牌局日志 */}
        <details className="pk-console-subpanel pk-console-muted rounded-md border px-3 py-1.5 text-xs">
          <summary className="cursor-pointer select-none">牌局记录</summary>
          <div className="mt-2 flex flex-col gap-0.5">
            {state.log.slice(-14).map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </details>
      </div>

      </aside>
      </main>
    </div>
  );
}

// 一个座位单元：名牌 + 手牌 + 本轮下注，按位置编排朝向
function SeatPod({
  seat,
  orient,
  active,
  isDealer,
  blindLabel,
  reveal,
  dealt,
  cardGlow,
  handLabel,
  cardSkin,
  chipSkin,
}: {
  seat: SeatState;
  orient: Orient;
  active: boolean;
  isDealer: boolean;
  blindLabel?: "SB" | "BB";
  reveal: boolean;
  dealt: boolean;
  cardGlow: (code: string) => "win" | "you" | undefined;
  handLabel: string | null;
  cardSkin: CardSkin;
  chipSkin: ChipSkin;
}) {
  const hole = (
    <div className="flex gap-1">
      {[0, 1].map((i) => (
        <div key={i} className={`pk-opponent-slot ${seat.inHand ? "" : "is-out"}`} aria-label={seat.inHand ? `对手第${i + 1}张牌位` : "已出局，空牌位"}>
          {seat.inHand && dealt ? (
            <CardView
              card={seat.hole[i]}
              hidden={!reveal}
              size="sm"
              skin={cardSkin}
              dim={seat.folded}
              glow={reveal ? cardGlow(cardCode(seat.hole[i])) : undefined}
              deal
              delayMs={i * 70}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
  const chips = <ChipStack amount={seat.committedRound} skin={chipSkin} />;
  const plate = (
    <div className="flex items-center gap-1">
      <Plate seat={seat} active={active} isDealer={isDealer} blindLabel={blindLabel} handLabel={handLabel} chipSkin={chipSkin} />
      <ChipPile amount={seat.stack} skin={chipSkin} />
    </div>
  );

  return orient === "top" ? (
    <div className="flex flex-col items-center gap-1">
      {plate}
      {hole}
      {chips}
    </div>
  ) : (
    <div className="flex flex-col items-center gap-1">
      {plate}
      {hole}
      {chips}
    </div>
  );
}

// 坐在围栏上的名牌：圆头像 + 名字 + 筹码
function Plate({
  seat,
  active,
  isDealer,
  blindLabel,
  handLabel,
  chipSkin,
}: {
  seat: SeatState;
  active: boolean;
  isDealer: boolean;
  blindLabel?: "SB" | "BB";
  handLabel: string | null;
  chipSkin: ChipSkin;
}) {
  const out = !seat.inHand;
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11px] font-semibold ${
          out ? "border-white/10 bg-[#202923] text-zinc-600" : active ? "pk-seat-active" : "border-white/15 bg-[#1a302a] text-zinc-400"
        } ${seat.folded ? "opacity-50" : ""}`}
      >
        {seat.isAI ? "AI" : "我"}
      </div>
      <div
        className={`rounded-md border px-2.5 py-1 text-center leading-tight ${
          out ? "border-white/10 bg-[#202923] text-zinc-500" : active ? "pk-seat-active" : "border-white/10 bg-[#17231f] text-zinc-100"
        }`}
      >
        <div className="flex items-center justify-center gap-1 text-[11px] font-medium">
          <span className={out ? "line-through" : ""}>{seat.name}</span>
          {!out && isDealer ? (
            <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-white/15 text-[9px] font-bold text-white">
              D
            </span>
          ) : null}
          {!out && blindLabel ? <span className="rounded bg-[#a6c7af]/15 px-1 text-[9px] font-semibold text-[#c9dec9]">{blindLabel}</span> : null}
        </div>
        <div className="flex items-center justify-center gap-1 text-base font-extrabold tabular-nums">
          <img src={CHIP_IMAGE[chipSkin]} alt="" className="h-4 w-4" />
          {seat.stack}
        </div>
        {out ? (
          <div className="text-[10px] font-semibold text-zinc-500">已出局</div>
        ) : seat.folded ? (
          <div className="text-[10px] font-medium text-zinc-400">已弃牌</div>
        ) : seat.allIn ? (
          <div className="text-[10px] font-medium text-rose-400">全下</div>
        ) : handLabel ? (
          <div className="text-[10px] font-semibold text-zinc-300">{handLabel}</div>
        ) : null}
      </div>
    </div>
  );
}

// 玩家面前和底池里的实体筹码堆；叠层高度只提示数量，准确金额仍用数字显示。
function ActionBar({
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
  la: NonNullable<ReturnType<typeof legalActions>>;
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
    "min-w-0 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors";

  return (
    <div className="pk-console-panel flex flex-col gap-3 rounded-xl border p-3 shadow-lg">
      <div className="pk-console-line flex items-start justify-between gap-2 border-b pb-2">
        <div>
          <div className="text-sm font-semibold tracking-wide text-white">你的回合</div>
          <p className="pk-console-muted mt-1 text-xs">{la.canCheck ? "无需补筹码，可以过牌" : `跟注需补 ${la.callAmount} 筹码`}</p>
        </div>
        <span className="pk-console-muted text-xs tabular-nums">底池 {pot}</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {la.canCheck ? (
          <button
            onClick={onCheck}
            className={`${btnBase} pk-console-neutral`}
          >
            过牌
          </button>
        ) : la.canCall ? (
          <button
            onClick={onCall}
            className={`${btnBase} pk-console-neutral`}
          >
            跟注 {la.callAmount}
          </button>
        ) : null}
        <button
          onClick={onFold}
          className={`${btnBase} border-white/15 bg-black/15 text-zinc-100 hover:bg-black/25`}
        >
          弃牌
        </button>
        {canSlide ? (
          <button
            onClick={onBet}
            className={`${btnBase} pk-console-primary`}
          >
            {la.canBet ? "下注" : "加注至"} {betTo}
          </button>
        ) : null}
        <button
          onClick={onAllIn}
          className={`${btnBase} pk-console-danger`}
        >
          全下
        </button>
      </div>
      {canSlide && max > min ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="pk-console-muted w-full text-xs">快捷下注</span>
            {presets.map((p) => (
              <button
                key={p.label}
                onClick={() => setBetTo(p.to)}
                className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                  betTo === p.to ? "pk-console-preset" : "border-white/15 bg-black/15 text-zinc-100 hover:bg-black/25"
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
              className="pk-console-range flex-1"
            />
            <span className="w-16 text-right text-sm tabular-nums">{betTo}</span>
          </div>
        </>
      ) : null}
    </div>
  );
}

function ResultBanner({ state, youId }: { state: TableState; youId: string }) {
  const youSeat = state.seats.find((p) => p.id === youId) as SeatState;
  // 用「净额」判断输赢：净额 = 赢回的筹码 − 本手投入（避免把退回找零误报成赢）
  const youNet = (state.result?.payouts[youId] ?? 0) - youSeat.committedTotal;
  const won = youNet > 0;
  const tie =
    youNet === 0 &&
    (state.result?.pots ?? []).some((pot) => pot.winners.includes(youId) && pot.winners.length > 1);
  const youHand = state.result?.showdown.find((x) => x.id === youId)?.hand;

  const winnerIds = new Set<string>();
  for (const p of state.result?.pots ?? []) for (const w of p.winners) winnerIds.add(w);
  // 赢家后面带上他的牌型，输的时候一眼能看懂“对面凭什么赢”
  const winnerNames = [...winnerIds]
    .map((id) => {
      const nm = state.seats.find((p) => p.id === id)?.name ?? id;
      const hv = state.result?.showdown.find((x) => x.id === id)?.hand;
      return hv ? `${nm}（${CATEGORY_LABEL[hv.category]}）` : nm;
    })
    .join("、");

  return (
    <div>
      <div className={`text-xs font-semibold tracking-wide ${won ? "pk-console-accent-text" : tie ? "text-zinc-100" : "text-zinc-300"}`}>
        {won ? "赢得底池" : tie ? "平分底池" : "本手结束"}
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <strong className={`text-4xl font-semibold tabular-nums tracking-tight ${won ? "pk-console-accent-text" : tie ? "text-zinc-100" : "text-zinc-200"}`}>
          {youNet > 0 ? "+" : ""}{youNet}
        </strong>
        <span className="pb-1 text-xs text-zinc-300">当前筹码 <strong className="ml-1 text-sm text-white">{youSeat.stack}</strong></span>
      </div>
      <div className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-zinc-200">
        {winnerNames ? `赢家：${winnerNames}` : null}
        {youHand ? <div className="text-zinc-400">你的牌型：{CATEGORY_LABEL[youHand.category]}</div> : null}
      </div>
    </div>
  );
}
