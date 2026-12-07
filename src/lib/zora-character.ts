import type { ZoraCharacterState, ZoraReaction } from './types';

interface EyeParams {
  sweep: number;
  direction: number;
  radius: number;
  strokeWidth: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
  color: [number, number, number];
}

const COLORS: Record<'idle' | 'thinking' | 'attention', [number, number, number]> = {
  idle: [79, 227, 242],       // #4FE3F2
  thinking: [138, 77, 255],   // #8A4DFF
  attention: [245, 166, 35],  // #F5A623
};

export const STATE_LABELS: Record<ZoraCharacterState, string> = {
  idle: 'En reposo',
  thinking: 'Pensando',
  happy: 'Contenta',
  curious: 'Curiosa',
  attention: 'Atención',
  voice: 'Modo Voz',
  sleeping: 'Dormida',
};

function baseEye(overrides: Partial<EyeParams> = {}): EyeParams {
  return {
    sweep: 270,
    direction: 270,
    radius: 1.0,
    strokeWidth: 0.35,
    offsetX: 0,
    offsetY: 0,
    opacity: 1,
    color: [...COLORS.idle],
    ...overrides,
  };
}

function getTargetEyes(state: ZoraCharacterState, stateElapsedS: number): [EyeParams, EyeParams] {
  switch (state) {
    case 'idle':
      return [baseEye(), baseEye()];
    case 'thinking': {
      const t = stateElapsedS % 6.8;
      const c = COLORS.thinking;
      if (t < 1.6) {
        const e = baseEye({ sweep: 170, offsetX: 0.23, offsetY: -0.19, color: c });
        return [e, { ...e }];
      }
      if (t < 3.2) {
        return [
          baseEye({ sweep: 270, offsetX: 0.35, offsetY: -0.08, color: c }),
          baseEye({ sweep: 120, offsetX: 0.35, offsetY: 0.04, color: c }),
        ];
      }
      if (t < 3.6) {
        const e = baseEye({ sweep: 220, color: c });
        return [e, { ...e }];
      }
      if (t < 5.2) {
        return [
          baseEye({ sweep: 120, offsetX: -0.35, offsetY: 0.04, color: c }),
          baseEye({ sweep: 270, offsetX: -0.35, offsetY: -0.08, color: c }),
        ];
      }
      if (t < 5.6) {
        const e = baseEye({ sweep: 230, color: c });
        return [e, { ...e }];
      }
      const e = baseEye({ sweep: 240, color: c });
      return [e, { ...e }];
    }
    case 'happy': {
      const e = baseEye({ sweep: 150, strokeWidth: 0.42, offsetY: -0.23 });
      return [e, { ...e }];
    }
    case 'curious': {
      const swapped = stateElapsedS >= 2.0;
      return [
        baseEye({ sweep: swapped ? 200 : 320 }),
        baseEye({ sweep: swapped ? 320 : 200 }),
      ];
    }
    case 'attention': {
      const e = baseEye({ sweep: 360, radius: 0.92, color: COLORS.attention });
      return [e, { ...e }];
    }
    case 'voice': {
      const e = baseEye({ radius: 0.85, strokeWidth: 0.27, opacity: 0.75 });
      return [e, { ...e }];
    }
    case 'sleeping': {
      const e = baseEye({ sweep: 120, direction: 90, strokeWidth: 0.27, opacity: 0.45, offsetY: 0.23 });
      return [e, { ...e }];
    }
  }
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function blinkMultAt(ageS: number): number {
  if (ageS < 0) return 1;
  if (ageS < 0.05) return 1 - ageS / 0.05;
  if (ageS < 0.09) return 0;
  if (ageS < 0.16) return (ageS - 0.09) / 0.07;
  return 1;
}

function arcPath(cx: number, cy: number, r: number, dirDeg: number, sweepDeg: number): string {
  const clamped = Math.max(0.5, Math.min(359.9, sweepDeg));
  const startDeg = dirDeg - clamped / 2;
  const endDeg = startDeg + clamped;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(startDeg));
  const y1 = cy + r * Math.sin(toRad(startDeg));
  const x2 = cx + r * Math.cos(toRad(endDeg));
  const y2 = cy + r * Math.sin(toRad(endDeg));
  const largeArc = clamped > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

// Pure-sine Web Audio cues from docs/design/character/reactions.json
type ToneSpec = { fromHz: number; toHz: number; durationS: number; gain: number; delayS: number };
const SOUNDS: Record<string, ToneSpec[]> = {
  ignition: [
    { fromHz: 330, toHz: 330, durationS: 0.12, gain: 0.06, delayS: 0 },
    { fromHz: 495, toHz: 495, durationS: 0.18, gain: 0.06, delayS: 0.12 },
  ],
  tick: [{ fromHz: 1500, toHz: 1100, durationS: 0.05, gain: 0.05, delayS: 0 }],
  celebrate: [
    { fromHz: 523, toHz: 523, durationS: 0.13, gain: 0.05, delayS: 0 },
    { fromHz: 659, toHz: 659, durationS: 0.13, gain: 0.05, delayS: 0.09 },
    { fromHz: 784, toHz: 784, durationS: 0.13, gain: 0.05, delayS: 0.18 },
  ],
  attention: [
    { fromHz: 220, toHz: 220, durationS: 0.14, gain: 0.07, delayS: 0 },
    { fromHz: 220, toHz: 220, durationS: 0.14, gain: 0.07, delayS: 0.26 },
  ],
  remember: [
    { fromHz: 880, toHz: 880, durationS: 0.05, gain: 0.04, delayS: 0 },
    { fromHz: 1175, toHz: 1175, durationS: 0.05, gain: 0.04, delayS: 0.07 },
  ],
};

export class ZoraCharacterEngine {
  private leftPath: SVGPathElement;
  private rightPath: SVGPathElement;
  private state: ZoraCharacterState = 'idle';
  private curL: EyeParams = baseEye();
  private curR: EyeParams = baseEye();
  private elapsedTotalS = 0;
  private stateElapsedS = 0;
  private lastTs = 0;
  private rafId = 0;
  private blinkStarts: number[] = [];
  private nextAutoBlinkS = 3.5;
  private lastThinkingBlinkPhase = -1;
  private soundEnabled = true;
  private audioCtx: AudioContext | null = null;
  private onStateChange?: (state: ZoraCharacterState) => void;

  private readonly R = 28;
  private readonly centerY = 58;
  private readonly leftCX = 130 - 2 * 28;
  private readonly rightCX = 130 + 2 * 28;

  constructor(
    leftPath: SVGPathElement,
    rightPath: SVGPathElement,
    onStateChange?: (state: ZoraCharacterState) => void,
  ) {
    this.leftPath = leftPath;
    this.rightPath = rightPath;
    this.onStateChange = onStateChange;
  }

  start(): void {
    this.lastTs = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.tick(dt);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  setState(next: ZoraCharacterState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateElapsedS = 0;
    this.lastThinkingBlinkPhase = -1;
    this.onStateChange?.(next);
  }

  triggerTap(): void {
    if (this.state === 'voice') return;
    this.blinkStarts.push(this.elapsedTotalS, this.elapsedTotalS + 0.26);
    this.playSound('tick');
  }

  triggerReaction(reaction: ZoraReaction): void {
    if (reaction === 'celebrate') {
      this.playSound('celebrate');
    } else if (reaction === 'remember') {
      this.playSound('remember');
    } else if (reaction === 'attention') {
      this.playSound('attention');
    }
  }

  private playSound(name: keyof typeof SOUNDS): void {
    if (!this.soundEnabled || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const now = this.audioCtx.currentTime;
      for (const spec of SOUNDS[name]) {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        const start = now + spec.delayS;
        osc.frequency.setValueAtTime(spec.fromHz, start);
        if (spec.toHz !== spec.fromHz) {
          osc.frequency.exponentialRampToValueAtTime(spec.toHz, start + spec.durationS);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(spec.gain, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + spec.durationS);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(start);
        osc.stop(start + spec.durationS + 0.02);
      }
    } catch {
      // Ignore audio autoplay restrictions
    }
  }

  private lerpEye(cur: EyeParams, tgt: EyeParams, f: number): void {
    cur.sweep += (tgt.sweep - cur.sweep) * f;
    cur.direction += (tgt.direction - cur.direction) * f;
    cur.radius += (tgt.radius - cur.radius) * f;
    cur.strokeWidth += (tgt.strokeWidth - cur.strokeWidth) * f;
    cur.offsetX += (tgt.offsetX - cur.offsetX) * f;
    cur.offsetY += (tgt.offsetY - cur.offsetY) * f;
    cur.opacity += (tgt.opacity - cur.opacity) * f;
    cur.color[0] += (tgt.color[0] - cur.color[0]) * f;
    cur.color[1] += (tgt.color[1] - cur.color[1]) * f;
    cur.color[2] += (tgt.color[2] - cur.color[2]) * f;
  }

  private tick(dt: number): void {
    this.elapsedTotalS += dt;
    this.stateElapsedS += dt;

    // Ignition sweep (0.95s: 0 -> 1.12 -> 1.0)
    let appearSweep = 1;
    let appearOpacity = 1;
    if (this.elapsedTotalS < 0.95) {
      const u = this.elapsedTotalS / 0.95;
      appearSweep = u < 0.6 ? 1.12 * easeInOutQuad(u / 0.6) : 1.12 - 0.12 * easeInOutQuad((u - 0.6) / 0.4);
      appearOpacity = Math.min(1, u / 0.25);
    }

    if (this.state === 'thinking') {
      const loopS = this.stateElapsedS % 6.8;
      const phase = loopS >= 5.2 ? 2 : loopS >= 3.2 ? 1 : loopS >= 1.2 ? 0 : -1;
      if (phase !== -1 && phase !== this.lastThinkingBlinkPhase) {
        this.lastThinkingBlinkPhase = phase;
        this.blinkStarts.push(this.elapsedTotalS, this.elapsedTotalS + 0.26);
      } else if (loopS < 1.2) {
        this.lastThinkingBlinkPhase = -1;
      }
    }

    const autoBlink = this.state === 'idle' || this.state === 'happy' || this.state === 'curious';
    if (autoBlink && this.elapsedTotalS >= this.nextAutoBlinkS) {
      this.blinkStarts.push(this.elapsedTotalS);
      if (Math.random() < 0.35) this.blinkStarts.push(this.elapsedTotalS + 0.26);
      this.nextAutoBlinkS = this.elapsedTotalS + 3 + Math.random() * 3;
    }

    let blinkMult = 1;
    this.blinkStarts = this.blinkStarts.filter((s) => this.elapsedTotalS - s <= 0.18);
    for (const s of this.blinkStarts) {
      const age = this.elapsedTotalS - s;
      if (age >= 0) blinkMult = Math.min(blinkMult, blinkMultAt(age));
    }

    const [tgtL, tgtR] = getTargetEyes(this.state, this.stateElapsedS);
    const f = Math.min(1, dt * 6);
    this.lerpEye(this.curL, tgtL, f);
    this.lerpEye(this.curR, tgtR, f);

    const breatheMap: Record<ZoraCharacterState, [number, number]> = {
      idle: [0.08, 0.5],
      happy: [0.05, 0.8],
      curious: [0.06, 0.7],
      attention: [0.25, 1.2],
      sleeping: [0.1, 0.25],
      thinking: [0, 0],
      voice: [0, 0],
    };
    const [amp, hz] = breatheMap[this.state];
    const breatheMult = amp > 0 ? 1 - amp * (0.5 + 0.5 * Math.sin(2 * Math.PI * hz * this.elapsedTotalS)) : 1;

    this.renderEye(this.leftPath, this.curL, this.leftCX, appearSweep, appearOpacity * blinkMult * breatheMult);
    this.renderEye(this.rightPath, this.curR, this.rightCX, appearSweep, appearOpacity * blinkMult * breatheMult);
  }

  private renderEye(
    el: SVGPathElement,
    eye: EyeParams,
    baseCX: number,
    sweepMult: number,
    opacityMult: number,
  ): void {
    const cx = baseCX + eye.offsetX * this.R;
    const cy = this.centerY + eye.offsetY * this.R;
    const r = this.R * eye.radius;
    const sw = this.R * eye.strokeWidth;
    const sweep = eye.sweep * sweepMult;
    const opacity = Math.max(0, Math.min(1, eye.opacity * opacityMult));
    const rgb = `rgb(${Math.round(eye.color[0])}, ${Math.round(eye.color[1])}, ${Math.round(eye.color[2])})`;

    el.setAttribute('d', arcPath(cx, cy, r, eye.direction, sweep));
    el.setAttribute('stroke', rgb);
    el.setAttribute('stroke-width', sw.toFixed(2));
    el.setAttribute('stroke-opacity', opacity.toFixed(3));
  }
}
