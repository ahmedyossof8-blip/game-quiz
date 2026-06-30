import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchSettings, updateSettings, isLoggedIn, logout } from './api';
import { getSettings, saveLocalSettings, startBgm, stopBgm, playClick } from './audio';

const THEMES = [
  { name: 'Red', color: '#E10600', glow: 'rgba(225,6,0,0.45)' },
  { name: 'Cyan', color: '#00D4FF', glow: 'rgba(0,212,255,0.45)' },
  { name: 'Purple', color: '#B100FF', glow: 'rgba(177,0,255,0.45)' },
  { name: 'Green', color: '#00C853', glow: 'rgba(0,200,83,0.45)' },
  { name: 'Gold', color: '#FFD700', glow: 'rgba(255,215,0,0.45)' },
];

export default function SettingsPage({ onBack, onLogout, onGoToAuth }) {
  const [sfx, setSfx] = useState(() => getSettings().sfx);
  const [bgm, setBgm] = useState(() => getSettings().bgm);
  const [lang, setLang] = useState(() => getSettings().language || 'en');
  const [activeTheme, setActiveTheme] = useState(() => getSettings().theme || 'Cyan');
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        if (isLoggedIn()) {
          const data = await fetchSettings();
          const s = data.settings;
          const localObj = {
            sfx: !!s.sfx,
            bgm: !!s.bgm,
            language: s.language || 'en',
            theme: s.theme || 'Cyan'
          };
          setSfx(localObj.sfx);
          setBgm(localObj.bgm);
          setLang(localObj.language);
          setActiveTheme(localObj.theme);
          saveLocalSettings(localObj);

          // Apply theme
          const theme = THEMES.find(t => t.name === localObj.theme);
          if (theme) {
            document.documentElement.style.setProperty('--theme-accent', theme.color);
            document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
          }

          // Apply background music
          if (localObj.bgm) {
            startBgm();
          } else {
            stopBgm();
          }
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);
  async function saveSetting(updates) {
    try {
      setSaving(true);
      // Sync local cache
      const current = getSettings();
      const nextSettings = { ...current, ...updates };
      saveLocalSettings(nextSettings);

      if (isLoggedIn()) {
        await updateSettings(updates);
      }
    } catch (err) {
      console.error('Failed to save setting:', err);
    } finally {
      setSaving(false);
    }
  }

  const handleSfxToggle = () => {
    const next = !sfx;
    setSfx(next);
    saveSetting({ sfx: next });
    if (next) {
      // Play a click sound to confirm SFX is active!
      setTimeout(() => playClick(), 50);
    }
  };

  const handleBgmToggle = () => {
    playClick();
    const next = !bgm;
    setBgm(next);
    saveSetting({ bgm: next });
    if (next) {
      startBgm();
    } else {
      stopBgm();
    }
  };

  const handleLangToggle = (l) => {
    playClick();
    setLang(l);
    saveSetting({ language: l });
    
    // Refresh page language context if needed
    window.dispatchEvent(new CustomEvent('languageChanged', { detail: l }));
  };

  const handleThemeChange = (theme) => {
    playClick();
    setActiveTheme(theme.name);
    saveSetting({ theme: theme.name });

    // Apply globally
    document.documentElement.style.setProperty('--theme-accent', theme.color);
    document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
  };

  const handleLogout = () => {
    playClick();
    stopBgm();
    logout();
    if (onLogout) onLogout();
    setShowConfirm(false);
  };

  return (
    <motion.div className="sett-screen" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <button className="sett-back-btn" onClick={onBack}>← Back to Menu</button>

      <div className="sett-header">
        <h1 className="sett-title">SYSTEM <span className="sett-title-accent">SETTINGS</span></h1>
        <p className="sett-subtitle">Configure your preferences & account settings</p>
      </div>

      {loading ? (
        <div className="sett-loading">
          <div className="sett-spinner" />
          <p>Loading settings...</p>
        </div>
      ) : (
        <div className="sett-list">
          {/* Toggle option: SFX */}
          <div className="sett-item">
            <div className="sett-item-info">
              <p className="sett-item-title">🎵 Sound Effects</p>
              <p className="sett-item-desc">Enable button clicks, timers, and score sounds</p>
            </div>
            <button className={`sett-switch ${sfx ? 'active' : ''}`} onClick={handleSfxToggle}>
              <div className="sett-switch-thumb" />
            </button>
          </div>

          {/* Toggle option: BGM */}
          <div className="sett-item">
            <div className="sett-item-info">
              <p className="sett-item-title">🎹 Background Music</p>
              <p className="sett-item-desc">Play ambient background tracks during quizzes</p>
            </div>
            <button className={`sett-switch ${bgm ? 'active' : ''}`} onClick={handleBgmToggle}>
              <div className="sett-switch-thumb" />
            </button>
          </div>

          {/* Option: Default Language */}
          <div className="sett-item">
            <div className="sett-item-info">
              <p className="sett-item-title">🌐 Language / اللغة</p>
              <p className="sett-item-desc">Choose your default quiz language interface</p>
            </div>
            <div className="sett-lang-tabs">
              <button className={`sett-lang-tab ${lang === 'en' ? 'active' : ''}`} onClick={() => handleLangToggle('en')}>English</button>
              <button className={`sett-lang-tab ${lang === 'ar' ? 'active' : ''}`} onClick={() => handleLangToggle('ar')}>العربية</button>
            </div>
          </div>

          {/* Option: Themes */}
          <div className="sett-item vertical-sett">
            <div className="sett-item-info">
              <p className="sett-item-title">🎨 UI Accent Theme</p>
              <p className="sett-item-desc">Choose a color to custom style buttons and labels</p>
            </div>
            <div className="sett-themes-grid">
              {THEMES.map(theme => (
                <button
                  key={theme.name}
                  className={`sett-theme-btn ${activeTheme === theme.name ? 'active' : ''}`}
                  style={{ '--tc': theme.color, '--tg': theme.glow }}
                  onClick={() => handleThemeChange(theme)}
                >
                  <span className="sett-theme-dot" />
                  {theme.name}
                </button>
              ))}
            </div>
          </div>

          {/* Logout / Account */}
          <div className="sett-item danger-sett" style={{ borderLeft: isLoggedIn() ? '4px solid #ff3b3b' : '4px solid var(--theme-accent, #00D4FF)' }}>
            <div className="sett-item-info">
              <p className="sett-item-title" style={{ color: isLoggedIn() ? '#ff3b3b' : 'var(--theme-accent, #00D4FF)' }}>
                {isLoggedIn() ? '🚪 Account' : '🔑 Account'}
              </p>
              <p className="sett-item-desc">
                {isLoggedIn() ? 'Sign out of your account' : 'Sign in to sync progression & achievements'}
              </p>
            </div>
            {isLoggedIn() ? (
              <button className="sett-danger-btn" onClick={() => setShowConfirm(true)}>Log Out</button>
            ) : (
              <button 
                className="sett-danger-btn" 
                onClick={() => { playClick(); onGoToAuth(); }}
                style={{
                  background: 'linear-gradient(135deg, var(--theme-accent, #00D4FF), #0077ff)',
                  color: '#fff',
                  border: 'none',
                  boxShadow: '0 0 10px var(--theme-accent-glow)'
                }}
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Popup Modal */}
      <AnimatePresence>
        {showConfirm && (
          <div className="sett-modal-overlay">
            <motion.div className="sett-modal" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
              <span className="sett-modal-icon">🚪</span>
              <h2 className="sett-modal-title">Sign Out?</h2>
              <p className="sett-modal-desc">You'll need to log in again to access your stats and profile.</p>
              <div className="sett-modal-btns">
                <button className="sett-modal-cancel" onClick={() => setShowConfirm(false)}>Cancel</button>
                <button className="sett-modal-confirm" onClick={handleLogout}>Yes, Log Out</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
