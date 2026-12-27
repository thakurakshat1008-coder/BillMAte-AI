import * as THREE from 'three';
import type { BubbleSeed } from '../../utils/bubbleChoreography';

/** Procedural soft radial glow sprite texture (zero external files). */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(248, 250, 252, 1)');
  grad.addColorStop(0.22, 'rgba(103, 232, 249, 0.85)');
  grad.addColorStop(0.55, 'rgba(59, 130, 246, 0.25)');
  grad.addColorStop(1, 'rgba(7, 20, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural crisp BillMate AI emblem texture for the central 3D glass badge. */
export function createBillMateEmblemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Translucent dark-navy gradient rounded plate
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#0F2544');
  bg.addColorStop(0.55, '#091A30');
  bg.addColorStop(1, '#102C4A');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(24, 24, size - 48, size - 48, 96);
  ctx.fill();

  // Crisp cyan rim border
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Authentic BillMate AI folded invoice outline
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 24;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(156, 120);
  ctx.lineTo(298, 120);
  ctx.lineTo(368, 190);
  ctx.lineTo(368, 378);
  ctx.quadraticCurveTo(368, 396, 350, 396);
  ctx.lineTo(156, 396);
  ctx.quadraticCurveTo(138, 396, 138, 378);
  ctx.lineTo(138, 138);
  ctx.quadraticCurveTo(138, 120, 156, 120);
  ctx.closePath();
  ctx.stroke();

  // Fold corner
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(294, 122);
  ctx.lineTo(294, 194);
  ctx.lineTo(366, 194);
  ctx.stroke();

  // Top invoice header rule
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(186, 196);
  ctx.lineTo(246, 196);
  ctx.stroke();

  // Emerald forward-moving checkmark
  ctx.strokeStyle = '#12A878';
  ctx.lineWidth = 32;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(190, 294);
  ctx.lineTo(234, 336);
  ctx.lineTo(324, 244);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

/**
 * Create a glossy, iridescent translucent glass bubble InstancedMesh pair:
 * outer specular glass shell + subtle soft inner glow core.
 */
export function buildBubbleInstancedSystem(
  seeds: BubbleSeed[],
  isSoftwareGl: boolean
): {
  outerMesh: THREE.InstancedMesh;
  innerMesh: THREE.InstancedMesh;
  outerGeo: THREE.SphereGeometry;
  innerGeo: THREE.SphereGeometry;
  outerMat: THREE.MeshPhysicalMaterial;
  innerMat: THREE.MeshStandardMaterial;
} {
  const segs = isSoftwareGl ? 18 : 28;
  const outerGeo = new THREE.SphereGeometry(1, segs, Math.max(12, Math.round(segs * 0.72)));
  const innerGeo = new THREE.SphereGeometry(0.56, 12, 10);

  const outerMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D8F1FF'),
    metalness: 0.08,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.9,
    iridescenceIOR: 1.32,
    iridescenceThicknessMinimum: 140,
    iridescenceThicknessMaximum: 420,
    reflectivity: 1.0,
    envMapIntensity: 1.85,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.72,
    depthWrite: false,
    transmission: isSoftwareGl ? 0 : 0.42,
    thickness: 0.65,
    ior: 1.45,
  });

  const innerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#67E8F9'),
    emissive: new THREE.Color('#3B82F6'),
    emissiveIntensity: 0.65,
    roughness: 0.38,
    metalness: 0.12,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const outerMesh = new THREE.InstancedMesh(outerGeo, outerMat, seeds.length);
  outerMesh.renderOrder = 3;
  outerMesh.frustumCulled = false;

  const innerMesh = new THREE.InstancedMesh(innerGeo, innerMat, seeds.length);
  innerMesh.renderOrder = 2;
  innerMesh.frustumCulled = false;

  const color = new THREE.Color();
  for (let i = 0; i < seeds.length; i++) {
    color.set(seeds[i].colorHex).multiplyScalar(seeds[i].brightness);
    outerMesh.setColorAt(i, color);
    innerMesh.setColorAt(i, color);
  }
  if (outerMesh.instanceColor) outerMesh.instanceColor.needsUpdate = true;
  if (innerMesh.instanceColor) innerMesh.instanceColor.needsUpdate = true;

  return { outerMesh, innerMesh, outerGeo, innerGeo, outerMat, innerMat };
}

/** Precompute nearby assembled-sphere neighbor pairs for the dynamic glowing connection lines. */
export function buildConnectionLinePairs(
  seeds: BubbleSeed[],
  maxNeighborsPerNode = 2,
  maxDist = 1.65
): Array<[number, number]> {
  const pairs = new Set<string>();
  const result: Array<[number, number]> = [];

  for (let i = 0; i < seeds.length; i++) {
    const a = seeds[i].assembledPos;
    const candidates: Array<{ j: number; d: number }> = [];
    for (let j = 0; j < seeds.length; j++) {
      if (i === j) continue;
      const b = seeds[j].assembledPos;
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d <= maxDist) candidates.push({ j, d });
    }
    candidates.sort((u, v) => u.d - v.d);
    for (let k = 0; k < Math.min(maxNeighborsPerNode, candidates.length); k++) {
      const j = candidates[k].j;
      const lo = Math.min(i, j);
      const hi = Math.max(i, j);
      const key = `${lo}_${hi}`;
      if (!pairs.has(key)) {
        pairs.add(key);
        result.push([lo, hi]);
      }
    }
  }
  return result;
}

/**
 * Composite 3D BillMate AI central glass identity (8 distinct sub-parts):
 * beveled emblem card, glass prism shell, brushed metallic halo rings, and orbiting transaction nodes.
 */
export function buildCentralBrandCore(maxAnisotropy: number): {
  group: THREE.Group;
  orbitRingA: THREE.Mesh;
  orbitRingB: THREE.Mesh;
  orbitNodes: THREE.Group;
  emblemMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Primary inner translucent crystal core shell
  const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
  geometries.push(coreGeo);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#3B82F6'),
    metalness: 0.12,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  materials.push(coreMat);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 1;
  group.add(coreMesh);

  // 2. Crisp wireframe icosahedral lattice for geometric fintech depth
  const wireGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.06, 1));
  geometries.push(wireGeo);
  const wireMat = new THREE.LineBasicMaterial({
    color: '#67E8F9',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  materials.push(wireMat);
  group.add(new THREE.LineSegments(wireGeo, wireMat));

  // 3. BillMate AI central beveled rounded emblem card
  const emblemTex = createBillMateEmblemTexture(maxAnisotropy);
  textures.push(emblemTex);
  const badgeGeo = new THREE.PlaneGeometry(1.18, 1.18);
  geometries.push(badgeGeo);
  const emblemMat = new THREE.MeshStandardMaterial({
    map: emblemTex,
    roughness: 0.22,
    metalness: 0.25,
    emissive: new THREE.Color('#12A878'),
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
  });
  materials.push(emblemMat);
  const emblemMesh = new THREE.Mesh(badgeGeo, emblemMat);
  emblemMesh.renderOrder = 4;
  group.add(emblemMesh);

  // 4. Outer metallic bezel frame around badge (dark anodized navy + brushed cyan contrast)
  const bezelGeo = new THREE.TorusGeometry(0.92, 0.028, 12, 64);
  geometries.push(bezelGeo);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: '#67E8F9',
    metalness: 0.92,
    roughness: 0.22,
    emissive: '#3B82F6',
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.72,
  });
  materials.push(bezelMat);
  const ringA = new THREE.Mesh(bezelGeo, bezelMat);
  ringA.rotation.x = Math.PI * 0.38;
  group.add(ringA);

  // 5. Tilted violet counter-orbit ring
  const ringBGeo = new THREE.TorusGeometry(1.42, 0.018, 10, 80);
  geometries.push(ringBGeo);
  const ringBMat = new THREE.MeshStandardMaterial({
    color: '#8B5CF6',
    metalness: 0.85,
    roughness: 0.28,
    emissive: '#8B5CF6',
    emissiveIntensity: 0.32,
    transparent: true,
    opacity: 0.52,
  });
  materials.push(ringBMat);
  const ringB = new THREE.Mesh(ringBGeo, ringBMat);
  ringB.rotation.x = Math.PI * 0.58;
  ringB.rotation.y = Math.PI * 0.22;
  group.add(ringB);

  // 6-8. Three orbiting metallic transaction accent nodes
  const orbitNodes = new THREE.Group();
  const nodeGeo = new THREE.OctahedronGeometry(0.085, 0);
  geometries.push(nodeGeo);
  const nodeColors = ['#67E8F9', '#12A878', '#8B5CF6'];
  nodeColors.forEach((hex, idx) => {
    const nMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.65,
      metalness: 0.7,
      roughness: 0.18,
    });
    materials.push(nMat);
    const n = new THREE.Mesh(nodeGeo, nMat);
    const angle = (idx / 3) * Math.PI * 2;
    n.position.set(Math.cos(angle) * 1.42, Math.sin(angle * 2) * 0.22, Math.sin(angle) * 1.42);
    orbitNodes.add(n);
  });
  group.add(orbitNodes);

  return {
    group,
    orbitRingA: ringA,
    orbitRingB: ringB,
    orbitNodes,
    emblemMat,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
