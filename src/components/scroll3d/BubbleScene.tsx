import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createBubbleSeeds,
  evaluateBubbleState,
  evaluateCameraState,
  evaluateSceneMetrics,
  type BubbleSeed,
} from '../../utils/bubbleChoreography';
import {
  buildBubbleInstancedSystem,
  buildCentralBrandCore,
  buildConnectionLinePairs,
  createGlowSpriteTexture,
} from './BubbleParticle';

export interface BubbleSceneHandle {
  setProgress: (progress: number) => void;
}

// Pre-allocated math helpers outside render loop (zero GC per scroll update)
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getResponsiveBubbleCount(width: number): number {
  if (width < 640) return 38;
  if (width < 1024) return 54;
  return 72;
}

export const BubbleScene = forwardRef<BubbleSceneHandle>(function BubbleScene(_props, ref) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<number>(0);
  const applyProgressFnRef = useRef<((p: number) => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      setProgress: (p: number) => {
        progressRef.current = Math.max(0, Math.min(1, p));
        applyProgressFnRef.current?.(progressRef.current);
      },
    }),
    []
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.setClearColor('#071426', 1);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071426');
    scene.fog = new THREE.FogExp2('#071426', 0.042);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 0.55, width < 640 ? 12.7 : 10.8);

    // Mandatory studio environment map for realistic glass/metal reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced 3-point warm/cool + cyan/violet fintech rim lighting rig
    const hemiLight = new THREE.HemisphereLight('#93C5FD', '#071426', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#F8FAFC', 2.1);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight('#67E8F9', 1.9);
    cyanRim.position.set(-6, 3, -5);
    scene.add(cyanRim);

    const violetFill = new THREE.PointLight('#8B5CF6', 4.5, 22, 1.4);
    violetFill.position.set(4.5, -3.5, -3);
    scene.add(violetFill);

    const coreLight = new THREE.PointLight('#3B82F6', 1.2, 18, 1.6);
    coreLight.position.set(0, 0, 1.6);
    scene.add(coreLight);

    // Soft background volumetric halo sprite
    const glowTex = createGlowSpriteTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color('#3B82F6'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(9.5, 9.5, 1);
    haloSprite.position.set(0, 0, -2.5);
    scene.add(haloSprite);

    // Bubble system (adaptive deterministic count)
    const bubbleCount = getResponsiveBubbleCount(width);
    const seeds: BubbleSeed[] = createBubbleSeeds(bubbleCount, 202604);
    const bubbles = buildBubbleInstancedSystem(seeds, isSoftwareGl);
    scene.add(bubbles.innerMesh);
    scene.add(bubbles.outerMesh);

    // Dynamic connecting light lines between nearby assembled bubbles
    const linePairs = buildConnectionLinePairs(seeds, width < 640 ? 2 : 3, 1.85);
    const linePositions = new Float32Array(linePairs.length * 6);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: '#67E8F9',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.frustumCulled = false;
    lines.renderOrder = 0;
    scene.add(lines);

    // Floating dust particle field
    const dustCount = width < 640 ? 90 : 180;
    const dustBase = new Float32Array(dustCount * 3);
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const rx = ((i * 73.13) % 100) / 100 - 0.5;
      const ry = ((i * 41.79) % 100) / 100 - 0.5;
      const rz = ((i * 19.37) % 100) / 100 - 0.5;
      dustBase[i * 3] = rx * 18;
      dustBase[i * 3 + 1] = ry * 12;
      dustBase[i * 3 + 2] = rz * 14 - 1.5;
      dustPos[i * 3] = dustBase[i * 3];
      dustPos[i * 3 + 1] = dustBase[i * 3 + 1];
      dustPos[i * 3 + 2] = dustBase[i * 3 + 2];
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#93C5FD',
      map: glowTex,
      size: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Central composite 3D BillMate AI brand core
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const centralCore = buildCentralBrandCore(maxAniso);
    scene.add(centralCore.group);

    // Cache transformed coordinates to reuse for connection lines (zero allocation)
    const cachedX = new Float32Array(seeds.length);
    const cachedY = new Float32Array(seeds.length);
    const cachedZ = new Float32Array(seeds.length);

    let disposed = false;
    let isVisible = true;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    const updateSceneForProgress = (p: number) => {
      const isMobile = container.clientWidth < 640;
      const metrics = evaluateSceneMetrics(p);
      const cam = evaluateCameraState(p, isMobile);

      camera.position.set(cam.x, cam.y, cam.z);
      camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);

      // Update every bubble instance deterministically from scroll progress
      let maxOpacity = 0;
      for (let i = 0; i < seeds.length; i++) {
        const t = evaluateBubbleState(seeds[i], p);
        cachedX[i] = t.x;
        cachedY[i] = t.y;
        cachedZ[i] = t.z;
        if (t.opacity > maxOpacity) maxOpacity = t.opacity;

        _pos.set(t.x, t.y, t.z);
        _euler.set(t.rotX, t.rotY, t.rotZ);
        _quat.setFromEuler(_euler);

        // Outer glass shell scale fades gracefully along exit
        const sOuter = Math.max(0.001, t.scale * (0.25 + 0.75 * Math.min(1, t.opacity / 0.35)));
        _scale.set(sOuter, sOuter, sOuter);
        _mat4.compose(_pos, _quat, _scale);
        bubbles.outerMesh.setMatrixAt(i, _mat4);

        // Slightly smaller inner luminous core
        const sInner = sOuter * 0.9;
        _scale.set(sInner, sInner, sInner);
        _mat4.compose(_pos, _quat, _scale);
        bubbles.innerMesh.setMatrixAt(i, _mat4);
      }
      bubbles.outerMesh.instanceMatrix.needsUpdate = true;
      bubbles.innerMesh.instanceMatrix.needsUpdate = true;

      const fadeRatio = Math.min(1, maxOpacity / 0.52);
      bubbles.outerMat.opacity = (isSoftwareGl ? 0.56 : 0.72) * fadeRatio;
      bubbles.innerMat.opacity = 0.28 * fadeRatio;

      // Update dynamic glowing connection lines
      const attr = lineGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < linePairs.length; k++) {
        const [a, b] = linePairs[k];
        const base = k * 6;
        linePositions[base] = cachedX[a];
        linePositions[base + 1] = cachedY[a];
        linePositions[base + 2] = cachedZ[a];
        linePositions[base + 3] = cachedX[b];
        linePositions[base + 4] = cachedY[b];
        linePositions[base + 5] = cachedZ[b];
      }
      attr.needsUpdate = true;
      lineMat.opacity = metrics.connectionOpacity * 0.42;

      // Update central composite BillMate AI core & rings
      centralCore.group.scale.setScalar(Math.max(0.01, metrics.coreScale));
      // Face emblem cleanly forward near assembly peak (0.42) with subtle heroic tilt
      centralCore.group.rotation.y = Math.sin((p - 0.42) * Math.PI * 1.4) * 0.42;
      centralCore.group.rotation.x = Math.sin(p * Math.PI * 1.5) * 0.12;
      centralCore.orbitRingA.rotation.z = p * Math.PI * 2.2;
      centralCore.orbitRingB.rotation.z = -p * Math.PI * 1.8;
      centralCore.orbitNodes.rotation.y = p * Math.PI * 2.6;
      // Fade central 3D emblem out smoothly while HTML Invoice Card dominates AND during final disassembly
      const exitFade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.14) : 1;
      centralCore.emblemMat.opacity =
        metrics.coreGlow * (1 - metrics.invoiceOpacity * 0.92) * exitFade * 0.96;
      centralCore.emblemMat.emissiveIntensity = 0.18 + metrics.paymentConfirmProgress * 0.55;

      // Core glow & halo breathe strictly with scroll
      coreLight.intensity = 1.0 + metrics.coreGlow * 5.2 + metrics.dissolveBurst * 2.5;
      haloMat.opacity = 0.22 + metrics.coreGlow * 0.28 + metrics.dissolveBurst * 0.16;
      haloSprite.scale.setScalar(8.5 + metrics.coreGlow * 3.0 + metrics.dissolveBurst * 2.4);

      // Gentle parallax drift on floating dust field
      dustPoints.rotation.y = p * 0.35;
      dustPoints.rotation.x = p * 0.12;
      dustMat.opacity = 0.46 * (0.35 + 0.65 * metrics.backdropFade);
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed || !isVisible) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        updateSceneForProgress(progressRef.current);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    applyProgressFnRef.current = (p: number) => {
      progressRef.current = p;
      requestRender();
    };

    // Initial deterministic frame at current scroll progress
    requestRender();

    // Pause rendering when hero section is scrolled out of viewport
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        if (isVisible) requestRender();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(container);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    return () => {
      disposed = true;
      applyProgressFnRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      bubbles.outerGeo.dispose();
      bubbles.innerGeo.dispose();
      bubbles.outerMat.dispose();
      bubbles.innerMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      haloMat.dispose();
      glowTex.dispose();
      centralCore.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 22% 24%, rgba(59,130,246,0.28), transparent 45%), radial-gradient(circle at 78% 72%, rgba(139,92,246,0.22), transparent 45%), radial-gradient(circle at 50% 45%, rgba(103,232,249,0.16), transparent 55%), linear-gradient(180deg, #071426 0%, #10243A 100%)',
        }}
      >
        <div className="absolute left-[14%] top-[20%] h-24 w-24 rounded-full border border-[#67E8F9]/30 bg-[#3B82F6]/15" />
        <div className="absolute right-[16%] top-[26%] h-16 w-16 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/15" />
        <div className="absolute left-[24%] bottom-[22%] h-20 w-20 rounded-full border border-[#67E8F9]/25 bg-[#67E8F9]/10" />
        <div className="absolute right-[22%] bottom-[18%] h-28 w-28 rounded-full border border-[#3B82F6]/30 bg-[#3B82F6]/12" />
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" aria-hidden="true" />;
});
