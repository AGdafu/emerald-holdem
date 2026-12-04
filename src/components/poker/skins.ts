const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const CARD_SKINS = [
  { id: "classic", label: "金属红", back: `${BASE}/poker-skins/backs/classic-red.svg` },
  { id: "noir", label: "极简黑金", back: `${BASE}/poker-skins/backs/minimal-noir.svg` },
  { id: "blue", label: "海湾蓝", back: `${BASE}/poker-skins/backs/blue.png` },
] as const;

export const CHIP_SKINS = [
  { id: "red", label: "陶瓷红", image: `${BASE}/poker-skins/chips/red-ceramic.svg` },
  { id: "black", label: "陶土黑", image: `${BASE}/poker-skins/chips/black-clay.svg` },
  { id: "blue", label: "赌场蓝", image: `${BASE}/poker-skins/chips/blue-casino.svg` },
] as const;

export const TABLE_SKINS = [
  { id: "green", label: "翡翠绿", image: `${BASE}/poker-skins/tables/green.png` },
  { id: "blue", label: "深海蓝", image: `${BASE}/poker-skins/tables/blue.png` },
  { id: "burgundy", label: "酒红绒面", image: `${BASE}/poker-skins/tables/burgundy.svg` },
  { id: "camel", label: "浅驼绒面", image: `${BASE}/poker-skins/tables/camel.svg` },
] as const;

export type CardSkin = (typeof CARD_SKINS)[number]["id"];
export type ChipSkin = (typeof CHIP_SKINS)[number]["id"];
export type TableSkin = (typeof TABLE_SKINS)[number]["id"];

export const CARD_BACK: Record<CardSkin, string> = Object.fromEntries(CARD_SKINS.map((skin) => [skin.id, skin.back])) as Record<CardSkin, string>;
export const CHIP_IMAGE: Record<ChipSkin, string> = Object.fromEntries(CHIP_SKINS.map((skin) => [skin.id, skin.image])) as Record<ChipSkin, string>;
export const TABLE_IMAGE: Record<TableSkin, string> = Object.fromEntries(TABLE_SKINS.map((skin) => [skin.id, skin.image])) as Record<TableSkin, string>;
