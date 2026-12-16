import type { SceneShapeKey } from "./scenes-config";

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ShapeBuffer = {
  positions: Float32Array;
  colorMix: Float32Array;
};

export function generateShapeBuffer(shape: SceneShapeKey, count: number): ShapeBuffer {
  const positions = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const rand = createRng(
    shape === "orb"
      ? 101
      : shape === "tree"
        ? 202
        : shape === "constellation"
          ? 303
          : shape === "cube"
            ? 404
            : 505,
  );

  if (shape === "orb" || shape === "unified_orb") {
    const isUnified = shape === "unified_orb";
    const shellCount = Math.floor(count * 0.72);
    const ringCount = Math.floor(count * 0.16);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      if (i < shellCount) {
        const t = (i + 0.5) / shellCount;
        const y = 1 - 2 * t;
        const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        const baseR = isUnified ? 1.72 : 1.85;
        const jitter = (rand() - 0.5) * (isUnified ? 0.14 : 0.24);
        const r = baseR + jitter;
        positions[idx] = Math.cos(theta) * radiusAtY * r;
        positions[idx + 1] = y * r;
        positions[idx + 2] = Math.sin(theta) * radiusAtY * r;
        colorMix[i] = 0.2 + rand() * 0.55;
      } else if (i < shellCount + ringCount) {
        const angle = rand() * Math.PI * 2;
        const ringR = (isUnified ? 2.25 : 2.55) + (rand() - 0.5) * 0.28;
        const tilt = 0.36;
        const rx = Math.cos(angle) * ringR;
        const rz = Math.sin(angle) * ringR;
        positions[idx] = rx;
        positions[idx + 1] = rz * Math.sin(tilt) + (rand() - 0.5) * 0.08;
        positions[idx + 2] = rz * Math.cos(tilt);
        colorMix[i] = 0.75 + rand() * 0.25;
      } else {
        // Inner nucleus + ambient field
        const u = rand();
        const v = rand();
        const theta = u * 2 * Math.PI;
        const phi = Math.acos(2 * v - 1);
        const r = rand() < 0.55 ? 0.35 + rand() * 0.65 : 2.8 + rand() * 2.4;
        positions[idx] = r * Math.sin(phi) * Math.cos(theta);
        positions[idx + 1] = r * Math.cos(phi);
        positions[idx + 2] = r * Math.sin(phi) * Math.sin(theta);
        colorMix[i] = r < 1.2 ? 0.9 : 0.1 + rand() * 0.4;
      }
    }
    return { positions, colorMix };
  }

  if (shape === "tree") {
    // Branching organic tree rising from floor ripples
    type Segment = { ax: number; ay: number; az: number; bx: number; by: number; bz: number; depth: number };
    const segments: Segment[] = [];

    function addBranch(
      x: number,
      y: number,
      z: number,
      dx: number,
      dy: number,
      dz: number,
      length: number,
      depth: number,
    ) {
      const nx = x + dx * length;
      const ny = y + dy * length;
      const nz = z + dz * length;
      segments.push({ ax: x, ay: y, az: z, bx: nx, by: ny, bz: nz, depth });
      if (depth >= 4) return;
      const children = depth === 0 ? 4 : 3;
      for (let c = 0; c < children; c++) {
        const azimuth = (c / children) * Math.PI * 2 + depth * 0.85 + (rand() - 0.5) * 0.35;
        const spread = 0.42 + depth * 0.09;
        const ndx = dx * 0.55 + Math.cos(azimuth) * spread;
        const ndy = Math.max(0.32, dy * 0.78 + (rand() - 0.2) * 0.2);
        const ndz = dz * 0.55 + Math.sin(azimuth) * spread;
        const mag = Math.hypot(ndx, ndy, ndz) || 1;
        addBranch(nx, ny, nz, ndx / mag, ndy / mag, ndz / mag, length * (0.68 + rand() * 0.1), depth + 1);
      }
    }

    addBranch(0, -1.95, 0, 0, 1, 0, 1.35, 0);

    const branchParticleCount = Math.floor(count * 0.56);
    const canopyCount = Math.floor(count * 0.32);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      if (i < branchParticleCount) {
        const seg = segments[Math.floor(rand() * segments.length)];
        const t = rand();
        const spread = Math.max(0.025, 0.14 - seg.depth * 0.024);
        positions[idx] = seg.ax + (seg.bx - seg.ax) * t + (rand() - 0.5) * spread;
        positions[idx + 1] = seg.ay + (seg.by - seg.ay) * t + (rand() - 0.5) * spread;
        positions[idx + 2] = seg.az + (seg.bz - seg.az) * t + (rand() - 0.5) * spread;
        colorMix[i] = Math.min(1, 0.2 + seg.depth * 0.18 + rand() * 0.15);
      } else if (i < branchParticleCount + canopyCount) {
        const tipSegs = segments.filter((s) => s.depth >= 3);
        const anchor = tipSegs[Math.floor(rand() * tipSegs.length)] || segments[0];
        const a = rand() * Math.PI * 2;
        const r = 0.12 + rand() * 0.55;
        positions[idx] = anchor.bx + Math.cos(a) * r;
        positions[idx + 1] = anchor.by + (rand() - 0.35) * 0.45;
        positions[idx + 2] = anchor.bz + Math.sin(a) * r;
        colorMix[i] = 0.65 + rand() * 0.35;
      } else {
        // Expanding floor rings beneath tree
        const ringIdx = Math.floor(rand() * 3);
        const radius = 1.2 + ringIdx * 0.72 + (rand() - 0.5) * 0.1;
        const a = rand() * Math.PI * 2;
        positions[idx] = Math.cos(a) * radius;
        positions[idx + 1] = -2.0 + (rand() - 0.5) * 0.05;
        positions[idx + 2] = Math.sin(a) * radius;
        colorMix[i] = 0.35 + rand() * 0.45;
      }
    }
    return { positions, colorMix };
  }

  if (shape === "constellation") {
    // Winding execution path + task nodes
    const nodes: [number, number, number][] = [
      [-2.3, -1.15, 0.5],
      [-1.4, -0.55, -0.35],
      [-0.55, 0.15, 0.45],
      [0.35, -0.25, -0.5],
      [1.25, 0.65, 0.35],
      [2.15, 1.15, -0.2],
      [-0.95, 1.15, -0.55],
      [0.85, -1.1, 0.6],
    ];

    const pathCount = Math.floor(count * 0.45);
    const nodeCount = Math.floor(count * 0.38);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      if (i < pathCount) {
        const t = rand();
        const segFloat = t * (nodes.length - 3);
        const segIdx = Math.min(nodes.length - 4, Math.floor(segFloat));
        const localT = segFloat - segIdx;
        const a = nodes[segIdx];
        const b = nodes[segIdx + 1];
        positions[idx] = a[0] + (b[0] - a[0]) * localT + (rand() - 0.5) * 0.12;
        positions[idx + 1] = a[1] + (b[1] - a[1]) * localT + Math.sin(localT * Math.PI) * 0.18 + (rand() - 0.5) * 0.1;
        positions[idx + 2] = a[2] + (b[2] - a[2]) * localT + (rand() - 0.5) * 0.12;
        colorMix[i] = 0.35 + rand() * 0.45;
      } else if (i < pathCount + nodeCount) {
        const node = nodes[Math.floor(rand() * nodes.length)];
        const u = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const r = Math.pow(rand(), 0.5) * 0.38;
        positions[idx] = node[0] + r * Math.sin(phi) * Math.cos(u);
        positions[idx + 1] = node[1] + r * Math.cos(phi);
        positions[idx + 2] = node[2] + r * Math.sin(phi) * Math.sin(u);
        colorMix[i] = 0.72 + rand() * 0.28;
      } else {
        // Orbiting constellation dust
        const angle = rand() * Math.PI * 2;
        const r = 1.6 + rand() * 2.1;
        positions[idx] = Math.cos(angle) * r;
        positions[idx + 1] = (rand() - 0.5) * 2.2;
        positions[idx + 2] = Math.sin(angle) * r;
        colorMix[i] = 0.15 + rand() * 0.45;
      }
    }
    return { positions, colorMix };
  }

  // "cube" — glowing wireframe cube + internal neural lattice
  const half = 1.45;
  const corners: [number, number, number][] = [
    [-half, -half, -half],
    [half, -half, -half],
    [half, half, -half],
    [-half, half, -half],
    [-half, -half, half],
    [half, -half, half],
    [half, half, half],
    [-half, half, half],
  ];
  const edges: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];

  const edgeCount = Math.floor(count * 0.54);
  const latticeCount = Math.floor(count * 0.34);

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    if (i < edgeCount) {
      const [c1, c2] = edges[Math.floor(rand() * edges.length)];
      const p1 = corners[c1];
      const p2 = corners[c2];
      const t = rand();
      const jitter = 0.045;
      positions[idx] = p1[0] + (p2[0] - p1[0]) * t + (rand() - 0.5) * jitter;
      positions[idx + 1] = p1[1] + (p2[1] - p1[1]) * t + (rand() - 0.5) * jitter;
      positions[idx + 2] = p1[2] + (p2[2] - p1[2]) * t + (rand() - 0.5) * jitter;
      colorMix[i] = 0.68 + rand() * 0.32;
    } else if (i < edgeCount + latticeCount) {
      // Internal 3x3x3 neural node clusters & connections
      const gx = (Math.floor(rand() * 3) - 1) * 0.72;
      const gy = (Math.floor(rand() * 3) - 1) * 0.72;
      const gz = (Math.floor(rand() * 3) - 1) * 0.72;
      const spread = rand() < 0.7 ? 0.16 : 0.48;
      positions[idx] = gx + (rand() - 0.5) * spread;
      positions[idx + 1] = gy + (rand() - 0.5) * spread;
      positions[idx + 2] = gz + (rand() - 0.5) * spread;
      colorMix[i] = 0.25 + rand() * 0.65;
    } else {
      // Subtle ambient outer aura
      const angle = rand() * Math.PI * 2;
      const r = 2.1 + rand() * 1.3;
      positions[idx] = Math.cos(angle) * r;
      positions[idx + 1] = (rand() - 0.5) * 2.8;
      positions[idx + 2] = Math.sin(angle) * r;
      colorMix[i] = 0.1 + rand() * 0.45;
    }
  }

  return { positions, colorMix };
}
