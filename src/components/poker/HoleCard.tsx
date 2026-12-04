import {useRef, useState, type CSSProperties, type PointerEvent} from "react";
import type {Card} from "@/lib/poker/cards";
import type {CardSkin} from "./skins";
import type {FlipMode} from "./Appearance";
import CardView from "./CardView";
import {sound} from "./sound";

export function HoleCard({card, index, cardSkin, flipMode, shown, ready = true, onReveal, glow}: {
  card: Card; index: number; cardSkin: CardSkin; flipMode: FlipMode; shown: boolean; ready?: boolean;
  onReveal: (open: boolean) => void; glow?: "win" | "you";
}) {
  const start = useRef<{x:number;y:number}|null>(null);
  const [progress, setProgress] = useState<number|null>(null);
  function distance(e: PointerEvent<HTMLButtonElement>) {
    if (!start.current) return 0;
    const direction = shown ? 1 : -1;
    return Math.max(0, (e.clientX-start.current.x)*direction) + Math.max(0, (e.clientY-start.current.y)*direction);
  }
  const label = !ready ? "等待发牌" : flipMode === "peel" ? (shown ? "从左上角盖回" : "从右下角掀开") : (shown ? "已翻开" : "点击翻开");
  return <button type="button" className="pk-card-slot" aria-label={label+"第"+(index+1)+"张底牌"} disabled={!ready || (flipMode!=="peel" && shown)}
    onClick={e => {
      if (flipMode==="tap") { sound.click(); onReveal(true); }
      if (flipMode==="peel" && e.detail===0) onReveal(!shown);
    }}
    onPointerDown={e => {
      if (flipMode!=="peel") return;
      const box=e.currentTarget.getBoundingClientRect();
      const x=(e.clientX-box.left)/box.width, y=(e.clientY-box.top)/box.height;
      if (shown ? x>.5 || y>.5 : x<.5 || y<.5) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current={x:e.clientX,y:e.clientY};
      setProgress(Number(shown));
    }}
    onPointerMove={e => {
      if (!start.current) return;
      const fraction=Math.min(1,distance(e)/95);
      setProgress(shown ? 1-fraction : fraction);
    }}
    onPointerUp={e => {
      if (!start.current) return;
      if (distance(e)>=85) onReveal(!shown);
      start.current=null;
      setProgress(null);
    }}
    onPointerCancel={() => {start.current=null;setProgress(null)}}
  >
                {flipMode === "peel" ? (
                  <span
                    className={`pk-peek-stack ${progress !== null ? "is-peeking" : ""} ${shown ? "is-open" : ""} ${!ready ? "opacity-0" : ""}`}
                    aria-hidden="true"
                    style={{ "--pk-curl-s": `${(1 - (progress ?? Number(shown))) * 131.2}px` } as CSSProperties}
                  >
                    <span className="pk-peek-face"><CardView card={card} size="md" skin={cardSkin} /></span>
                    <span className="pk-peek-cover"><CardView hidden size="md" skin={cardSkin} /></span>
                    <span className="pk-peek-flap"><span /></span>
                    <span className="pk-peek-corner" />
                  </span>
                ) : (
                  <span aria-hidden={!ready} className={`pk-flip-inner ${shown ? "is-revealed" : ""} ${!ready ? "opacity-0" : ""}`}>
                    <span className="pk-flip-face" aria-hidden={shown}><CardView hidden size="md" skin={cardSkin} /></span>
                    <span className="pk-flip-face pk-flip-front" aria-hidden={!shown}><CardView card={card} size="md" skin={cardSkin} glow={glow} /></span>
                  </span>
                )}
  </button>;
}
