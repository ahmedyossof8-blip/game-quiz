import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { signup, login } from './api';

export default function AuthPage({ onAuthSuccess, onCancel }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const isSignup = mode === 'signup';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isSignup) {
        if (!username.trim()) throw new Error('Username is required');
        if (password !== confirmPass) throw new Error('Passwords do not match');
        if (password.length < 6) throw new Error('Password must be at least 6 characters');

        const data = await signup(username.trim(), email.trim(), password);
        onAuthSuccess(data.user);
      } else {
        const data = await login(email.trim(), password);
        onAuthSuccess(data.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode(isSignup ? 'login' : 'signup');
    setError('');
  };

  return (
    <motion.div
      className="auth-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Decorative elements */}
      <div className="auth-bg-shapes" aria-hidden="true">
        <div className="auth-shape auth-shape-1" />
        <div className="auth-shape auth-shape-2" />
        <div className="auth-shape auth-shape-3" />
      </div>

      <div className="auth-container">
        {/* Header */}
        <motion.div
          className="auth-header"
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <span className="auth-logo">🎮</span>
          <h1 className="auth-title">QUIZ <span className="auth-title-accent">ARENA</span></h1>
          <p className="auth-subtitle">
            {isSignup ? 'Create your account to start playing' : 'Welcome back, champion!'}
          </p>
        </motion.div>

        {/* Mode toggle tabs */}
        <div className="auth-tabs">
          <button
            className={`auth-tab ${!isSignup ? 'active' : ''}`}
            onClick={() => switchMode()}
          >
            Sign In
          </button>
          <button
            className={`auth-tab ${isSignup ? 'active' : ''}`}
            onClick={() => switchMode()}
          >
            Sign Up
          </button>
          <motion.div
            className="auth-tab-indicator"
            animate={{ x: isSignup ? '100%' : '0%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          />
        </div>

        {/* Error message */}
        <AnimatePresence>
          {error && (
            <motion.div
              className="auth-error"
              initial={{ opacity: 0, y: -10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -10, height: 0 }}
            >
              <span className="auth-error-icon">⚠️</span>
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form */}
        <AnimatePresence mode="wait">
          <motion.form
            key={mode}
            className="auth-form"
            onSubmit={handleSubmit}
            initial={{ opacity: 0, x: isSignup ? 30 : -30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: isSignup ? -30 : 30 }}
            transition={{ duration: 0.25 }}
          >
            {/* Username (signup only) */}
            {isSignup && (
              <div className="auth-field">
                <label className="auth-label">Username</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">👤</span>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="Choose a username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    minLength={3}
                    maxLength={20}
                    autoComplete="username"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div className="auth-field">
              <label className="auth-label">Email</label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon">📧</span>
                <input
                  type="email"
                  className="auth-input"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Password */}
            <div className="auth-field">
              <label className="auth-label">Password</label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon">🔒</span>
                <input
                  type={showPass ? 'text' : 'password'}
                  className="auth-input"
                  placeholder={isSignup ? 'Create a password (6+ chars)' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="auth-pass-toggle"
                  onClick={() => setShowPass(!showPass)}
                  tabIndex={-1}
                >
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {/* Confirm Password (signup only) */}
            {isSignup && (
              <div className="auth-field">
                <label className="auth-label">Confirm Password</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">🔐</span>
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="auth-input"
                    placeholder="Confirm your password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

            {/* Submit button */}
            <motion.button
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? (
                <span className="auth-spinner" />
              ) : (
                <>
                  {isSignup ? '🚀 Create Account' : '⚡ Sign In'}
                </>
              )}
            </motion.button>
          </motion.form>
        </AnimatePresence>

        {/* Bottom switch */}
        <p className="auth-switch-text">
          {isSignup ? 'Already have an account?' : "Don't have an account?"}
          <button className="auth-switch-btn" onClick={switchMode}>
            {isSignup ? 'Sign In' : 'Sign Up'}
          </button>
        </p>

        {onCancel && (
          <button 
            type="button" 
            className="auth-guest-cancel-btn" 
            onClick={onCancel}
            style={{
              marginTop: '15px',
              background: 'transparent',
              border: 'none',
              color: 'rgba(255,255,255,0.6)',
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: '0.9rem',
              transition: 'color 0.2s ease',
              outline: 'none'
            }}
          >
            ← Cancel & Play as Guest
          </button>
        )}
      </div>
    </motion.div>
  );
}
