import {CHIP_IMAGE, type ChipSkin} from "./skins";

export function ChipPile({ amount, skin, layerSkins, showAmount = false }: { amount: number; skin: ChipSkin; layerSkins?: ChipSkin[]; showAmount?: boolean }) {
  if (amount <= 0) return showAmount ? <span className="text-[10px] tabular-nums text-white/70">0</span> : null;
  const layers = Math.min(4, Math.max(2, Math.ceil(amount / 30)));
  return (
    <span className="flex min-w-10 flex-col items-center leading-none" aria-label={`筹码${amount}`}>
      <span className="relative block h-12 w-10">
        {Array.from({ length: layers }, (_, i) => (
          <img key={i} src={CHIP_IMAGE[layerSkins?.[i % layerSkins.length] ?? skin]} alt="" className="pk-chip-disc" style={{ top: `${i * 4}px`, zIndex: layers - i }} />
        ))}
      </span>
      {showAmount ? <span className="mt-0.5 min-w-12 rounded-md border border-white/25 bg-[#10251c]/95 px-2 py-1 text-center text-sm font-black tabular-nums shadow-md" style={{ color: "var(--pk-chip-color)" }}>{amount}</span> : null}
    </span>
  );
}

// 已投入的筹码，摆在座位前方。
export function ChipStack({ amount, skin }: { amount: number; skin: ChipSkin }) {
  if (!amount) return null;
  return (
    <div key={amount} className="pk-pop">
      <ChipPile amount={amount} showAmount skin={skin} />
    </div>
  );
}

