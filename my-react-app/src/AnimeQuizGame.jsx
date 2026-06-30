import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { submitGameResult, isLoggedIn } from './api';
import { getSettings, playClick, playTick, playUrgentTick, playCorrect, playWrong } from './audio';

/* ── Constants ─────────────────────────────────────────────────── */
const TOTAL_QUESTIONS = 10;
const TIME_PER_Q      = 20;

const ANIME_META = {
  death_note:      { label: 'Death Note',      icon: '📓', color: '#ff3b3b', glow: 'rgba(255,59,59,0.5)' },
  attack_on_titan: { label: 'Attack on Titan', icon: '⚔️', color: '#a0ff60', glow: 'rgba(160,255,96,0.5)' },
  bleach:          { label: 'Bleach',           icon: '🌙', color: '#00d4ff', glow: 'rgba(0,212,255,0.5)' },
  demon_slayer:    { label: 'Demon Slayer',     icon: '🌊', color: '#ff6b6b', glow: 'rgba(255,107,107,0.5)' },
  dragon_ball:     { label: 'Dragon Ball',      icon: '⚡', color: '#ffd700', glow: 'rgba(255,215,0,0.5)' },
  hunter:          { label: 'Hunter × Hunter',  icon: '🎯', color: '#00ff88', glow: 'rgba(0,255,136,0.5)' },
  jujutsu_kaisen:  { label: 'Jujutsu Kaisen',  icon: '👁', color: '#b100ff', glow: 'rgba(177,0,255,0.5)' },
  naruto:          { label: 'Naruto',           icon: '🍥', color: '#ff8800', glow: 'rgba(255,136,0,0.5)' },
  one_piece:       { label: 'One Piece',        icon: '🏴‍☠️', color: '#ffb347', glow: 'rgba(255,179,71,0.5)' },
};

const DIFF_META = {
  easy:   { label: 'Easy',   color: '#00ff88', points: 100 },
  medium: { label: 'Medium', color: '#ffd700', points: 200 },
  hard:   { label: 'Hard',   color: '#ff3b3b', points: 300 },
  mixed:  { label: 'Mixed',  color: '#b100ff', points: 'varies' },
};

/* ── Helpers ───────────────────────────────────────────────────── */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Shuffle the answer options of a single question and remap the
 * `correct` index so it still points at the right answer.
 */
function shuffleOptions(question) {
  const n = question.options_en.length;

  // Create a shuffled index order: e.g. [2, 0, 3, 1]
  const order = shuffle([...Array(n).keys()]);

  return {
    ...question,
    options_en: order.map(i => question.options_en[i]),
    options_ar: order.map(i => question.options_ar[i]),
    // The original correct answer was at index `question.correct`.
    // After shuffling, it now lives at the position where `order[pos] === question.correct`.
    correct: order.indexOf(question.correct),
  };
}

function pickQuestions(data, animeKey, difficulty) {
  const anime = data[animeKey];
  if (!anime) return [];
  let pool = [];
  if (difficulty === 'mixed') {
    pool = [...anime.easy, ...anime.medium, ...anime.hard];
  } else {
    pool = anime[difficulty] || [];
  }
  // Shuffle question order AND shuffle each question's options
  return shuffle(pool).slice(0, TOTAL_QUESTIONS).map(shuffleOptions);
}

/* ── Sub-components ─────────────────────────────────────────────── */

/* Circular countdown ring */
function TimerRing({ timeLeft, total = TIME_PER_Q, color }) {
  const r = 26;
  const circ = 2 * Math.PI * r;
  const pct  = timeLeft / total;
  const dash  = pct * circ;
  const urgent = timeLeft <= 5;

  return (
    <div className="aqg-timer-ring" style={{ '--ring-color': urgent ? '#ff3b3b' : color }}>
      <svg width="68" height="68" viewBox="0 0 68 68">
        {/* track */}
        <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
        {/* progress */}
        <circle
          cx="34" cy="34" r={r}
          fill="none"
          stroke={urgent ? '#ff3b3b' : color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          strokeDashoffset={circ * 0.25}
          style={{ transition: 'stroke-dasharray 0.9s linear', filter: `drop-shadow(0 0 6px ${urgent ? '#ff3b3b' : color})` }}
        />
      </svg>
      <span className={`aqg-timer-num ${urgent ? 'urgent' : ''}`}>{timeLeft}</span>
    </div>
  );
}

/* Score badge (animated on change) */
function ScoreBadge({ score }) {
  return (
    <motion.div
      key={score}
      className="aqg-score-badge"
      initial={{ scale: 1.4, color: '#ffd700' }}
      animate={{ scale: 1, color: '#ffffff' }}
      transition={{ duration: 0.4 }}
    >
      ⭐ {score}
    </motion.div>
  );
}

function AnimeSelector({ onSelect, onBack }) {
  const animeList = Object.entries(ANIME_META);

  const handleSelect = (key) => {
    playClick();
    onSelect(key);
  };

  const handleBack = () => {
    playClick();
    onBack();
  };

  return (
    <motion.div className="aqg-screen" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}>
      <button className="aqg-back-btn" onClick={handleBack}>← Back to Menu</button>
      <div className="aqg-header">
        <span className="aqg-badge pulse-badge">⚡ Anime Quiz</span>
        <h1 className="aqg-title">CHOOSE YOUR<br /><span className="aqg-title-accent">ANIME</span></h1>
        <p className="aqg-subtitle">Select an anime to begin the challenge</p>
      </div>

      <div className="aqg-anime-grid">
        {animeList.map(([key, meta], i) => (
          <motion.button
            key={key}
            className="aqg-anime-card"
            style={{ '--ac': meta.color, '--ag': meta.glow }}
            onClick={() => handleSelect(key)}
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
            whileHover={{ scale: 1.05, y: -4 }}
            whileTap={{ scale: 0.96 }}
          >
            <span className="aqg-anime-icon">{meta.icon}</span>
            <span className="aqg-anime-label">{meta.label}</span>
            <div className="aqg-anime-bar" />
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

/* ── Difficulty Selector ── */
function DifficultySelector({ animeKey, onSelect, onBack }) {
  const meta = ANIME_META[animeKey];
  const diffs = ['easy', 'medium', 'hard', 'mixed'];

  const handleSelect = (d) => {
    playClick();
    onSelect(d);
  };

  const handleBack = () => {
    playClick();
    onBack();
  };

  return (
    <motion.div className="aqg-screen" initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }}>
      <button className="aqg-back-btn" onClick={handleBack}>← Back</button>

      <div className="aqg-header">
        <span className="aqg-anime-hero-icon">{meta.icon}</span>
        <h1 className="aqg-title" style={{ color: meta.color }}>{meta.label}</h1>
        <p className="aqg-subtitle">Choose your difficulty level</p>
      </div>

      <div className="aqg-diff-grid">
        {diffs.map((d, i) => {
          const dm = DIFF_META[d];
          return (
            <motion.button
              key={d}
              className="aqg-diff-card"
              style={{ '--dc': dm.color, '--dg': dm.color + '44' }}
              onClick={() => handleSelect(d)}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ scale: 1.04, y: -3 }}
              whileTap={{ scale: 0.96 }}
            >
              <span className="aqg-diff-label">{dm.label}</span>
              <span className="aqg-diff-pts">
                {typeof dm.points === 'number' ? `+${dm.points} pts/q` : dm.points}
              </span>
              <div className="aqg-diff-bar" />
            </motion.button>
          );
        })}
      </div>

      <p className="aqg-info-text">10 random questions · 20 sec each</p>
    </motion.div>
  );
}/* ══════════════════════════════════════════════════════════════════
   Screen 3 – Active Quiz
══════════════════════════════════════════════════════════════════ */
function QuizScreen({ questions, animeKey, difficulty, onFinish }) {
  const meta     = ANIME_META[animeKey];
  const diffMeta = DIFF_META[difficulty];

  const [qIndex,     setQIndex]     = useState(0);
  const [timeLeft,   setTimeLeft]   = useState(TIME_PER_Q);
  const [selected,   setSelected]   = useState(null);
  const [locked,     setLocked]     = useState(false);
  const [lang,       setLang]       = useState(() => getSettings().language || 'en');
  const [scoreState, setScoreState] = useState(0); // for display

  // Use refs to avoid stale closures in setInterval
  const scoreRef    = useRef(0);
  const answersRef  = useRef([]);
  const lockedRef   = useRef(false);
  const qIndexRef   = useRef(0);
  const timerRef    = useRef(null);

  // Sync qIndex ref
  useEffect(() => { qIndexRef.current = qIndex; }, [qIndex]);

  const currentQ = questions[qIndex];
  const isEn     = lang === 'en';

  // Called once when we want to move to the next question or finish
  const advance = useCallback(() => {
    const next = qIndexRef.current + 1;
    if (next >= questions.length) {
      // Done — call onFinish with snapshot values
      onFinish({ score: scoreRef.current, answers: answersRef.current });
    } else {
      setQIndex(next);
    }
  }, [questions.length, onFinish]);

  // Reset per-question state
  useEffect(() => {
    setTimeLeft(TIME_PER_Q);
    setSelected(null);
    setLocked(false);
    lockedRef.current = false;
  }, [qIndex]);

  // Timer
  useEffect(() => {
    clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        const next = t - 1;
        if (next <= 0) {
          clearInterval(timerRef.current);
          if (!lockedRef.current) {
            lockedRef.current = true;
            setLocked(true);
            playWrong(); // Sad sound on timeout
            answersRef.current = [...answersRef.current, { correct: false, timeUsed: TIME_PER_Q, timeout: true }];
            setTimeout(advance, 1200);
          }
          return 0;
        }

        // Play tick sound
        if (next <= 5) {
          playUrgentTick();
        } else {
          playTick();
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [qIndex, advance]);

  function handleAnswer(idx) {
    if (lockedRef.current) return;
    clearInterval(timerRef.current);
    lockedRef.current = true;
    setLocked(true);
    setSelected(idx);

    const isCorrect = idx === currentQ.correct;

    // Play correct/wrong sound
    if (isCorrect) {
      playCorrect();
    } else {
      playWrong();
    }

    const pts = isCorrect
      ? (typeof diffMeta.points === 'number' ? diffMeta.points : 200)
      : 0;

    scoreRef.current  += pts;
    setScoreState(scoreRef.current);
    answersRef.current = [
      ...answersRef.current,
      { correct: isCorrect, timeUsed: TIME_PER_Q - timeLeft },
    ];

    setTimeout(advance, 1400);
  }

  const opts    = isEn ? currentQ.options_en : currentQ.options_ar;
  const qText   = isEn ? currentQ.questionText_en : currentQ.questionText_ar;
  const progress = (qIndex / questions.length) * 100;

  return (
    <motion.div
      className="aqg-quiz-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* ── Top Bar ── */}
      <div className="aqg-topbar">
        <div className="aqg-anime-chip" style={{ '--ac': meta.color }}>
          {meta.icon} {meta.label}
        </div>
        <ScoreBadge score={scoreState} />
        <div className="aqg-lang-toggle">
          <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
          <button className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>AR</button>
        </div>
      </div>

      {/* ── Progress bar ── */}
      <div className="aqg-progress-track">
        <motion.div
          className="aqg-progress-fill"
          style={{ '--ac': meta.color }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5 }}
        />
        <span className="aqg-q-counter">{qIndex + 1} / {questions.length}</span>
      </div>

      {/* ── Question card ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={qIndex}
          className="aqg-q-card"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0,  scale: 1 }}
          exit={{   opacity: 0, y: -40, scale: 1.02 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Timer + diff badge */}
          <div className="aqg-q-meta">
            <span className="aqg-diff-chip" style={{ color: diffMeta.color }}>
              {diffMeta.label}
            </span>
            <TimerRing timeLeft={timeLeft} color={meta.color} />
          </div>

          {/* Question text */}
          <p className="aqg-q-text" dir={isEn ? 'ltr' : 'rtl'}>{qText}</p>

          {/* Options */}
          <div className="aqg-options-grid" dir={isEn ? 'ltr' : 'rtl'}>
            {opts.map((opt, i) => {
              let state = 'idle';
              if (locked) {
                if (i === currentQ.correct)          state = 'correct';
                else if (i === selected)             state = 'wrong';
                else                                 state = 'dim';
              }
              return (
                <motion.button
                  key={i}
                  className={`aqg-option ${state}`}
                  style={{ '--ac': meta.color }}
                  onClick={() => handleAnswer(i)}
                  disabled={locked}
                  whileHover={!locked ? { scale: 1.02, x: 4 } : {}}
                  whileTap={!locked ? { scale: 0.98 } : {}}
                  animate={state === 'correct' ? { scale: [1, 1.04, 1] } : {}}
                  transition={{ duration: 0.3 }}
                >
                  <span className="aqg-opt-letter">{String.fromCharCode(65 + i)}</span>
                  <span className="aqg-opt-text">{opt}</span>
                  {state === 'correct' && <span className="aqg-opt-mark">✓</span>}
                  {state === 'wrong'   && <span className="aqg-opt-mark">✗</span>}
                </motion.button>
              );
            })}
          </div>

          {/* Timeout banner */}
          <AnimatePresence>
            {locked && timeLeft === 0 && (
              <motion.div
                className="aqg-timeout-banner"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                ⏱ Time's up!
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>

      {/* ── Question dots ── */}
      <div className="aqg-dots">
        {questions.map((_, i) => (
          <div
            key={`dot-${i}`}
            className={`aqg-dot ${i < qIndex ? 'done' : i === qIndex ? 'current' : ''}`}
            style={{ '--ac': meta.color }}
          />
        ))}
      </div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Screen 4 – Results
══════════════════════════════════════════════════════════════════ */
function ResultsScreen({ score, answers, animeKey, difficulty, onReplay, onBack }) {
  const meta     = ANIME_META[animeKey];
  const diffMeta = DIFF_META[difficulty];
  const correct  = answers.filter(a => a.correct).length;
  const accuracy = Math.round((correct / answers.length) * 100);
  const maxScore = (typeof diffMeta.points === 'number' ? diffMeta.points : 200) * TOTAL_QUESTIONS;

  let grade = '🔥 Legendary!';
  if (accuracy < 40)       grade = '😅 Keep Training';
  else if (accuracy < 60)  grade = '🌱 Getting There';
  else if (accuracy < 80)  grade = '⚡ Solid!';
  else if (accuracy < 100) grade = '🏆 Amazing!';

  const stars = accuracy >= 80 ? 3 : accuracy >= 60 ? 2 : accuracy >= 40 ? 1 : 0;

  return (
    <motion.div
      className="aqg-screen aqg-results"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Glow orb */}
      <div className="aqg-results-glow" style={{ background: `radial-gradient(circle, ${meta.glow} 0%, transparent 70%)` }} />

      <motion.div
        className="aqg-results-icon"
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
      >
        {meta.icon}
      </motion.div>

      <h2 className="aqg-results-grade">{grade}</h2>

      {/* Stars */}
      <div className="aqg-stars">
        {[0,1,2].map(i => (
          <motion.span
            key={i}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: i < stars ? 1 : 0.2, scale: 1 }}
            transition={{ delay: 0.4 + i * 0.12, type: 'spring' }}
            style={{ fontSize: '2rem' }}
          >⭐</motion.span>
        ))}
      </div>

      {/* Stats grid */}
      <div className="aqg-stats-grid">
        <div className="aqg-stat">
          <span className="aqg-stat-val" style={{ color: meta.color }}>{score}</span>
          <span className="aqg-stat-lbl">Score</span>
        </div>
        <div className="aqg-stat">
          <span className="aqg-stat-val" style={{ color: '#00ff88' }}>{correct}/{answers.length}</span>
          <span className="aqg-stat-lbl">Correct</span>
        </div>
        <div className="aqg-stat">
          <span className="aqg-stat-val" style={{ color: '#ffd700' }}>{accuracy}%</span>
          <span className="aqg-stat-lbl">Accuracy</span>
        </div>
      </div>

      {/* Answer review dots */}
      <div className="aqg-review-dots">
        {answers.map((a, i) => (
          <div
            key={i}
            className={`aqg-review-dot ${a.correct ? 'ok' : 'fail'}`}
            title={`Q${i+1}: ${a.correct ? 'Correct' : 'Wrong'}`}
          />
        ))}
      </div>

      {/* CTA Buttons */}
      <div className="aqg-results-btns">
        <motion.button
          className="aqg-btn-primary"
          style={{ '--ac': meta.color, '--ag': meta.glow }}
          onClick={onReplay}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
        >
          🔁 Play Again
        </motion.button>
        <motion.button
          className="aqg-btn-secondary"
          onClick={onBack}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
        >
          ← Menu
        </motion.button>
      </div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Root – AnimeQuizGame
══════════════════════════════════════════════════════════════════ */
export default function AnimeQuizGame({ onBack }) {
  const [step,       setStep]       = useState('anime');   // 'anime' | 'diff' | 'quiz' | 'results'
  const [animeKey,   setAnimeKey]   = useState(null);
  const [difficulty, setDifficulty] = useState(null);
  const [questions,  setQuestions]  = useState([]);
  const [result,     setResult]     = useState(null);
  const [allData,    setAllData]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);

  /* Load JSON once */
  useEffect(() => {
    fetch('/all_questions_sorted.json')
      .then(r => { if (!r.ok) throw new Error('Failed to load questions'); return r.json(); })
      .then(d  => { setAllData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  function startQuiz(ak, diff) {
    const qs = pickQuestions(allData, ak, diff);
    setQuestions(qs);
    setAnimeKey(ak);
    setDifficulty(diff);
    setResult(null);
    setStep('quiz');
  }

  function handleFinish(res) {
    setResult(res);
    setStep('results');

    // Submit to backend
    if (isLoggedIn()) {
      const correct = res.answers.filter(a => a.correct).length;
      const totalTime = res.answers.reduce((sum, a) => sum + (a.timeUsed || 0), 0);
      submitGameResult({
        category: 'anime',
        difficulty,
        score: res.score,
        correct,
        total: res.answers.length,
        timeSpent: totalTime,
      }).catch(err => console.error('Failed to save game result:', err));
    }
  }

  if (loading) return (
    <div className="aqg-loading">
      <div className="aqg-spinner" />
      <p>Loading questions…</p>
    </div>
  );

  if (error) return (
    <div className="aqg-loading">
      <p style={{ color: '#ff3b3b' }}>⚠ {error}</p>
      <button onClick={onBack} className="aqg-btn-secondary" style={{ marginTop: 16 }}>← Back</button>
    </div>
  );

  return (
    <div className="aqg-root">
      {/* Anime-themed floating kanji/symbols in bg */}
      <div className="aqg-bg-symbols" aria-hidden="true">
        {['忍','力','魂','剣','夢','気','闇','光','風','水'].map((k, i) => (
          <span key={i} className="aqg-kanji" style={{
            left: `${(i * 11) % 95}%`,
            animationDelay: `${i * 1.1}s`,
            animationDuration: `${14 + i * 1.5}s`,
            color: Object.values(ANIME_META)[i % 9].color,
          }}>{k}</span>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 'anime' && (
          <AnimeSelector
            key="anime"
            onSelect={k => { setAnimeKey(k); setStep('diff'); }}
            onBack={onBack}
          />
        )}

        {step === 'diff' && (
          <DifficultySelector
            key="diff"
            animeKey={animeKey}
            onSelect={d => startQuiz(animeKey, d)}
            onBack={() => setStep('anime')}
          />
        )}

        {step === 'quiz' && (
          <QuizScreen
            key="quiz"
            questions={questions}
            animeKey={animeKey}
            difficulty={difficulty}
            onFinish={handleFinish}
          />
        )}

        {step === 'results' && result && (
          <ResultsScreen
            key="results"
            score={result.score}
            answers={result.answers}
            animeKey={animeKey}
            difficulty={difficulty}
            onReplay={() => startQuiz(animeKey, difficulty)}
            onBack={() => { setStep('anime'); setAnimeKey(null); setDifficulty(null); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
