// 扑克音效：用 Web Audio 实时合成短音，不依赖任何音频文件（也就免去 basePath 的坑）。
// 浏览器策略要求 AudioContext 在用户手势后才能出声，所以惰性初始化、首次点击时解锁。

let ctx: AudioContext | null = null;
let muted = false;

const MUTE_KEY = "arcade.poker.muted";

if (typeof window !== "undefined") {
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    /* ignore */
  }
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

// 一个带 ADSR 包络的单音
function tone(
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number } = {},
): void {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t0);
  const peak = opts.gain ?? 0.18;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// 短促“噪声”：发牌的沙沙声
function swish(start: number, dur = 0.07, gain = 0.05): void {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const frames = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) {
    const env = 1 - i / frames;
    data[i] = (Math.random() * 2 - 1) * env * env;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2600;
  bp.Q.value = 0.8;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t0);
}

export const sound = {
  isMuted(): boolean {
    return muted;
  },
  setMuted(v: boolean): void {
    muted = v;
    try {
      localStorage.setItem(MUTE_KEY, v ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (!v) ac(); // 解锁音频
  },
  // 发一张牌
  deal(): void {
    if (muted) return;
    swish(0, 0.06, 0.05);
  },
  // 一摞牌依次发出（公共牌等）
  dealMany(n: number): void {
    if (muted) return;
    for (let i = 0; i < n; i++) swish(i * 0.085, 0.06, 0.05);
  },
  chip(): void {
    if (muted) return;
    tone(1500, 0, 0.05, { type: "square", gain: 0.06 });
    tone(2100, 0.03, 0.05, { type: "square", gain: 0.05 });
  },
  check(): void {
    if (muted) return;
    tone(160, 0, 0.09, { type: "sine", gain: 0.16 });
  },
  fold(): void {
    if (muted) return;
    tone(300, 0, 0.12, { type: "triangle", gain: 0.1 });
    tone(180, 0.07, 0.14, { type: "triangle", gain: 0.1 });
  },
  win(): void {
    if (muted) return;
    tone(523, 0, 0.18, { type: "sine", gain: 0.18 });
    tone(659, 0.09, 0.18, { type: "sine", gain: 0.18 });
    tone(784, 0.18, 0.26, { type: "sine", gain: 0.2 });
  },
  lose(): void {
    if (muted) return;
    tone(330, 0, 0.18, { type: "sine", gain: 0.14 });
    tone(247, 0.12, 0.28, { type: "sine", gain: 0.14 });
  },
  click(): void {
    if (muted) return;
    tone(660, 0, 0.04, { type: "square", gain: 0.05 });
  },
};
