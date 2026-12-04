import React, { useEffect, useRef, useState } from 'react';

const PALETTE = [
  '#008080', // Brand Teal
  '#004D4D', // Deep Teal
  '#2A9D8F', // Muted Turquoise
  '#9AD9D2', // Soft Aqua Mint
  '#E0F7F4', // Mint
  '#D1EAE6', // Pale Mint
  '#008080', // Brand Teal (weighted)
  '#2A9D8F', // Muted Turquoise (weighted)
  '#102E2C', // Deep Ink Teal
  '#FFFFFF', // Crisp Highlight
];

export default function HeroLoader({ onReveal, onComplete }) {
  const canvasRef = useRef(null);
  const onRevealRef = useRef(onReveal);
  const onCompleteRef = useRef(onComplete);
  onRevealRef.current = onReveal;
  onCompleteRef.current = onComplete;

  const [blurPhase, setBlurPhase] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const reducedMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      onRevealRef.current?.();
      onCompleteRef.current?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onRevealRef.current?.();
      onCompleteRef.current?.();
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Total duration breakdown:
    // 0 - 1550ms: dots spawn from top-right corner, starting slow and accelerating
    // 1450ms: blur begins & hero starts revealing underneath
    // 1650 - 2300ms: overlay dissolves away completely
    const SPAWN_DURATION = 1550;
    const BLUR_START = 1450;
    const FADE_START = 1650;
    const TOTAL_DURATION = 2400;

    const totalDots = width < 640 ? 155 : 240;
    const maxDist = Math.hypot(width, height);

    // Pre-generate dot trajectories starting from the top-right corner
    const dots = Array.from({ length: totalDots }, (_, i) => {
      const progress = i / totalDots;
      // Power < 1 gives wide gaps initially (slow start) and rapid clustering later
      const spawnTime = SPAWN_DURATION * Math.pow(progress, 0.38);

      // Fan angle sweeping from top-right corner across the entire viewport:
      // Math.PI (left) down to Math.PI / 2 (down), with slight spread
      const angle = Math.PI * 0.54 + Math.random() * (Math.PI * 0.44);

      // Early dots appear gently close to the corner; later dots burst across the screen
      const speedScale = 0.24 + Math.pow(progress, 1.35) * 1.15;
      const travelDist = maxDist * (0.18 + Math.random() * 0.92) * speedScale;
      const travelTime = 520 + (1 - progress) * 480 + Math.random() * 260;

      const startX = width - (8 + Math.random() * Math.min(90, width * 0.08));
      const startY = 8 + Math.random() * Math.min(75, height * 0.08);

      const targetRadius =
        progress < 0.18
          ? 4 + Math.random() * 7
          : 4 + Math.random() * (progress < 0.55 ? 16 : 30);

      const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const alpha =
        color === '#FFFFFF'
          ? 0.78 + Math.random() * 0.2
          : color === '#102E2C'
            ? 0.55 + Math.random() * 0.25
            : 0.72 + Math.random() * 0.28;

      return {
        spawnTime,
        startX,
        startY,
        vx: Math.cos(angle) * travelDist,
        vy: Math.sin(angle) * travelDist,
        travelTime,
        radius: targetRadius,
        color,
        alpha,
      };
    });

    let startTs = null;
    let rafId = null;
    let triggeredBlur = false;
    let triggeredFade = false;
    let completed = false;

    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
    const easeOutBack = (t) => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    const tick = (ts) => {
      if (startTs === null) startTs = ts;
      const elapsed = ts - startTs;

      if (!triggeredBlur && elapsed >= BLUR_START) {
        triggeredBlur = true;
        setBlurPhase(true);
      }

      if (!triggeredFade && elapsed >= FADE_START) {
        triggeredFade = true;
        setFadeOut(true);
        onRevealRef.current?.();
      }

      ctx.clearRect(0, 0, width, height);

      // Slowly turn the right/top-right area softly green/teal to match Hero theme
      const rawGreen = Math.min(1, elapsed / (SPAWN_DURATION + 200));
      // Smooth S-curve starting slow and intensifying gently
      const easedGreen = rawGreen * rawGreen * (3 - 2 * rawGreen);

      if (easedGreen > 0.005) {
        // 1. Light diagonal teal/mint wash kept toward the right side
        const diagGrad = ctx.createLinearGradient(width, 0, width * 0.45, height * 0.85);
        diagGrad.addColorStop(0, `rgba(0, 77, 77, ${0.26 * easedGreen})`);
        diagGrad.addColorStop(0.28, `rgba(0, 128, 128, ${0.22 * easedGreen})`);
        diagGrad.addColorStop(0.58, `rgba(42, 157, 143, ${0.15 * easedGreen})`);
        diagGrad.addColorStop(0.82, `rgba(167, 225, 218, ${0.18 * easedGreen})`);
        diagGrad.addColorStop(1, 'rgba(245, 251, 250, 0)');
        ctx.fillStyle = diagGrad;
        ctx.fillRect(0, 0, width, height);

        // 2. Soft radial bloom anchored at the top-right corner
        const bloomRadius = 50 + Math.max(width, height) * (0.14 + 0.54 * easedGreen);
        const glowGrad = ctx.createRadialGradient(
          width * 0.96,
          height * 0.04,
          12,
          width * 0.92,
          height * 0.1,
          bloomRadius
        );
        glowGrad.addColorStop(0, `rgba(0, 77, 77, ${0.42 * easedGreen})`);
        glowGrad.addColorStop(0.35, `rgba(0, 128, 128, ${0.28 * easedGreen})`);
        glowGrad.addColorStop(0.65, `rgba(42, 157, 143, ${0.16 * easedGreen})`);
        glowGrad.addColorStop(0.85, `rgba(167, 225, 218, ${0.14 * easedGreen})`);
        glowGrad.addColorStop(1, 'rgba(245, 251, 250, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, width, height);

        // 3. Soft lower-right turquoise sweep matching AmbientHeroBackground
        const sweepProgress = Math.max(0, (easedGreen - 0.15) / 0.85);
        if (sweepProgress > 0) {
          const sweepGrad = ctx.createRadialGradient(
            width * 0.86,
            height * 0.72,
            20,
            width * 0.86,
            height * 0.72,
            Math.max(width, height) * (0.22 + 0.34 * sweepProgress)
          );
          sweepGrad.addColorStop(0, `rgba(42, 157, 143, ${0.2 * sweepProgress})`);
          sweepGrad.addColorStop(0.55, `rgba(154, 217, 210, ${0.14 * sweepProgress})`);
          sweepGrad.addColorStop(1, 'rgba(245, 251, 250, 0)');
          ctx.fillStyle = sweepGrad;
          ctx.fillRect(0, 0, width, height);
        }
      }

      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        if (elapsed < dot.spawnTime) continue;

        const age = elapsed - dot.spawnTime;
        const moveT = Math.min(1, age / dot.travelTime);
        const popT = Math.min(1, age / 150);

        const easedMove = easeOutCubic(moveT);
        const scale = Math.max(0.1, easeOutBack(popT));

        // Slight expansion during blur phase so dots melt into the background
        const blurExpand =
          elapsed > BLUR_START
            ? 1 + ((elapsed - BLUR_START) / (TOTAL_DURATION - BLUR_START)) * 0.55
            : 1;

        const x = dot.startX + dot.vx * easedMove;
        const y = dot.startY + dot.vy * easedMove;
        const r = dot.radius * scale * blurExpand;

        ctx.globalAlpha = dot.alpha;
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (elapsed < TOTAL_DURATION) {
        rafId = requestAnimationFrame(tick);
      } else if (!completed) {
        completed = true;
        onCompleteRef.current?.();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-[#F5FBFA] transition-opacity duration-700 ease-out ${
        fadeOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full transition-all duration-700 ease-out ${
          blurPhase ? 'blur-[28px] scale-105' : 'blur-0 scale-100'
        }`}
      />

      {/* Centered ProStaffino Logo during loading, blurring out with the dots */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none px-6 transition-all duration-700 ease-out ${
          blurPhase ? 'blur-[26px] scale-110 opacity-0' : 'blur-0 scale-100 opacity-100'
        }`}
      >
        <img
          src="/images/prostaffino-logo.png"
          alt="ProStaffino"
          className="relative h-12 sm:h-16 md:h-20 w-auto object-contain select-none"
        />
      </div>
    </div>
  );
}
