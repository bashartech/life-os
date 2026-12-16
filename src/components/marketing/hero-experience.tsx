"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { HERO_SCENES } from "./scenes-config";
import { StaticHeroBackdrop } from "./static-hero-backdrop";

const DynamicParticleCanvas = dynamic(
  () => import("./particle-scene-canvas").then((mod) => mod.ParticleSceneCanvas),
  {
    ssr: false,
    loading: () => <StaticHeroBackdrop shapeKey="orb" />,
  },
);

function detectParticleBudget() {
  if (typeof window === "undefined") return 45000;
  const width = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  if (width < 768) return cores <= 4 ? 16000 : 22000;
  if (width < 1100) return 28000;
  return cores >= 8 ? 60000 : 45000;
}

export function HeroExperience() {
  const { user, loading: authLoading } = useAuth();
  const sectionRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [particleCount, setParticleCount] = useState(45000);
  const [userTookControl, setUserTookControl] = useState(false);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarseQuery = window.matchMedia("(pointer: coarse)");

    const syncEnv = () => {
      setReducedMotion(motionQuery.matches);
      setIsTouchDevice(coarseQuery.matches);
      setParticleCount(detectParticleBudget());
    };
    syncEnv();

    motionQuery.addEventListener("change", syncEnv);
    coarseQuery.addEventListener("change", syncEnv);
    window.addEventListener("resize", syncEnv);
    return () => {
      motionQuery.removeEventListener("change", syncEnv);
      coarseQuery.removeEventListener("change", syncEnv);
      window.removeEventListener("resize", syncEnv);
    };
  }, []);

  // Short intro autoplay on load; cancelled immediately on any user interaction
  useEffect(() => {
    if (reducedMotion || userTookControl) return;
    const cancel = () => setUserTookControl(true);
    window.addEventListener("wheel", cancel, { once: true, passive: true });
    window.addEventListener("touchstart", cancel, { once: true, passive: true });
    window.addEventListener("keydown", cancel, { once: true });
    const timer = window.setTimeout(() => {
      // Gentle initial focus without advancing away from Scene 1 headline prematurely
      setActiveIndex((current) => current);
    }, 1800);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", cancel);
      window.removeEventListener("keydown", cancel);
    };
  }, [reducedMotion, userTookControl]);

  // GSAP ScrollTrigger pinned scroll sequence
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const totalScenes = HERO_SCENES.length;
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: () => `+=${Math.max(2400, window.innerHeight * 3.4)}`,
      pin: true,
      scrub: 0.45,
      anticipatePin: 1,
      onUpdate: (self) => {
        if (self.progress > 0.01) setUserTookControl(true);
        const index = Math.min(totalScenes - 1, Math.floor(self.progress * totalScenes));
        setActiveIndex((prev) => (prev === index ? prev : index));
      },
    });
    triggerRef.current = trigger;

    return () => {
      trigger.kill();
      triggerRef.current = null;
    };
  }, [reducedMotion]);

  const jumpToScene = useCallback(
    (index: number) => {
      setUserTookControl(true);
      setActiveIndex(index);
      const trigger = triggerRef.current;
      if (trigger && !reducedMotion) {
        const targetProgress = (index + 0.12) / HERO_SCENES.length;
        const y = trigger.start + (trigger.end - trigger.start) * targetProgress;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    },
    [reducedMotion],
  );

  const activeScene = HERO_SCENES[activeIndex] || HERO_SCENES[0];
  const handleUnavailable = useCallback(() => setWebglFailed(true), []);

  // Under prefers-reduced-motion: render calm stacked/static story layout with immediate content access
  if (reducedMotion) {
    return (
      <section id="overview" className="relative overflow-hidden bg-[#050608] pb-20 pt-28">
        <StaticHeroBackdrop shapeKey={activeScene.shapeKey} />
        <div className="relative z-10 mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#4FD1FF]">{HERO_SCENES[0].eyebrow}</p>
            <h1 className="mt-4 text-[clamp(44px,7vw,92px)] font-semibold leading-[0.98] tracking-tight text-white">
              {HERO_SCENES[0].heading}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-7 text-[#C5CDE0]">{HERO_SCENES[0].copy}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {!authLoading && user ? (
                <Link href="/dashboard" className="lifeos-btn-primary px-6 py-3 text-base">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link href="/register" className="lifeos-btn-primary px-6 py-3 text-base">
                    Get Started
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link href="/login" className="lifeos-btn-secondary px-6 py-3 text-base">
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {HERO_SCENES.slice(1).map((scene) => (
              <article key={scene.id} className="lifeos-glass rounded-2xl p-6">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#4FD1FF]">{scene.eyebrow}</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">{scene.heading}</h2>
                <p className="mt-2 text-sm leading-6 text-[#C5CDE0]">{scene.copy}</p>
                {scene.chips && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {scene.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#E2E8F5]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="overview"
      ref={sectionRef}
      aria-label="LifeOS product story"
      className="relative flex min-h-screen w-full items-center overflow-hidden bg-[#050608] pt-20"
    >
      {/* Dynamic 3D particle canvas or static fallback */}
      {webglFailed ? (
        <StaticHeroBackdrop shapeKey={activeScene.shapeKey} />
      ) : (
        <DynamicParticleCanvas
          activeIndex={activeIndex}
          particleCount={particleCount}
          enablePointerParallax={!isTouchDevice && !reducedMotion}
          onUnavailable={handleUnavailable}
        />
      )}

      {/* Subtle legibility gradient behind left-aligned copy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(5,6,8,0.88)_0%,rgba(5,6,8,0.58)_44%,rgba(5,6,8,0.12)_100%)]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-between gap-8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          {/* Active scene narrative — never overlaps its successor */}
          <div key={activeScene.id} className="max-w-2xl transition-all duration-500 ease-out">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#4FD1FF]">{activeScene.eyebrow}</p>
            {activeIndex === 0 ? (
              <h1 className="mt-4 text-[clamp(44px,6.5vw,96px)] font-semibold leading-[0.98] tracking-tight text-white">
                {activeScene.heading}
              </h1>
            ) : (
              <h2 className="mt-4 text-[clamp(38px,5.4vw,76px)] font-semibold leading-[1.02] tracking-tight text-white">
                {activeScene.heading}
              </h2>
            )}
            <p className="mt-5 max-w-xl text-base leading-7 text-[#C5CDE0] sm:text-lg">{activeScene.copy}</p>

            {activeScene.chips && (
              <div className="mt-6 flex flex-wrap gap-2.5" aria-label="Connected LifeOS areas">
                {activeScene.chips.map((chip) => (
                  <span
                    key={chip}
                    className="lifeos-glass rounded-full px-3.5 py-1.5 font-mono text-xs font-medium text-[#E5EAF5]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}

            {activeScene.showPrimaryCta && (
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {!authLoading && user ? (
                  <Link href="/dashboard" className="lifeos-btn-primary px-6 py-3 text-base">
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link href="/register" className="lifeos-btn-primary px-6 py-3 text-base">
                      {activeIndex === 0 ? "Get Started" : "Start Free"}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link href="/login" className="lifeos-btn-secondary px-6 py-3 text-base">
                      Sign In
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Scene 4 Feature Cards (enter only in Intelligence scene) */}
          {activeScene.cards && (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeScene.cards.map((card) => (
                <article key={card.id} className="lifeos-glass rounded-2xl p-4 sm:p-5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#4FD1FF]">{card.tag}</p>
                  <h3 className="mt-1.5 text-base font-semibold text-white">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-[#C5CDE0]">{card.description}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Scene progress indicator + subtle scroll cue */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
          <nav aria-label="Story scenes" className="flex flex-wrap items-center gap-2">
            {HERO_SCENES.map((scene, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`Scene ${scene.indexLabel}: ${scene.heading}`}
                  className={`flex min-h-9 items-center gap-2 rounded-full px-3 py-1.5 font-mono text-xs transition-all ${
                    isCurrent
                      ? "border border-[#4FD1FF]/55 bg-[#246BFD]/25 text-white shadow-[0_0_18px_-4px_rgba(36,107,253,0.75)]"
                      : "border border-white/10 bg-white/5 text-[#8F9BB3] hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span>{scene.indexLabel}</span>
                  <span className="hidden sm:inline">{scene.id}</span>
                </button>
              );
            })}
          </nav>

          <a
            href="#features"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[#8F9BB3] hover:text-white"
          >
            <span>{activeIndex < HERO_SCENES.length - 1 ? "Scroll to explore" : "Explore details"}</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#4FD1FF]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
