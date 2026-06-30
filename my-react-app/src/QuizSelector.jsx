import React from 'react';
import { motion } from 'framer-motion';
import { API_HOST } from './api';

/* ──────────────────────────────────────────────────────────────
   Category data
   Each entry has a unique color + glow pair used by CSS vars
────────────────────────────────────────────────────────────── */
const categories = [
  {
    id: 'f1',
    title: 'F1 Racing',
    desc: 'Formula One legends & records',
    icon: '🏎️',
    color: '#E10600',
    glow: 'rgba(225,6,0,0.45)',
  },
  {
    id: 'anime',
    title: 'Anime',
    desc: 'Manga, series & characters',
    icon: '⚡',
    color: '#B100FF',
    glow: 'rgba(177,0,255,0.45)',
  },
  {
    id: 'cars',
    title: 'Cars',
    desc: 'Supercars, specs & history',
    icon: '🚗',
    color: '#00D4FF',
    glow: 'rgba(0,212,255,0.45)',
  },
  {
    id: 'football',
    title: 'Football',
    desc: 'World Cup, leagues & legends',
    icon: '⚽',
    color: '#00C853',
    glow: 'rgba(0,200,83,0.45)',
  },
];

const utilityMenu = [
  { id: 'profile', title: 'User Profile', icon: '👤', desc: 'Check your stats, ranks & badges', color: '#ffb347', glow: 'rgba(255,179,71,0.25)' },
  { id: 'leaderboard', title: 'Leaderboard', icon: '🏆', desc: 'See top quiz master rankings', color: '#ffd700', glow: 'rgba(255,215,0,0.25)' },
  { id: 'settings', title: 'Settings', icon: '⚙️', desc: 'Change theme colors, sound & data', color: '#a0ff60', glow: 'rgba(160,255,96,0.25)' },
  { id: 'feedback', title: 'Send Feedback', icon: '💬', desc: 'Submit rating, suggest new features', color: '#ff6b6b', glow: 'rgba(255,107,107,0.25)' },
];

/* ── Animation presets ─────────────────────────────────────── */
const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: 0.3 } },
};

const headerVariants = {
  hidden: { opacity: 0, y: -40, filter: 'blur(8px)' },
  visible: {
    opacity: 1, y: 0, filter: 'blur(0px)',
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 50, scale: 0.88 },
  visible: {
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.55, ease: [0.34, 1.56, 0.64, 1] },
  },
};

const footerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { delay: 0.9, duration: 0.6 } },
};

/* ── Component ─────────────────────────────────────────────── */
export default function QuizSelector({ onSelectCategory, user }) {
  return (
    <motion.div
      className="selector-page"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── User welcome badge ── */}
      {user && (
        <motion.div className="selector-user-badge" variants={headerVariants} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {user.photo_url ? (
            <img src={`${API_HOST}${user.photo_url}`} alt="" className="selector-user-photo" />
          ) : (
            <span className="selector-user-avatar">{user.avatar || '🎮'}</span>
          )}
          <span className="selector-user-name">
            {user.isGuest ? 'Playing as Guest' : `Hey, ${user.username}!`}
          </span>
          {user.isGuest && (
            <button 
              className="selector-signin-btn" 
              onClick={() => onSelectCategory('auth')}
              style={{
                marginLeft: '10px',
                padding: '4px 10px',
                background: 'linear-gradient(135deg, var(--theme-accent, #00D4FF), #0077ff)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '0.8rem',
                boxShadow: '0 0 10px var(--theme-accent-glow)',
                transition: 'all 0.2s ease-in-out'
              }}
            >
              Sign In 🔑
            </button>
          )}
        </motion.div>
      )}

      {/* ── Hero Header ── */}
      <motion.div className="hero-header" variants={headerVariants}>
        <h1 className="hero-title">CHOOSE YOUR&nbsp;QUIZ</h1>
        <p className="hero-subtitle">Select a category and put your knowledge to the test</p>
      </motion.div>

      {/* Guest Mode Warning Callout */}
      {user?.isGuest && (
        <motion.div 
          className="guest-callout-banner" 
          variants={headerVariants}
          style={{
            margin: '-10px auto 25px auto',
            maxWidth: '600px',
            background: 'rgba(255, 179, 71, 0.08)',
            border: '1px solid rgba(255, 179, 71, 0.25)',
            borderRadius: '12px',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '15px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.4rem' }}>⚠️</span>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#ffb347', textAlign: 'left', lineHeight: '1.4' }}>
              <strong>Playing as Guest:</strong> Your scores & stats are stored locally on this device.
              <br />Sign in to sync your data and climb the global leaderboards!
            </p>
          </div>
          <button 
            className="guest-banner-btn" 
            onClick={() => onSelectCategory('auth')}
            style={{
              whiteSpace: 'nowrap',
              background: '#ffb347',
              color: '#121214',
              border: 'none',
              borderRadius: '8px',
              padding: '8px 14px',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 0 10px rgba(255,179,71,0.3)',
              transition: 'all 0.2s ease'
            }}
          >
            Sign In / Sign Up
          </button>
        </motion.div>
      )}

      {/* ── Category Grid ── */}
      <motion.div className="category-grid" variants={containerVariants}>
        {categories.map((cat) => (
          <motion.div
            key={cat.id}
            className="cat-card"
            variants={cardVariants}
            whileHover={{ scale: 1.05, y: -6 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelectCategory(cat.id)}
            style={{
              '--card-color': cat.color,
              '--card-glow': cat.glow,
            }}
            role="button"
            tabIndex={0}
            aria-label={`Start ${cat.title} quiz`}
            onKeyDown={(e) => e.key === 'Enter' && onSelectCategory(cat.id)}
          >
            {/* Icon */}
            <motion.span
              className="cat-icon"
              aria-hidden="true"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: Math.random() * 2 }}
            >
              {cat.icon}
            </motion.span>

            {/* Labels */}
            <p className="cat-title">{cat.title}</p>
            <p className="cat-desc">{cat.desc}</p>

            {/* Bottom accent bar */}
            <div className="cat-card-accent" aria-hidden="true" />
          </motion.div>
        ))}
      </motion.div>

      {/* ── Hub & Utilities List ── */}
      <motion.div className="utility-list" variants={containerVariants}>
        {utilityMenu.map((item) => (
          <motion.div
            key={item.id}
            className="utility-item"
            variants={cardVariants}
            whileHover={{ scale: 1.03, x: 4 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectCategory(item.id)}
            style={{
              '--item-color': item.color,
              '--item-glow': item.glow,
            }}
            role="button"
            tabIndex={0}
            aria-label={`Open ${item.title}`}
            onKeyDown={(e) => e.key === 'Enter' && onSelectCategory(item.id)}
          >
            <span className="utility-icon">{item.icon}</span>
            <div className="utility-info">
              <p className="utility-title">{item.title}</p>
              <p className="utility-desc">{item.desc}</p>
            </div>
            <span className="utility-arrow">→</span>
          </motion.div>
        ))}
      </motion.div>

      {/* ── Footer hint ── */}
      <motion.p className="selector-footer" variants={footerVariants}>
        Click a card to begin
      </motion.p>
    </motion.div>
  );
}