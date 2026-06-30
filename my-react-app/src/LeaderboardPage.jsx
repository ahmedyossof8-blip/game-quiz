import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { fetchLeaderboard, API_HOST } from './api';

const CATEGORIES = [
  { id: 'all', label: 'All', icon: '🌐' },
  { id: 'f1', label: 'F1', icon: '🏎️' },
  { id: 'anime', label: 'Anime', icon: '⚡' },
  { id: 'cars', label: 'Cars', icon: '🚗' },
  { id: 'football', label: 'Football', icon: '⚽' },
];

export default function LeaderboardPage({ onBack }) {
  const [board, setBoard] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadLeaderboard(activeCategory);
  }, [activeCategory]);

  async function loadLeaderboard(category) {
    try {
      setLoading(true);
      setError('');
      const data = await fetchLeaderboard(category, 20);
      setBoard(data.leaderboard || []);
    } catch (err) {
      setError('Failed to load leaderboard');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div className="lead-screen" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <button className="lead-back-btn" onClick={onBack}>← Back to Menu</button>

      <div className="lead-header">
        <h1 className="lead-title">LEADER<span className="lead-title-accent">BOARD</span></h1>
        <p className="lead-subtitle">Global rankings of top quiz masters</p>
      </div>

      {/* Category filter tabs */}
      <div className="lead-filter-tabs">
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            className={`lead-filter-tab ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat.id)}
          >
            <span>{cat.icon}</span> {cat.label}
          </button>
        ))}
      </div>

      <div className="lead-container">
        {loading ? (
          <div className="lead-loading">
            <div className="lead-spinner" />
            <p>Loading rankings...</p>
          </div>
        ) : error ? (
          <div className="lead-error">
            <p>⚠️ {error}</p>
            <button className="lead-retry-btn" onClick={() => loadLeaderboard(activeCategory)}>Retry</button>
          </div>
        ) : board.length === 0 ? (
          <div className="lead-empty">
            <span className="lead-empty-icon">🏆</span>
            <p className="lead-empty-text">No players yet!</p>
            <p className="lead-empty-sub">Be the first to play and claim the top spot!</p>
          </div>
        ) : (
          <>
            {/* Top 3 podium display */}
            {board.length >= 3 && (
              <div className="lead-podium">
                {/* 2nd place */}
                <div className="podium-col second">
                  {board[1].photoUrl ? (
                    <img src={`${API_HOST}${board[1].photoUrl}`} alt="" className="podium-photo" />
                  ) : (
                    <div className="podium-avatar">{board[1].avatar}</div>
                  )}
                  <p className="podium-name">{board[1].username}</p>
                  <div className="podium-bar">
                    <span className="podium-rank-num">2</span>
                    <span className="podium-score-val">{board[1].totalScore}</span>
                  </div>
                </div>

                {/* 1st place */}
                <div className="podium-col first">
                  <div className="podium-avatar first-avatar">👑</div>
                  {board[0].photoUrl ? (
                    <img src={`${API_HOST}${board[0].photoUrl}`} alt="" className="podium-photo" />
                  ) : (
                    <div className="podium-avatar">{board[0].avatar}</div>
                  )}
                  <p className="podium-name">{board[0].username}</p>
                  <div className="podium-bar">
                    <span className="podium-rank-num">1</span>
                    <span className="podium-score-val">{board[0].totalScore}</span>
                  </div>
                </div>

                {/* 3rd place */}
                <div className="podium-col third">
                  {board[2].photoUrl ? (
                    <img src={`${API_HOST}${board[2].photoUrl}`} alt="" className="podium-photo" />
                  ) : (
                    <div className="podium-avatar">{board[2].avatar}</div>
                  )}
                  <p className="podium-name">{board[2].username}</p>
                  <div className="podium-bar">
                    <span className="podium-rank-num">3</span>
                    <span className="podium-score-val">{board[2].totalScore}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Scrollable list of ranks */}
            <div className="lead-list">
              {board.map((item, idx) => (
                <motion.div
                  key={item.id}
                  className={`lead-row ${item.isCurrentUser ? 'user-row' : ''}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04 }}
                >
                  <span className="lead-row-rank">
                    {item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : item.rank}
                  </span>
                  {item.photoUrl ? (
                    <img src={`${API_HOST}${item.photoUrl}`} alt="" className="lead-row-photo" />
                  ) : (
                    <span className="lead-row-avatar">{item.avatar}</span>
                  )}
                  <span className="lead-row-name">
                    {item.username}
                    {item.isCurrentUser && <span className="lead-you-badge">YOU</span>}
                  </span>
                  <span className="lead-row-score">{item.totalScore} pts</span>
                  <span className="lead-row-acc">{item.avgAccuracy}% accuracy</span>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
