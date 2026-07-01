import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AuthPage from './AuthPage';
import QuizSelector from './QuizSelector';
import AnimeQuizGame from './AnimeQuizGame';
import F1QuizGame from './F1QuizGame';
import FootballQuizGame from './FootballQuizGame';
import CarsQuizGame from './CarsQuizGame';
import ProfilePage from './ProfilePage';
import LeaderboardPage from './LeaderboardPage';
import SettingsPage from './SettingsPage';
import FeedbackPage from './FeedbackPage';
import { BgCanvas } from './Background';
import { isLoggedIn, getStoredUser, fetchMe, logout, setStoredUser, fetchSettings } from './api';
import { getSettings, saveLocalSettings, startBgm, stopBgm, playClick } from './audio';
import './index.css';
import './App.css';
import './AuthPage.css';
import './AnimeQuizGame.css';
import './F1QuizGame.css';
import './FootballQuizGame.css';
import './CarsQuizGame.css';
import './ProfilePage.css';
import './LeaderboardPage.css';
import './SettingsPage.css';
import './FeedbackPage.css';

/* ── Page transition variants ────────────────────────────────── */
const pageIn = {
  hidden:  { opacity: 0, scale: 0.96, filter: 'blur(6px)' },
  visible: { opacity: 1, scale: 1,    filter: 'blur(0px)',
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  exit:    { opacity: 0, scale: 1.04, filter: 'blur(6px)',
    transition: { duration: 0.35 } },
};

const THEME_MAP = {
  Red: { color: '#E10600', glow: 'rgba(225,6,0,0.45)' },
  Cyan: { color: '#00D4FF', glow: 'rgba(0,212,255,0.45)' },
  Purple: { color: '#B100FF', glow: 'rgba(177,0,255,0.45)' },
  Green: { color: '#00C853', glow: 'rgba(0,200,83,0.45)' },
  Gold: { color: '#FFD700', glow: 'rgba(255,215,0,0.45)' }
};

/* ── App root ────────────────────────────────────────────────── */
export default function App() {
  const [page,     setPage]     = useState('loading');
  const [category, setCategory] = useState(null);
  const [user,     setUser]     = useState(null);
  const [mergeGamesQueue, setMergeGamesQueue] = useState([]);

  // Check auth status on mount
  useEffect(() => {
    async function checkAuth() {
      if (isLoggedIn()) {
        try {
          const data = await fetchMe();
          setUser(data.user);
          
          // Load settings and apply BGM/Theme
          try {
            const setS = await fetchSettings();
            const s = setS.settings;
            const localObj = {
              sfx: !!s.sfx,
              bgm: !!s.bgm,
              language: s.language || 'en',
              theme: s.theme || 'Cyan'
            };
            saveLocalSettings(localObj);
            
            const theme = THEME_MAP[localObj.theme] || THEME_MAP.Cyan;
            document.documentElement.style.setProperty('--theme-accent', theme.color);
            document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
            
            if (localObj.bgm) {
              startBgm();
            }
          } catch (e) {
            console.error('Settings load error:', e);
            const current = getSettings();
            if (current.bgm) startBgm();
          }

          setPage('selector');
        } catch {
          // Token expired or invalid -> Clear and enter as Guest Mode
          logout();
          setUser({ username: 'Guest', isGuest: true });
          
          const current = getSettings();
          const theme = THEME_MAP[current.theme] || THEME_MAP.Cyan;
          document.documentElement.style.setProperty('--theme-accent', theme.color);
          document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
          if (current.bgm) startBgm();

          setPage('selector');
        }
      } else {
        // Guest mode by default
        setUser({ username: 'Guest', isGuest: true });
        
        const current = getSettings();
        const theme = THEME_MAP[current.theme] || THEME_MAP.Cyan;
        document.documentElement.style.setProperty('--theme-accent', theme.color);
        document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
        if (current.bgm) startBgm();

        setPage('selector');
      }
    }
    checkAuth();
  }, []);

  async function handleAuthSuccess(userData) {
    setUser(userData);
    
    // Load and apply settings for new logged-in user
    try {
      const setS = await fetchSettings();
      const s = setS.settings;
      const localObj = {
        sfx: !!s.sfx,
        bgm: !!s.bgm,
        language: s.language || 'en',
        theme: s.theme || 'Cyan'
      };
      saveLocalSettings(localObj);
      
      const theme = THEME_MAP[localObj.theme] || THEME_MAP.Cyan;
      document.documentElement.style.setProperty('--theme-accent', theme.color);
      document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
      
      if (localObj.bgm) {
        startBgm();
      }
    } catch {
      const current = getSettings();
      if (current.bgm) startBgm();
    }

    // Check if there is guest progression to sync / merge
    const guestDataRaw = localStorage.getItem('quiz_guest_games');
    if (guestDataRaw) {
      try {
        const guestGames = JSON.parse(guestDataRaw);
        if (guestGames && guestGames.length > 0) {
          setMergeGamesQueue(guestGames);
          setPage('merge-prompt');
          return;
        }
      } catch (e) {
        console.error('Failed to parse guest games:', e);
      }
    }
    
    setPage('selector');
  }

  function handleLogout() {
    stopBgm();
    logout();
    setUser({ username: 'Guest', isGuest: true });
    
    // Re-apply local guest settings
    const current = getSettings();
    const theme = THEME_MAP[current.theme] || THEME_MAP.Cyan;
    document.documentElement.style.setProperty('--theme-accent', theme.color);
    document.documentElement.style.setProperty('--theme-accent-glow', theme.glow);
    if (current.bgm) startBgm();

    setPage('selector');
  }

  function handleUserUpdate(updatedUser) {
    setUser(updatedUser);
    setStoredUser(updatedUser);
  }

  function handleSelect(id) {
    playClick();
    setCategory(id);
    if (id === 'anime') setPage('anime');
    else if (id === 'f1') setPage('f1');
    else if (id === 'football') setPage('football');
    else if (id === 'cars') setPage('cars');
    else if (id === 'profile') setPage('profile');
    else if (id === 'leaderboard') setPage('leaderboard');
    else if (id === 'settings') setPage('settings');
    else if (id === 'feedback') setPage('feedback');
    else if (id === 'auth') setPage('auth');
    else setPage('other');
  }

  return (
    <div className="App">
      {/* Animated background – always mounted */}
      <BgCanvas />

      {/* Loading screen */}
      {page === 'loading' && (
        <div className="app-loading-screen">
          <div className="app-loading-spinner" />
          <p className="app-loading-text">Loading Quiz Arena...</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {page === 'auth' && (
          <motion.div
            key="auth"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <AuthPage onAuthSuccess={handleAuthSuccess} onCancel={() => setPage('selector')} />
          </motion.div>
        )}

        {page === 'merge-prompt' && (
          <motion.div
            key="merge-prompt"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px'
            }}
          >
            <div 
              className="merge-prompt-card"
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '24px',
                padding: '40px',
                maxWidth: '500px',
                width: '100%',
                textAlign: 'center',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)',
                color: '#fff'
              }}
            >
              <span style={{ fontSize: '3.5rem', display: 'block', marginBottom: '15px' }}>🔄</span>
              
              <h2 style={{ fontSize: '1.8rem', fontWeight: 'bold', marginBottom: '15px', color: '#ffb347' }}>
                Merge Local Progress?
                <br />
                <span style={{ fontSize: '1.2rem', color: '#fff', display: 'block', marginTop: '5px', fontWeight: 'normal' }}>
                  دمج تقدمك الحالي؟
                </span>
              </h2>

              <p style={{ fontSize: '0.95rem', color: 'rgba(255,255,255,0.7)', lineHeight: '1.6', marginBottom: '25px' }}>
                We found <strong>{mergeGamesQueue.length}</strong> local game run(s) saved from your Guest session. 
                Would you like to merge this data with your account?
                <br />
                <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)', display: 'block', marginTop: '10px' }}>
                  لقد وجدنا بعض الجولات المحفوظة محلياً. هل تود دمجها مع حسابك الجديد لحفظها سحابياً؟
                </span>
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={async () => {
                    playClick();
                    try {
                      const { syncGuestGames } = await import('./api');
                      await syncGuestGames(mergeGamesQueue);
                    } catch (e) {
                      console.error('Failed to sync games:', e);
                    }
                    setMergeGamesQueue([]);
                    setPage('selector');
                  }}
                  style={{
                    background: 'linear-gradient(135deg, var(--theme-accent, #00D4FF), #0077ff)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '14px',
                    fontSize: '1rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    boxShadow: '0 5px 15px var(--theme-accent-glow)'
                  }}
                >
                  Merge Current Progress (دمج التقدم)
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    playClick();
                    localStorage.removeItem('quiz_guest_games');
                    setMergeGamesQueue([]);
                    setPage('selector');
                  }}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: 'rgba(255,255,255,0.8)',
                    borderRadius: '12px',
                    padding: '12px',
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  Discard & Start Fresh (بدء من جديد)
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}

        {page === 'selector' && (
          <motion.div
            key="selector"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <QuizSelector onSelectCategory={handleSelect} user={user} />
          </motion.div>
        )}

        {page === 'anime' && (
          <motion.div
            key="anime"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <AnimeQuizGame onBack={() => setPage('selector')} />
          </motion.div>
        )}

        {page === 'f1' && (
          <motion.div
            key="f1"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <F1QuizGame onBack={() => setPage('selector')} />
          </motion.div>
        )}

        {page === 'football' && (
          <motion.div
            key="football"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <FootballQuizGame onBack={() => setPage('selector')} />
          </motion.div>
        )}

        {page === 'cars' && (
          <motion.div
            key="cars"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <CarsQuizGame onBack={() => setPage('selector')} />
          </motion.div>
        )}

        {page === 'profile' && (
          <motion.div
            key="profile"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <ProfilePage
              onBack={() => setPage('selector')}
              user={user}
              onUserUpdate={handleUserUpdate}
              onGoToAuth={() => setPage('auth')}
            />
          </motion.div>
        )}

        {page === 'leaderboard' && (
          <motion.div
            key="leaderboard"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <LeaderboardPage onBack={() => setPage('selector')} />
          </motion.div>
        )}

        {page === 'settings' && (
          <motion.div
            key="settings"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <SettingsPage
              onBack={() => setPage('selector')}
              onLogout={handleLogout}
              onGoToAuth={() => setPage('auth')}
            />
          </motion.div>
        )}

        {page === 'feedback' && (
          <motion.div
            key="feedback"
            variants={pageIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ width: '100%', height: '100%', display: 'flex',
                     alignItems: 'center', justifyContent: 'center' }}
          >
            <FeedbackPage onBack={() => setPage('selector')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}