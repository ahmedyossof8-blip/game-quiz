import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchStats, updateProfile, uploadProfilePhoto, getStoredUser, isLoggedIn, API_HOST } from './api';

const AVATARS = ['🏎️', '🎮', '⚡', '⚽', '👑', '🔥', '👾', '🚀', '🎯', '💎', '🧠', '🏆'];

export default function ProfilePage({ onBack, user, onUserUpdate, onGoToAuth }) {
  const [userData, setUserData] = useState(() => {
    if (!isLoggedIn()) return { username: 'Guest Player', avatar: '🎮', bio: 'Local guest racer' };
    return user || getStoredUser();
  });
  const [stats, setStats] = useState(null);
  const [badges, setBadges] = useState([]);
  const [categoryStats, setCategoryStats] = useState([]);
  const [recentGames, setRecentGames] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(userData?.username || '');
  const [editAvatar, setEditAvatar] = useState(userData?.avatar || '🎮');
  const [editBio, setEditBio] = useState(userData?.bio || '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      setLoading(true);
      const data = await fetchStats();
      setStats({
        totalGames: data.totalGames,
        totalScore: data.totalScore,
        avgAccuracy: data.avgAccuracy,
        totalCorrect: data.totalCorrect,
        totalQuestions: data.totalQuestions,
        perfectGames: data.perfectGames,
      });
      setBadges(data.badges || []);
      setCategoryStats(data.categoryStats || []);
      setRecentGames(data.recentGames || []);
    } catch (err) {
      setError('Failed to load statistics');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    try {
      setSaving(true);
      setError('');
      const data = await updateProfile({
        username: editName,
        avatar: editAvatar,
        bio: editBio,
      });
      setUserData(data.user);
      if (onUserUpdate) onUserUpdate(data.user);
      setIsEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setSaving(true);
      setError('');
      const data = await uploadProfilePhoto(file);
      setUserData(data.user);
      if (onUserUpdate) onUserUpdate(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const startEditing = () => {
    setEditName(userData?.username || '');
    setEditAvatar(userData?.avatar || '🎮');
    setEditBio(userData?.bio || '');
    setIsEditing(true);
  };

  const getCategoryIcon = (cat) => {
    const icons = { f1: '🏎️', anime: '⚡', cars: '🚗', football: '⚽' };
    return icons[cat] || '🎮';
  };

  const getCategoryLabel = (cat) => {
    const labels = { f1: 'F1 Racing', anime: 'Anime', cars: 'Cars', football: 'Football' };
    return labels[cat] || cat;
  };

  const photoUrl = userData?.photo_url
    ? `${API_HOST}${userData.photo_url}`
    : null;

  return (
    <motion.div className="prof-screen" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <button className="prof-back-btn" onClick={onBack}>← Back to Menu</button>

      <div className="prof-header">
        <h1 className="prof-title">USER <span className="prof-title-accent">PROFILE</span></h1>
        <p className="prof-subtitle">Your achievements & statistics</p>
      </div>

      {!isLoggedIn() && (
        <motion.div 
          className="prof-guest-banner"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            margin: '0 auto 20px auto',
            width: '100%',
            maxWidth: '1200px',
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
          <p style={{ margin: 0, color: '#ffb347', fontSize: '0.9rem', textAlign: 'left', lineHeight: '1.4' }}>
            <strong>Guest Mode:</strong> Your scores & stats are stored locally. Sign in or sign up to save your results to the cloud permanently!
          </p>
          <button 
            onClick={onGoToAuth} 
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
            Sign In / Sign Up 🔑
          </button>
        </motion.div>
      )}

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="prof-error"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            ⚠️ {error}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="prof-content-grid">
        {/* Left Card: Avatar & Name Edit */}
        <div className="prof-card prof-left-card">
          {/* Profile Photo / Avatar */}
          <div className="prof-avatar-area">
            {photoUrl ? (
              <div className="prof-photo-display">
                <img src={photoUrl} alt="Profile" className="prof-photo-img" />
              </div>
            ) : (
              <div className="prof-avatar-display">{userData?.avatar || '🎮'}</div>
            )}
            {isLoggedIn() && (
              <>
                <button
                  className="prof-photo-upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload profile photo"
                >
                  📷
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handlePhotoUpload}
                />
              </>
            )}
          </div>

          {isEditing ? (
            <div className="prof-edit-form">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={20}
                className="prof-input"
                placeholder="Username"
              />
              <textarea
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                maxLength={120}
                className="prof-input prof-bio-input"
                placeholder="Write a short bio..."
                rows={2}
              />
              <div className="prof-avatar-picker">
                {AVATARS.map(av => (
                  <button
                    key={av}
                    className={`prof-av-btn ${editAvatar === av ? 'active' : ''}`}
                    onClick={() => setEditAvatar(av)}
                  >
                    {av}
                  </button>
                ))}
              </div>
              <div className="prof-edit-actions">
                <button className="prof-save-btn" onClick={handleSave} disabled={saving}>
                  {saving ? '⏳ Saving...' : '💾 Save Profile'}
                </button>
                <button className="prof-cancel-btn" onClick={() => setIsEditing(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="prof-view-form">
              <h2 className="prof-username">{userData?.username || 'Player'}</h2>
              {userData?.bio && <p className="prof-bio-text">{userData.bio}</p>}
              <span className="prof-rank-badge">
                {stats?.totalGames >= 25 ? '🔥 Legend' :
                 stats?.totalGames >= 10 ? '🏆 Champion' :
                 stats?.totalGames >= 5 ? '⚡ Challenger' :
                 '🎮 Rookie'}
              </span>
              <p className="prof-joined-date">
                Joined {userData?.created_at ? new Date(userData.created_at).toLocaleDateString() : 'recently'}
              </p>
              {isLoggedIn() ? (
                <button className="prof-edit-btn" onClick={startEditing}>✏️ Edit Profile</button>
              ) : (
                <button className="prof-edit-btn" onClick={onGoToAuth}>🔑 Sign In to Customize</button>
              )}
            </div>
          )}
        </div>

        {/* Right Card: Statistics */}
        <div className="prof-card prof-right-card">
          {loading ? (
            <div className="prof-loading">
              <div className="prof-spinner" />
              <p>Loading stats...</p>
            </div>
          ) : (
            <>
              <h3 className="prof-card-title">STATISTICS</h3>
              <div className="prof-stats-grid">
                <div className="prof-stat-box">
                  <span className="prof-stat-val">{stats?.totalScore || 0}</span>
                  <span className="prof-stat-lbl">Total Score</span>
                </div>
                <div className="prof-stat-box">
                  <span className="prof-stat-val">{stats?.totalGames || 0}</span>
                  <span className="prof-stat-lbl">Quiz Runs</span>
                </div>
                <div className="prof-stat-box">
                  <span className="prof-stat-val">{stats?.avgAccuracy || 0}%</span>
                  <span className="prof-stat-lbl">Avg Accuracy</span>
                </div>
                <div className="prof-stat-box">
                  <span className="prof-stat-val">{stats?.perfectGames || 0}</span>
                  <span className="prof-stat-lbl">Perfect Games</span>
                </div>
              </div>

              {/* Per-Category Breakdown */}
              {categoryStats.length > 0 && (
                <>
                  <h3 className="prof-card-title" style={{ marginTop: '20px' }}>CATEGORY BREAKDOWN</h3>
                  <div className="prof-category-list">
                    {categoryStats.map(cat => (
                      <div key={cat.category} className="prof-cat-row">
                        <span className="prof-cat-icon">{getCategoryIcon(cat.category)}</span>
                        <div className="prof-cat-info">
                          <p className="prof-cat-name">{getCategoryLabel(cat.category)}</p>
                          <p className="prof-cat-detail">
                            {cat.games} games · Best: {cat.bestScore} pts · Avg: {Math.round(cat.avgAccuracy)}%
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Badges */}
              <h3 className="prof-card-title" style={{ marginTop: '20px' }}>BADGES</h3>
              <div className="prof-badges-list">
                {badges.map(badge => (
                  <div key={badge.id} className={`prof-badge-item ${badge.unlocked ? 'unlocked' : 'locked'}`}>
                    <span className="prof-badge-icon">{badge.icon}</span>
                    <div className="prof-badge-info">
                      <p className="prof-badge-title">{badge.title}</p>
                      <p className="prof-badge-desc">{badge.description}</p>
                    </div>
                    {badge.unlocked ? (
                      <span className="prof-badge-status">✅ Unlocked</span>
                    ) : (
                      <span className="prof-badge-status locked-txt">🔒 Locked</span>
                    )}
                  </div>
                ))}
              </div>

              {/* Recent Games */}
              {recentGames.length > 0 && (
                <>
                  <h3 className="prof-card-title" style={{ marginTop: '20px' }}>RECENT GAMES</h3>
                  <div className="prof-recent-list">
                    {recentGames.map(game => (
                      <div key={game.id} className="prof-recent-row">
                        <span className="prof-recent-icon">{getCategoryIcon(game.category)}</span>
                        <div className="prof-recent-info">
                          <p className="prof-recent-name">{getCategoryLabel(game.category)} · {game.difficulty}</p>
                          <p className="prof-recent-detail">
                            {game.correct}/{game.total} correct · {game.accuracy}% accuracy
                          </p>
                        </div>
                        <span className="prof-recent-score">+{game.score}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
