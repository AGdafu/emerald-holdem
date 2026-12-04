import { useRef, useState, type CSSProperties } from "react";
import CardView from "./CardView";
import { CARD_BACK, CARD_SKINS, CHIP_SKINS, TABLE_IMAGE, TABLE_SKINS } from "./skins";

const flipModes = ["peel", "tap", "open"] as const;
export type FlipMode = typeof flipModes[number];

function useChoice<T extends string>(key: string, choices: readonly T[], initial: T) {
  const [value, select] = useState<T>(() => choices.find(id => id === localStorage.getItem(key)) ?? initial);
  function change(id: T) {
    select(id);
    localStorage.setItem(key, id);
  }
  return [value, change] as const;
}

export function useAppearance() {
  const [cardSkin, setCardSkin] = useChoice("poker.cardSkin", CARD_SKINS.map(s => s.id), "classic");
  const [chipSkin, setChipSkin] = useChoice("poker.chipSkin", CHIP_SKINS.map(s => s.id), "red");
  const [tableSkin, setTableSkin] = useChoice("poker.tableSkin", TABLE_SKINS.map(s => s.id), "green");
  const [flipMode, setFlipMode] = useChoice("arcade.poker.flipMode", flipModes, "peel");
  const style = {
        background: tableSkin === "green" ? "radial-gradient(100% 80% at 50% 35%, #223c35 0%, #142522 58%, #0d1716 100%)" : tableSkin === "blue" ? "radial-gradient(100% 80% at 50% 35%, #1a3446 0%, #10212e 58%, #0a151f 100%)" : tableSkin === "burgundy" ? "radial-gradient(100% 80% at 50% 35%, #2d1722 0%, #1d121a 58%, #110d11 100%)" : "radial-gradient(100% 80% at 50% 35%, #3d3024 0%, #292119 58%, #17130f 100%)",
        "--pk-card-back": `url("${CARD_BACK[cardSkin]}")`,
        "--pk-table-image": `url("${TABLE_IMAGE[tableSkin]}")`,
        "--pk-chip-color": chipSkin === "blue" ? "#b4e0ff" : chipSkin === "black" ? "#ebe1cd" : "#ffe9af",
      } as CSSProperties;
  return { cardSkin, chipSkin, tableSkin, flipMode, setCardSkin, setChipSkin, setTableSkin, setFlipMode, style };
}

export function AppearanceButton({appearance}: {appearance: ReturnType<typeof useAppearance>}) {
  const {cardSkin, chipSkin, tableSkin, flipMode, setCardSkin, setChipSkin, setTableSkin, setFlipMode} = appearance;
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} className="rounded-md border border-white/25 bg-black/20 px-3 py-2 text-sm text-zinc-100">外观</button>
    <dialog ref={dialog} aria-label="牌桌外观" className="fixed inset-0 m-auto max-h-[84dvh] w-[min(94vw,360px)] overflow-y-auto rounded-xl border border-white/20 bg-[#172923] p-4 text-zinc-100 shadow-2xl backdrop:bg-black/55">
              <div className="mb-3 flex items-center justify-between"><strong className="text-sm">牌桌外观</strong><button type="button" onClick={() => dialog.current?.close()} aria-label="关闭外观设置" className="px-2 text-lg text-zinc-300">×</button></div>
              <p className="mb-2 text-xs text-zinc-400">扑克牌</p>
              <div className="mb-4 grid grid-cols-3 gap-2">
                {CARD_SKINS.map((skin) => <button key={skin.id} type="button" onClick={() => setCardSkin(skin.id)} className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-xs ${cardSkin === skin.id ? "border-[#dcc78d] bg-white/10 text-white" : "border-white/10 text-zinc-400 hover:bg-white/5"}`} aria-pressed={cardSkin === skin.id}><span className="flex gap-0.5"><CardView card={{ rank: 14, suit: "s" }} size="sm" skin={skin.id} /><CardView hidden size="sm" skin={skin.id} /></span>{skin.label}</button>)}
              </div>
              <p className="mb-2 text-xs text-zinc-400">看底牌方式</p>
              <div className="mb-4 grid grid-cols-3 gap-2">
                {([
                  { id: "peel", label: "角落掀牌", detail: "掀开后可盖回" },
                  { id: "tap", label: "点击翻牌", detail: "点一下翻开" },
                  { id: "open", label: "直接亮牌", detail: "发牌后可见" },
                ] as const).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setFlipMode(mode.id)}
                    aria-pressed={flipMode === mode.id}
                    className={`rounded-lg border px-1 py-2 text-center ${flipMode === mode.id ? "border-[#dcc78d] bg-white/10 text-white" : "border-white/10 text-zinc-300 hover:bg-white/5"}`}
                  >
                    <span className="block text-xs font-semibold">{mode.label}</span>
                    <span className="mt-1 block text-[11px] text-zinc-400">{mode.detail}</span>
                  </button>
                ))}
              </div>
              <p className="mb-2 text-xs text-zinc-400">筹码</p>
              <div className="mb-4 grid grid-cols-3 gap-2">
                {CHIP_SKINS.map((skin) => <button key={skin.id} type="button" onClick={() => setChipSkin(skin.id)} className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-xs ${chipSkin === skin.id ? "border-[#dcc78d] bg-white/10 text-white" : "border-white/10 text-zinc-400 hover:bg-white/5"}`} aria-pressed={chipSkin === skin.id}><span className="h-9 w-9 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${skin.image}")` }} />{skin.label}</button>)}
              </div>
              <p className="mb-2 text-xs text-zinc-400">牌桌</p>
              <div className="grid grid-cols-2 gap-2">
                {TABLE_SKINS.map((skin) => <button key={skin.id} type="button" onClick={() => setTableSkin(skin.id)} className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-xs ${tableSkin === skin.id ? "border-[#dcc78d] bg-white/10 text-white" : "border-white/10 text-zinc-400 hover:bg-white/5"}`} aria-pressed={tableSkin === skin.id}><span className="h-8 w-14 rounded border border-white/20 bg-cover bg-center" style={{ backgroundImage: `url("${skin.image}")` }} />{skin.label}</button>)}
              </div>
    </dialog>
  </>;
}
