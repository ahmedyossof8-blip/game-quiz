import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { submitFeedback } from './api';

const EMOJIS = [
  { val: 1, char: '😡', label: 'Terrible' },
  { val: 2, char: '🙁', label: 'Bad' },
  { val: 3, char: '😐', label: 'Okay' },
  { val: 4, char: '🙂', label: 'Good' },
  { val: 5, char: '🤩', label: 'Excellent' },
];

export default function FeedbackPage({ onBack }) {
  const [rating, setRating] = useState(5);
  const [type, setType] = useState('Suggestion');
  const [comment, setComment] = useState('');
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;

    try {
      setLoading(true);
      setError('');
      await submitFeedback({ rating, type, comment, email });
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div className="feed-screen" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <button className="feed-back-btn" onClick={onBack}>← Back to Menu</button>

      <div className="feed-header">
        <h1 className="feed-title">SEND <span className="feed-title-accent">FEEDBACK</span></h1>
        <p className="feed-subtitle">Rate your experience and help us improve the game</p>
      </div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="feed-error"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            ⚠️ {error}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!submitted ? (
          <motion.form key="form" className="feed-card feed-form" onSubmit={handleSubmit} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
            {/* Rating section */}
            <div className="feed-form-group">
              <label className="feed-form-label">How would you rate the app?</label>
              <div className="feed-emoji-list">
                {EMOJIS.map(item => (
                  <button
                    type="button"
                    key={item.val}
                    className={`feed-emoji-btn ${rating === item.val ? 'active' : ''}`}
                    onClick={() => setRating(item.val)}
                  >
                    <span className="feed-emoji-char">{item.char}</span>
                    <span className="feed-emoji-lbl">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Type selector */}
            <div className="feed-form-group">
              <label className="feed-form-label">Feedback Category</label>
              <div className="feed-type-grid">
                {['Bug Report', 'Suggestion', 'Feature Request', 'Other'].map(cat => (
                  <button
                    type="button"
                    key={cat}
                    className={`feed-type-btn ${type === cat ? 'active' : ''}`}
                    onClick={() => setType(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Comment textarea */}
            <div className="feed-form-group">
              <label className="feed-form-label">Tell us more details</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What did you like or dislike? Do you have any suggestions?"
                className="feed-textarea"
                required
              />
            </div>

            {/* Email input */}
            <div className="feed-form-group">
              <label className="feed-form-label">Email Address (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email if you want a response"
                className="feed-input"
              />
            </div>

            <button type="submit" className="feed-submit-btn" disabled={loading}>
              {loading ? '⏳ Submitting...' : '📨 Submit Feedback'}
            </button>
          </motion.form>
        ) : (
          <motion.div key="success" className="feed-card feed-success" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9 }}>
            <span className="feed-success-icon">💌</span>
            <h2 className="feed-success-title">Thank you for your feedback!</h2>
            <p className="feed-success-desc">We appreciate your support and will review your comments to make the game even better.</p>
            <button type="button" className="feed-back-menu-btn" onClick={onBack}>Return to Menu</button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
