import { useEffect, useState } from 'react';

// 3D-illustrated kawaii mascot system for LearnIT.
// Uses crisp transparent PNG illustrations stored in /public/mascots/
// with lightweight CSS floating, breathing, and crossfade animations.

const CAT_IMAGES = {
  study: '/mascots/cat-study.png',
  star: '/mascots/cat-register.png',
  wave: '/mascots/cat-register.png',
  sleep: '/mascots/cat-sleep.png',
};

const FOX_IMAGES = {
  peek: '/mascots/fox-peek.png',
  coverEyes: '/mascots/fox-cover-eyes.png',
  glasses: '/mascots/fox-glasses.png',
  trophy: '/mascots/fox-trophy.png',
  star: '/mascots/fox-glasses.png',
};

export function CatMascot({
  mood = 'wave', // 'wave' | 'study' | 'star' | 'sleep'
  size = 200,
  className = '',
}) {
  const src = CAT_IMAGES[mood] || CAT_IMAGES.study;
  const isHeroCard = mood === 'study';

  return (
    <img
      src={src}
      alt="LearnIT cat mascot"
      width={size}
      height={size}
      draggable={false}
      className={`mascot-img mascot-cat-img ${
        isHeroCard ? 'mascot-hero-art' : `mascot-mood-img-${mood}`
      } ${className}`}
      style={{
        width: size,
        height: isHeroCard ? size : 'auto',
        maxHeight: size,
      }}
    />
  );
}

export function FoxMascot({
  mood = 'peek', // 'peek' | 'coverEyes' | 'glasses' | 'trophy' | 'star'
  size = 150,
  className = '',
}) {
  // For the interactive Login fox, render both peek & coverEyes stacked so the
  // swap happens instantaneously with zero network flash when focusing password.
  if (mood === 'peek' || mood === 'coverEyes') {
    const isCovering = mood === 'coverEyes';
    return (
      <div
        className={`fox-login-stack ${isCovering ? 'is-covering' : ''} ${className}`}
        style={{ width: size, height: Math.round(size * 0.96) }}
        aria-hidden="true"
      >
        <img
          src={FOX_IMAGES.peek}
          alt=""
          draggable={false}
          className={`mascot-img fox-stack-img fox-peek-layer ${
            !isCovering ? 'visible' : ''
          }`}
        />
        <img
          src={FOX_IMAGES.coverEyes}
          alt=""
          draggable={false}
          className={`mascot-img fox-stack-img fox-cover-layer ${
            isCovering ? 'visible' : ''
          }`}
        />
      </div>
    );
  }

  const src = FOX_IMAGES[mood] || FOX_IMAGES.glasses;
  return (
    <img
      src={src}
      alt="LearnIT fox mascot"
      draggable={false}
      className={`mascot-img mascot-fox-img mascot-mood-img-${mood} ${className}`}
      style={{
        width: 'auto',
        height: size,
        maxWidth: size * 1.15,
      }}
    />
  );
}

// Smooth animated counter for dashboard stat numbers
export function AnimatedCounter({ value, suffix = '', duration = 650 }) {
  const numericTarget = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let startTime = null;
    let rafId = null;

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(eased * numericTarget));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, duration]);

  return (
    <span className="animated-counter">
      {displayValue}
      {suffix}
    </span>
  );
}

// Lightweight floating background sparkles/clouds
export function FloatingDecor({ variant = 'hero' }) {
  return (
    <div className={`floating-decor floating-${variant}`} aria-hidden="true">
      <span className="float-item float-star s1">&#10022;</span>
      <span className="float-item float-star s2">&#10023;</span>
      <span className="float-item float-star s3">&#10022;</span>
      <span className="float-item float-orb o1" />
      <span className="float-item float-orb o2" />
      <span className="float-item float-dot d1" />
      <span className="float-item float-dot d2" />
    </div>
  );
}
