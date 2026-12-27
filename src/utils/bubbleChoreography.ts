export type BubbleTier = 'tiny' | 'small' | 'medium' | 'hero';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BubbleSeed {
  id: number;
  tier: BubbleTier;
  radius: number;
  colorHex: string;
  baseOpacity: number;
  startPos: Vec3;
  assembledPos: Vec3;
  dispersePos: Vec3;
  rotSpeed: Vec3;
  timingOffset: number;
  orbitPhase: number;
  orbitRadiusBoost: number;
  brightness: number;
}

export interface BubbleTransform {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  opacity: number;
}

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export interface StageCopyItem {
  id: string;
  eyebrow: string;
  headline: string;
  subline: string;
  start: number;
  peakStart: number;
  peakEnd: number;
  end: number;
  position: 'center' | 'top' | 'bottom';
}

export interface SceneMetrics {
  connectionOpacity: number;
  coreGlow: number;
  coreScale: number;
  invoiceProgress: number;
  invoiceOpacity: number;
  invoiceScale: number;
  paymentConfirmProgress: number;
  orbitProgress: number;
  dissolveBurst: number;
  backdropFade: number;
}

export const SCROLL_STAGE_COPY: StageCopyItem[] = [
  {
    id: 'scattered',
    eyebrow: 'BillMate AI · Intelligent Finance',
    headline: 'Managing Money Should Feel Effortless.',
    subline: 'Scroll to watch your financial workflow assemble in real time.',
    start: 0.0,
    peakStart: 0.0,
    peakEnd: 0.14,
    end: 0.22,
    position: 'center',
  },
  {
    id: 'gathering',
    eyebrow: 'Connecting Workflows',
    headline: 'Every Invoice. One Intelligent Platform.',
    subline: 'Bills, GST math, clients, and receipts unite into one source of truth.',
    start: 0.18,
    peakStart: 0.24,
    peakEnd: 0.36,
    end: 0.44,
    position: 'top',
  },
  {
    id: 'assembled',
    eyebrow: 'Unified Core',
    headline: 'Meet BillMate AI.',
    subline: 'Built for Indian freelancers, agencies, retailers, and growing businesses.',
    start: 0.39,
    peakStart: 0.43,
    peakEnd: 0.51,
    end: 0.57,
    position: 'top',
  },
  {
    id: 'invoice',
    eyebrow: 'Smart GST Invoicing',
    headline: 'Create. Track. Get Paid.',
    subline: 'Branded glass-crisp invoices with exact CGST, SGST, and IGST breakdowns.',
    start: 0.52,
    peakStart: 0.56,
    peakEnd: 0.65,
    end: 0.71,
    position: 'top',
  },
  {
    id: 'paid',
    eyebrow: 'Verified Settlement',
    headline: 'Payments, Without The Chaos.',
    subline: 'UPI QR codes, partial receipts, and automatic balance tracking.',
    start: 0.67,
    peakStart: 0.70,
    peakEnd: 0.78,
    end: 0.84,
    position: 'top',
  },
  {
    id: 'disassembly',
    eyebrow: 'Ready For Your Business',
    headline: 'Your Business. In Better Control.',
    subline: 'Explore every live tool below — 100% free with your own real data.',
    start: 0.81,
    peakStart: 0.85,
    peakEnd: 0.94,
    end: 1.0,
    position: 'center',
  },
];

const PALETTE_HEX = [
  '#3B82F6', // electric blue
  '#67E8F9', // cyan
  '#F8FAFC', // soft white
  '#8B5CF6', // violet accent
  '#60A5FA', // sky blue
  '#22D3EE', // bright cyan
];

/** Deterministic seeded PRNG (mulberry32). */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 4);
}

export function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

/** Generate evenly distributed points on a Fibonacci sphere. */
export function generateFibonacciSpherePoints(count: number, radius: number): Vec3[] {
  const points: Vec3[] = [];
  const n = Math.max(1, count);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
    const radial = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    points.push({
      x: Math.cos(theta) * radial * radius,
      y: y * radius,
      z: Math.sin(theta) * radial * radius,
    });
  }
  return points;
}

/** Deterministically build bubble descriptors for any count (desktop 72, tablet 52, mobile 36). */
export function createBubbleSeeds(count: number, seed = 202604): BubbleSeed[] {
  const rng = createSeededRandom(seed);
  const safeCount = Math.max(12, Math.round(count));
  const sphereBase = generateFibonacciSpherePoints(safeCount, 1);

  return Array.from({ length: safeCount }, (_, id) => {
    const rRoll = rng();
    let tier: BubbleTier = 'small';
    let radius = 0.16;
    if (rRoll > 0.89) {
      tier = 'hero';
      radius = 0.34 + rng() * 0.14;
    } else if (rRoll > 0.62) {
      tier = 'medium';
      radius = 0.21 + rng() * 0.09;
    } else if (rRoll > 0.22) {
      tier = 'small';
      radius = 0.12 + rng() * 0.06;
    } else {
      tier = 'tiny';
      radius = 0.055 + rng() * 0.04;
    }

    const dir = sphereBase[id];

    // Scattered starting space — wide hollow outer field so central area starts clean
    const startShell = tier === 'hero' ? 4.8 + rng() * 2.2 : 4.2 + rng() * 3.1;
    const startAngleOffset = (rng() - 0.5) * 0.85;
    let sx = (dir.x * Math.cos(startAngleOffset) - dir.z * Math.sin(startAngleOffset)) * startShell * 1.24;
    let sy = dir.y * startShell * 0.88 + (rng() - 0.5) * 1.4;
    let sz = (dir.x * Math.sin(startAngleOffset) + dir.z * Math.cos(startAngleOffset)) * startShell * 0.96;
    const startLen = Math.hypot(sx, sy, sz);
    if (startLen < 4.1) {
      const boost = 4.1 / Math.max(0.001, startLen);
      sx *= boost;
      sy *= boost;
      sz *= boost;
    }

    // Assembled Fibonacci sphere with subtle layered shell separation to reduce overlaps
    const shellLayer =
      tier === 'hero'
        ? 2.2 + rng() * 0.3
        : tier === 'medium'
          ? 1.98 + rng() * 0.36
          : tier === 'small'
            ? 1.72 + rng() * 0.42
            : 2.38 + rng() * 0.34;

    const assembledPos: Vec3 = {
      x: dir.x * shellLayer,
      y: dir.y * shellLayer * 0.96,
      z: dir.z * shellLayer,
    };

    // Outward disassembly vectors (spread farther in XY for dramatic exit)
    const disperseScale = 5.4 + rng() * 3.8;
    const dispersePos: Vec3 = {
      x: dir.x * disperseScale * 1.22 + (rng() - 0.5) * 1.4,
      y: dir.y * disperseScale * 0.95 + (rng() - 0.5) * 1.4,
      z: dir.z * disperseScale * 1.05 + (rng() - 0.5) * 1.6,
    };

    const colorHex = PALETTE_HEX[id % PALETTE_HEX.length];
    const baseOpacity =
      tier === 'hero'
        ? 0.58 + rng() * 0.16
        : tier === 'medium'
          ? 0.48 + rng() * 0.2
          : tier === 'small'
            ? 0.42 + rng() * 0.22
            : 0.36 + rng() * 0.26;

    return {
      id,
      tier,
      radius,
      colorHex,
      baseOpacity,
      startPos: { x: sx, y: sy, z: sz },
      assembledPos,
      dispersePos,
      rotSpeed: {
        x: (rng() - 0.5) * 2.4,
        y: (rng() - 0.5) * 2.8,
        z: (rng() - 0.5) * 2.0,
      },
      timingOffset: rng() * 0.08,
      orbitPhase: rng() * Math.PI * 2,
      orbitRadiusBoost: tier === 'hero' ? 1.18 : tier === 'tiny' ? 1.32 : 1.08,
      brightness: 0.8 + rng() * 0.4,
    };
  });
}

/**
 * Pure deterministic bubble state for any scroll progress [0..1].
 * Calling with the same progress always yields the exact same position, scale, rotation, and opacity.
 */
export function evaluateBubbleState(bubble: BubbleSeed, rawProgress: number): BubbleTransform {
  const p = clamp01(rawProgress);

  // Stage 1: Gather from scattered -> Fibonacci sphere (0.04..0.44 with per-bubble stagger)
  const assembleStart = 0.04 + bubble.timingOffset;
  const assembleEnd = 0.38 + bubble.timingOffset;
  const gatherT = easeInOutCubic(smoothstep(assembleStart, assembleEnd, p));

  // Base gathered position
  let x = lerp(bubble.startPos.x, bubble.assembledPos.x, gatherT);
  let y = lerp(bubble.startPos.y, bubble.assembledPos.y, gatherT);
  let z = lerp(bubble.startPos.z, bubble.assembledPos.z, gatherT);

  // Subtle ambient swirl synchronized strictly to scroll progress (never time drift)
  const swirlAngle = smoothstep(0.0, 0.78, p) * (0.45 + bubble.timingOffset * 3.0) + p * 0.55;
  const cosS = Math.cos(swirlAngle);
  const sinS = Math.sin(swirlAngle);
  const rx = x * cosS - z * sinS;
  const rz = x * sinS + z * cosS;
  x = rx;
  z = rz;

  // Stage 2: Open up radially during invoice showcase (0.48..0.76) so glass card reads cleanly
  const openEnvelope = smoothstep(0.46, 0.58, p) * (1 - smoothstep(0.75, 0.85, p));
  const radialExpand = 1 + openEnvelope * (bubble.orbitRadiusBoost - 0.62);
  x *= radialExpand;
  y *= 1 + openEnvelope * 0.16;
  z *= radialExpand;

  // Push bubbles directly in front of the center slightly outward along X during invoice view
  if (openEnvelope > 0.001 && z > 0.3) {
    const centerDist = Math.hypot(x, y);
    if (centerDist < 2.2) {
      const nudge = (1 - centerDist / 2.2) * openEnvelope * 1.45;
      x += (x >= 0 ? 1 : -1) * nudge;
      z -= openEnvelope * 0.9;
    }
  }

  // Gentle scroll-linked vertical wave inside the orbit stage
  const orbitWave = Math.sin(p * Math.PI * 3 + bubble.orbitPhase) * 0.14 * gatherT;
  y += orbitWave;

  // Stage 3: Disassemble smoothly outward (0.74..0.98)
  const disperseStart = 0.74 + bubble.timingOffset * 0.55;
  const disperseEnd = 0.94 + bubble.timingOffset * 0.45;
  const disperseT = easeInOutCubic(smoothstep(disperseStart, Math.min(1, disperseEnd), p));

  x = lerp(x, bubble.dispersePos.x, disperseT);
  y = lerp(y, bubble.dispersePos.y, disperseT);
  z = lerp(z, bubble.dispersePos.z, disperseT);

  // Scale subtly grows when assembled, shrinks on exit
  const assemblePulse = 1 + Math.sin(gatherT * Math.PI) * 0.08 + openEnvelope * 0.06;
  const exitScale = lerp(1, 0.36, disperseT);
  const scale = bubble.radius * assemblePulse * exitScale;

  // Opacity: gentle fade-in on very start, strong in cluster, smooth fade-out at 0.80..0.99
  const fadeOut = 1 - smoothstep(0.80 + bubble.timingOffset * 0.45, 0.98, p);
  const opacity = bubble.baseOpacity * (0.72 + 0.28 * gatherT) * fadeOut;

  return {
    x,
    y,
    z,
    scale,
    rotX: bubble.rotSpeed.x * p * Math.PI,
    rotY: bubble.rotSpeed.y * p * Math.PI,
    rotZ: bubble.rotSpeed.z * p * Math.PI,
    opacity,
  };
}

/** Smooth scroll-controlled camera choreography. */
export function evaluateCameraState(rawProgress: number, isMobile = false): CameraPose {
  const p = clamp01(rawProgress);
  const mobilePull = isMobile ? 1.9 : 0;

  // 0.00 -> 0.40: Wide framing zooms smoothly inward into the assembled sphere
  const zoomInT = easeInOutCubic(smoothstep(0.0, 0.42, p));
  // 0.48 -> 0.74: Slight gentle focus forward for invoice clarity
  const focusT = smoothstep(0.46, 0.58, p) * (1 - smoothstep(0.74, 0.84, p));
  // 0.76 -> 1.00: Pull back for dramatic disassembly exit
  const pullBackT = easeInOutCubic(smoothstep(0.76, 1.0, p));

  let z = lerp(10.8, 6.9, zoomInT) - focusT * 0.55 + pullBackT * 4.4 + mobilePull;
  const orbitAngle = Math.sin(p * Math.PI * 1.15) * 0.36 * (1 - focusT * 0.65);
  const x = Math.sin(orbitAngle) * (1.2 + pullBackT * 0.8);
  const y = lerp(0.55, 0.08, zoomInT) + Math.sin(p * Math.PI * 2) * 0.16 + pullBackT * 0.35;

  // Clamp near plane safety
  z = Math.max(4.8, z);

  return {
    x,
    y,
    z,
    lookX: 0,
    lookY: focusT * 0.06,
    lookZ: 0,
  };
}

/** Unified deterministic visual metrics driving connections, glow, invoice, and payment badge. */
export function evaluateSceneMetrics(rawProgress: number): SceneMetrics {
  const p = clamp01(rawProgress);

  const connectionIn = smoothstep(0.18, 0.32, p);
  const connectionOut = 1 - smoothstep(0.56, 0.78, p);
  const connectionOpacity = connectionIn * connectionOut;

  const coreGlow =
    smoothstep(0.12, 0.44, p) * (1 - smoothstep(0.8, 0.98, p)) * 0.92;

  const coreScale =
    lerp(0.35, 1.0, easeOutQuart(smoothstep(0.16, 0.44, p))) *
    (1 + smoothstep(0.78, 0.96, p) * 0.45);

  const invoiceIn = easeOutQuart(smoothstep(0.47, 0.58, p));
  const invoiceOut = smoothstep(0.77, 0.88, p);
  const invoiceOpacity = clamp01(invoiceIn * (1 - invoiceOut));
  const invoiceScale = lerp(0.74, 1.0, invoiceIn) * lerp(1.0, 0.82, invoiceOut);

  const paymentIn = easeOutQuart(smoothstep(0.64, 0.72, p));
  const paymentOut = smoothstep(0.78, 0.86, p);
  const paymentConfirmProgress = clamp01(paymentIn * (1 - paymentOut));

  const orbitProgress = smoothstep(0.46, 0.56, p) * (1 - smoothstep(0.79, 0.88, p));
  const dissolveBurst = Math.sin(smoothstep(0.76, 0.90, p) * Math.PI);
  const backdropFade = 1 - smoothstep(0.9, 1.0, p);

  return {
    connectionOpacity,
    coreGlow,
    coreScale,
    invoiceProgress: invoiceIn,
    invoiceOpacity,
    invoiceScale,
    paymentConfirmProgress,
    orbitProgress,
    dissolveBurst,
    backdropFade,
  };
}

/** Per-stage text opacity and vertical offset for smooth blur-to-sharp transitions. */
export function evaluateCopyItemState(
  item: StageCopyItem,
  rawProgress: number
): { opacity: number; translateY: number; blurPx: number; active: boolean } {
  const p = clamp01(rawProgress);

  // First stage starts fully visible at 0% so initial paint is razor-sharp immediately
  const fadeIn =
    item.start === 0 && item.peakStart === 0
      ? 1
      : smoothstep(item.start, item.peakStart, p);
  // Last stage stays strong near the bottom until the container unpins
  const fadeOut =
    item.end === 1 && item.peakEnd >= 0.92
      ? 1 - smoothstep(0.97, 1.0, p) * 0.2
      : 1 - smoothstep(item.peakEnd, item.end, p);

  const opacity = clamp01(fadeIn * fadeOut);
  const entering = 1 - fadeIn;
  const exiting = 1 - fadeOut;
  const translateY = entering * 18 - exiting * 14;
  const blurPx = Math.round((1 - opacity) * 8 * 10) / 10;

  return {
    opacity,
    translateY,
    blurPx,
    active: opacity > 0.02,
  };
}
