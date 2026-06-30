import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';

/* ─── Animated particle field ─────────────────────────────── */
const SPARK_COUNT = 28;

function ParticleField() {
  const sparks = useMemo(() =>
    Array.from({ length: SPARK_COUNT }, (_, i) => ({
      id: i,
      left:  `${Math.random() * 100}%`,
      size:  `${Math.random() * 3 + 1.5}px`,
      delay: `${Math.random() * 14}s`,
      dur:   `${Math.random() * 10 + 8}s`,
      color: ['rgba(255,255,255,0.12)', 'rgba(0,212,255,0.08)', 'rgba(177,0,255,0.08)', 'rgba(0,255,136,0.06)'][Math.floor(Math.random()*4)],
    }))
  , []);

  return (
    <div className="particle-field" aria-hidden="true">
      {sparks.map(s => (
        <div
          key={s.id}
          className="spark"
          style={{
            left: s.left,
            bottom: '-10px',
            width: s.size,
            height: s.size,
            background: s.color,
            boxShadow: `0 0 6px ${s.color}`,
            animationDelay: s.delay,
            animationDuration: s.dur,
          }}
        />
      ))}
    </div>
  );
}

/* ─── Speed-line rows ──────────────────────────────────────── */
const LINES = [0.1, 0.28, 0.45, 0.62, 0.78, 0.92];

function SpeedLines() {
  return (
    <div className="speed-lines" aria-hidden="true">
      {LINES.map((t, i) => (
        <div
          key={i}
          className="speed-line"
          style={{
            top: `${t * 100}%`,
            animationDelay: `${i * 0.5}s`,
            animationDuration: `${2.5 + i * 0.3}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ─── Full Background Canvas ───────────────────────────────── */
function BgCanvas() {
  return (
    <div className="bg-canvas" aria-hidden="true">
      <div className="bg-grid" />
      <div className="bg-orb bg-orb-1" />
      <div className="bg-orb bg-orb-2" />
      <div className="bg-orb bg-orb-3" />
      <SpeedLines />
      <ParticleField />
    </div>
  );
}

export { BgCanvas };
