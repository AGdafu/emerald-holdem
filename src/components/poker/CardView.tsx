import type { Card } from "@/lib/poker/cards";
import { RANK_LABEL, SUIT_LABEL } from "@/lib/poker/cards";
import { CARD_BACK } from "./skins";
import type { CardSkin } from "./skins";

type CardSize = "sm" | "md" | "lg";

const SIZE = {
  sm: { box: "w-10 h-[3.5rem]", radius: "rounded-[5px]", rank: "text-[19px]", suit: "text-[25px]", inset: "left-[5px] top-[2px]" },
  md: { box: "w-[3.4rem] h-[4.8rem]", radius: "rounded-[7px]", rank: "text-[26px]", suit: "text-[36px]", inset: "left-[7px] top-[3px]" },
  lg: { box: "w-[4.4rem] h-[6.2rem]", radius: "rounded-[9px]", rank: "text-[34px]", suit: "text-[46px]", inset: "left-[9px] top-[4px]" },
} as const;

export default function CardView({
  card,
  hidden,
  size = "md",
  dim,
  glow,
  deal,
  delayMs = 0,
  skin = "classic",
}: {
  card?: Card;
  hidden?: boolean;
  size?: CardSize;
  dim?: boolean;
  glow?: "win" | "you" | boolean;
  deal?: boolean;
  delayMs?: number;
  skin?: CardSkin;
}) {
  const s = SIZE[size];
  const dealCls = deal ? "pk-deal" : "";
  const dealStyle = deal ? { animationDelay: `${delayMs}ms` } : undefined;
  const glowRing = glow === "win" ? "#b98f88" : glow === "you" ? "#b7bba5" : glow ? "#c8ba8b" : null;
  const glowStyle = glowRing ? { boxShadow: `0 0 0 2px ${glowRing}, 0 3px 12px rgba(0,0,0,0.24)`, zIndex: 10 } : undefined;

  if (hidden || !card) {
    return (
      <div
        className={`${s.box} ${s.radius} ${dealCls} bg-white bg-cover bg-center shadow-md ring-1 ring-black/15`}
        style={{ ...dealStyle, backgroundImage: `url("${CARD_BACK[skin]}")` }}
        aria-label="牌背"
      />
    );
  }

  const red = card.suit === "h" || card.suit === "d";
  const rank = RANK_LABEL[card.rank];
  const suit = SUIT_LABEL[card.suit];
  const ink = skin === "noir" ? (red ? "#e7c778" : "#f0e8d3") : red ? (skin === "classic" ? "#b52635" : "#c1374d") : skin === "blue" ? "#194867" : "#1d2823";
  const surface = skin === "noir" ? "border-[#b89a5c] bg-[#111512]" : skin === "blue" ? "border-[#90bbcf] bg-[#eff8fa]" : "border-[#d6cec3] bg-[#fffdf8]";

  return (
    <div
      role="img"
      aria-label={`${rank}${suit}`}
      className={`${s.box} ${s.radius} ${dealCls} relative select-none overflow-hidden border shadow-md ${surface} ${dim ? "opacity-40" : ""}`}
      style={{ ...dealStyle, ...glowStyle, color: ink }}
    >
      {skin === "noir" ? <div className="pointer-events-none absolute inset-[3px] rounded-[3px] border border-[#695d3f]" /> : null}
      <span className={`absolute ${s.inset} font-bold leading-none tracking-tight ${s.rank}`}>{rank}</span>
      <span className={`absolute inset-0 grid place-items-center pt-[12%] leading-none ${s.suit}`}>{suit}</span>
    </div>
  );
}
