export const levels = {
  beginner: { label: "初级", stack: 100, hint: "偏爱跟注，强牌才主动下注", samples: 32, valueBet: 0.52, raise: 0.16 },
  intermediate: { label: "中级", stack: 300, hint: "按胜率和跟注成本决定去留", samples: 100, valueBet: 0.78, raise: 0.34 },
  advanced: { label: "高级", stack: 500, hint: "利用后位优势，调整下注尺度", samples: 150, valueBet: 0.86, raise: 0.49 },
  nightmare: { label: "噩梦", stack: 1000, hint: "根据对手的大额下注修正牌力判断", samples: 200, valueBet: 0.91, raise: 0.58 },
} as const;

export type Difficulty = keyof typeof levels;
