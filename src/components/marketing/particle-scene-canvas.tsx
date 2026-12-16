"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { generateShapeBuffer } from "./particle-shapes";
import { HERO_SCENES, PARTICLE_PALETTE } from "./scenes-config";

type ParticleSceneCanvasProps = {
  activeIndex: number;
  particleCount: number;
  enablePointerParallax: boolean;
  onUnavailable?: () => void;
};

const VERTEX_SHADER = `
  attribute vec3 aTarget;
  attribute float aColorMixA;
  attribute float aColorMixB;
  attribute float aSeed;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform vec2 uPointer;

  varying float vColorMix;
  varying float vAlpha;

  void main() {
    float swirlArc = sin(uMorph * 3.14159265);
    vec3 mixedPos = mix(position, aTarget, uMorph);

    // Subtle swirl and dispersal arc during 1.4s transitions
    float angle = swirlArc * (1.2 + aSeed * 1.6);
    float s = sin(angle);
    float c = cos(angle);
    vec3 swirled = vec3(
      mixedPos.x * c - mixedPos.z * s,
      mixedPos.y + swirlArc * (aSeed - 0.5) * 0.65,
      mixedPos.x * s + mixedPos.z * c
    );

    // Gentle orbital shimmer and pointer parallax
    float drift = sin(uTime * 0.8 + aSeed * 12.566) * 0.028;
    swirled.y += drift;
    swirled.x += uPointer.x * 0.22 * (0.4 + aSeed * 0.6);
    swirled.y += uPointer.y * 0.16 * (0.4 + aSeed * 0.6);

    vec4 mvPosition = modelViewMatrix * vec4(swirled, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float baseSize = mix(1.4, 2.7, fract(aSeed * 7.13));
    float distScale = 11.5 / max(1.5, -mvPosition.z);
    gl_PointSize = clamp(baseSize * distScale * uPixelRatio, 1.0, 7.5);

    vColorMix = mix(aColorMixA, aColorMixB, uMorph);
    vAlpha = 0.52 + 0.42 * sin(uTime * 1.3 + aSeed * 18.0) * 0.25 + 0.2 * (1.0 - swirlArc * 0.35);
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uColorElectric;
  uniform vec3 uColorCyan;
  uniform vec3 uColorViolet;

  varying float vColorMix;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float glow = smoothstep(0.5, 0.04, dist);
    vec3 blueToCyan = mix(uColorElectric, uColorCyan, smoothstep(0.15, 0.85, vColorMix));
    vec3 finalColor = mix(blueToCyan, uColorViolet, smoothstep(0.78, 1.0, vColorMix) * 0.65);

    gl_FragColor = vec4(finalColor, glow * vAlpha);
  }
`;

export function ParticleSceneCanvas({
  activeIndex,
  particleCount,
  enablePointerParallax,
  onUnavailable,
}: ParticleSceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeIndexRef = useRef(activeIndex);
  const pointerEnabledRef = useRef(enablePointerParallax);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    pointerEnabledRef.current = enablePointerParallax;
  }, [enablePointerParallax]);

  const shapeBuffers = useMemo(
    () => HERO_SCENES.map((scene) => generateShapeBuffer(scene.shapeKey, particleCount)),
    [particleCount],
  );

  const transitionRef = useRef<{
    fromIndex: number;
    toIndex: number;
    morph: number;
    triggerUpdate: (nextIndex: number) => void;
  }>({
    fromIndex: 0,
    toIndex: 0,
    morph: 1,
    triggerUpdate: () => undefined,
  });

  useEffect(() => {
    transitionRef.current.triggerUpdate(activeIndex);
  }, [activeIndex]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      onUnavailable?.();
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      onUnavailable?.();
      return;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      100,
    );
    camera.position.set(-1.35, 0.25, 6.9);

    const group = new THREE.Group();
    group.position.set(1.35, 0.08, 0);
    scene.add(group);

    // Build initial GPU geometry
    const seeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      seeds[i] = ((i * 2654435761) >>> 0) / 4294967296;
    }

    const initial = shapeBuffers[0];
    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(new Float32Array(initial.positions), 3);
    const targetAttr = new THREE.BufferAttribute(new Float32Array(initial.positions), 3);
    const mixAAttr = new THREE.BufferAttribute(new Float32Array(initial.colorMix), 1);
    const mixBAttr = new THREE.BufferAttribute(new Float32Array(initial.colorMix), 1);
    geometry.setAttribute("position", posAttr);
    geometry.setAttribute("aTarget", targetAttr);
    geometry.setAttribute("aColorMixA", mixAAttr);
    geometry.setAttribute("aColorMixB", mixBAttr);
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

    const uniforms = {
      uTime: { value: 0 },
      uMorph: { value: 1 },
      uPixelRatio: { value: pixelRatio },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uColorElectric: { value: new THREE.Color(PARTICLE_PALETTE.electricBlue) },
      uColorCyan: { value: new THREE.Color(PARTICLE_PALETTE.cyan) },
      uColorViolet: { value: new THREE.Color(PARTICLE_PALETTE.violetSoft) },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    group.add(points);

    // Subtle concentric blue floor ripple rings beneath centerpiece
    const rings: THREE.LineLoop[] = [];
    const ringMat = new THREE.LineBasicMaterial({
      color: PARTICLE_PALETTE.electricBlue,
      transparent: true,
      opacity: 0.24,
    });
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const radius = 1.65 + rIdx * 0.78;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s < 96; s++) {
        const a = (s / 96) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, -2.25, Math.sin(a) * radius));
      }
      const ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const ring = new THREE.LineLoop(ringGeo, ringMat);
      group.add(ring);
      rings.push(ring);
    }

    // Subtle connecting wireframe lines for constellation/cube scenes
    const linePts = [
      new THREE.Vector3(-1.45, -1.45, -1.45),
      new THREE.Vector3(1.45, -1.45, -1.45),
      new THREE.Vector3(1.45, -1.45, -1.45),
      new THREE.Vector3(1.45, 1.45, -1.45),
      new THREE.Vector3(1.45, 1.45, -1.45),
      new THREE.Vector3(-1.45, 1.45, -1.45),
      new THREE.Vector3(-1.45, 1.45, -1.45),
      new THREE.Vector3(-1.45, -1.45, -1.45),
      new THREE.Vector3(-1.45, -1.45, 1.45),
      new THREE.Vector3(1.45, -1.45, 1.45),
      new THREE.Vector3(1.45, -1.45, 1.45),
      new THREE.Vector3(1.45, 1.45, 1.45),
      new THREE.Vector3(1.45, 1.45, 1.45),
      new THREE.Vector3(-1.45, 1.45, 1.45),
      new THREE.Vector3(-1.45, 1.45, 1.45),
      new THREE.Vector3(-1.45, -1.45, 1.45),
    ];
    const wireGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const wireMat = new THREE.LineBasicMaterial({
      color: PARTICLE_PALETTE.cyanSoft,
      transparent: true,
      opacity: 0,
    });
    const wireLines = new THREE.LineSegments(wireGeo, wireMat);
    group.add(wireLines);

    // Shape morph trigger (~1.4s smooth ease)
    let currentShapeIndex = activeIndexRef.current;
    let morphProgress = 1;
    let morphStartTime = performance.now();

    const applyInitial = shapeBuffers[currentShapeIndex] || shapeBuffers[0];
    (posAttr.array as Float32Array).set(applyInitial.positions);
    (targetAttr.array as Float32Array).set(applyInitial.positions);
    (mixAAttr.array as Float32Array).set(applyInitial.colorMix);
    (mixBAttr.array as Float32Array).set(applyInitial.colorMix);
    posAttr.needsUpdate = true;
    targetAttr.needsUpdate = true;
    mixAAttr.needsUpdate = true;
    mixBAttr.needsUpdate = true;

    transitionRef.current.triggerUpdate = (nextIndex: number) => {
      if (nextIndex === currentShapeIndex || !shapeBuffers[nextIndex]) return;
      const posArr = posAttr.array as Float32Array;
      const targetArr = targetAttr.array as Float32Array;
      const mixAArr = mixAAttr.array as Float32Array;
      const mixBArr = mixBAttr.array as Float32Array;

      // Capture current blended position as new source
      const t = morphProgress;
      for (let i = 0; i < posArr.length; i++) {
        posArr[i] = posArr[i] + (targetArr[i] - posArr[i]) * t;
      }
      for (let i = 0; i < mixAArr.length; i++) {
        mixAArr[i] = mixAArr[i] + (mixBArr[i] - mixAArr[i]) * t;
      }

      const nextBuf = shapeBuffers[nextIndex];
      targetArr.set(nextBuf.positions);
      mixBArr.set(nextBuf.colorMix);

      posAttr.needsUpdate = true;
      targetAttr.needsUpdate = true;
      mixAAttr.needsUpdate = true;
      mixBAttr.needsUpdate = true;

      currentShapeIndex = nextIndex;
      morphProgress = 0;
      uniforms.uMorph.value = 0;
      morphStartTime = performance.now();
    };

    const pointerTarget = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      if (!pointerEnabledRef.current) return;
      const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((event.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      pointerTarget.x = nx;
      pointerTarget.y = ny;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const width = container.clientWidth || window.innerWidth;
      const height = Math.max(1, container.clientHeight || window.innerHeight);
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextRatio);
      renderer.setSize(width, height);
      uniforms.uPixelRatio.value = nextRatio;
      camera.aspect = width / height;
      camera.position.x = width < 768 ? 0 : -1.35;
      group.position.x = width < 768 ? 0 : 1.35;
      camera.updateProjectionMatrix();
    };
    onResize();
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let inView = true;
    let tabVisible = !document.hidden;
    let lastTime = performance.now();

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView && tabVisible && !rafId) {
          lastTime = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(container);

    const onVisibility = () => {
      tabVisible = !document.hidden;
      if (inView && tabVisible && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    function tick(now: number) {
      if (!inView || !tabVisible) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      uniforms.uTime.value += dt;

      if (morphProgress < 1) {
        const elapsed = (now - morphStartTime) / 1400;
        const linear = Math.min(1, Math.max(0, elapsed));
        // Smooth cubic ease-in-out
        morphProgress = linear < 0.5 ? 4 * linear * linear * linear : 1 - Math.pow(-2 * linear + 2, 3) / 2;
        uniforms.uMorph.value = morphProgress;
      }

      uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.06;
      uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.06;

      group.rotation.y += dt * 0.14;
      const targetWireOpacity = currentShapeIndex === 3 ? 0.16 : 0;
      wireMat.opacity += (targetWireOpacity - wireMat.opacity) * 0.08;

      for (let i = 0; i < rings.length; i++) {
        const pulse = 1 + Math.sin(uniforms.uTime.value * 0.9 + i * 1.1) * 0.035;
        rings[i].scale.set(pulse, 1, pulse);
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      geometry.dispose();
      material.dispose();
      ringMat.dispose();
      rings.forEach((ring) => ring.geometry.dispose());
      wireGeo.dispose();
      wireMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onUnavailable, particleCount, shapeBuffers]);

  return <div ref={containerRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
