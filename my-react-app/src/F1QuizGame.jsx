import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { submitGameResult, isLoggedIn } from './api';
import { getSettings, playClick, playTick, playUrgentTick, playCorrect, playWrong } from './audio';

/* ── Constants ─────────────────────────────────────────────────── */
const TOTAL_QUESTIONS = 10;
const TIME_PER_Q      = 20;

const DIFF_META = {
  easy:   { label: 'Easy',   icon: '🟢', color: '#00ff88', points: 100 },
  medium: { label: 'Medium', icon: '🟡', color: '#ffd700', points: 200 },
  hard:   { label: 'Hard',   icon: '🔴', color: '#ff3b3b', points: 300 },
  mixed:  { label: 'Mixed',  icon: '🔮', color: '#b100ff', points: 'varies' },
};

const F1_COLOR  = '#E10600';
const F1_GLOW   = 'rgba(225,6,0,0.5)';

/* ── Helpers ───────────────────────────────────────────────────── */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function shuffleOptions(question) {
  const n = question.options_en.length;
  const order = shuffle([...Array(n).keys()]);
  return {
    ...question,
    options_en: order.map(i => question.options_en[i]),
    options_ar: order.map(i => question.options_ar[i]),
    correct: order.indexOf(question.correct),
  };
}

function pickQuestions(data, difficulty) {
  if (!data) return [];
  let pool = [];
  if (difficulty === 'mixed') {
    pool = [...(data.easy || []), ...(data.medium || []), ...(data.hard || [])];
  } else {
    pool = data[difficulty] || [];
  }
  return shuffle(pool).slice(0, TOTAL_QUESTIONS).map(shuffleOptions);
}

/* ── Sub-components ─────────────────────────────────────────────── */

/* Circular countdown ring */
function TimerRing({ timeLeft, total = TIME_PER_Q }) {
  const r = 26;
  const circ = 2 * Math.PI * r;
  const pct  = timeLeft / total;
  const dash  = pct * circ;
  const urgent = timeLeft <= 5;
  const col = urgent ? '#ff3b3b' : F1_COLOR;

  return (
    <div className="f1q-timer-ring">
      <svg width="68" height="68" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
        <circle
          cx="34" cy="34" r={r}
          fill="none"
          stroke={col}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          strokeDashoffset={circ * 0.25}
          style={{ transition: 'stroke-dasharray 0.9s linear', filter: `drop-shadow(0 0 6px ${col})` }}
        />
      </svg>
      <span className={`f1q-timer-num ${urgent ? 'urgent' : ''}`}>{timeLeft}</span>
    </div>
  );
}

/* Score badge (animated on change) */
function ScoreBadge({ score }) {
  return (
    <motion.div
      key={score}
      className="f1q-score-badge"
      initial={{ scale: 1.4, color: '#ffd700' }}
      animate={{ scale: 1, color: '#ffffff' }}
      transition={{ duration: 0.4 }}
    >
      ⭐ {score}
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Screen 1 – Difficulty Selector
══════════════════════════════════════════════════════════════════ */
function DifficultySelector({ onSelect, onBack }) {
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
    <motion.div className="f1q-screen" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}>
      <button className="f1q-back-btn" onClick={handleBack}>← Back to Menu</button>

      <div className="f1q-header">
        <span className="f1q-badge pulse-badge">🏎️ F1 Quiz</span>
        <h1 className="f1q-title">CHOOSE YOUR<br /><span className="f1q-title-accent">DIFFICULTY</span></h1>
        <p className="f1q-subtitle">Test your Formula 1 knowledge</p>
      </div>

      <div className="f1q-diff-grid">
        {diffs.map((d, i) => {
          const dm = DIFF_META[d];
          return (
            <motion.button
              key={d}
              className="f1q-diff-card"
              style={{ '--dc': dm.color, '--dg': dm.color + '44' }}
              onClick={() => handleSelect(d)}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ scale: 1.04, y: -3 }}
              whileTap={{ scale: 0.96 }}
            >
              <span className="f1q-diff-icon">{dm.icon}</span>
              <span className="f1q-diff-label">{dm.label}</span>
              <span className="f1q-diff-pts">
                {typeof dm.points === 'number' ? `+${dm.points} pts/q` : dm.points}
              </span>
              <div className="f1q-diff-bar" />
            </motion.button>
          );
        })}
      </div>

      <p className="f1q-info-text">10 random questions · 20 sec each</p>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Screen 2 – Active Quiz
══════════════════════════════════════════════════════════════════ */
function QuizScreen({ questions, difficulty, onFinish }) {
  const diffMeta = DIFF_META[difficulty];

  const [qIndex,     setQIndex]     = useState(0);
  const [timeLeft,   setTimeLeft]   = useState(TIME_PER_Q);
  const [selected,   setSelected]   = useState(null);
  const [locked,     setLocked]     = useState(false);
  const [lang,       setLang]       = useState(() => getSettings().language || 'en');
  const [scoreState, setScoreState] = useState(0);

  const scoreRef    = useRef(0);
  const answersRef  = useRef([]);
  const lockedRef   = useRef(false);
  const qIndexRef   = useRef(0);
  const timerRef    = useRef(null);

  useEffect(() => { qIndexRef.current = qIndex; }, [qIndex]);

  const currentQ = questions[qIndex];
  const isEn     = lang === 'en';

  const advance = useCallback(() => {
    const next = qIndexRef.current + 1;
    if (next >= questions.length) {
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
      className="f1q-quiz-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* ── Top Bar ── */}
      <div className="f1q-topbar">
        <div className="f1q-f1-chip">
          🏎️ F1 Racing
        </div>
        <ScoreBadge score={scoreState} />
        <div className="f1q-lang-toggle">
          <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
          <button className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>AR</button>
        </div>
      </div>

      {/* ── Progress bar ── */}
      <div className="f1q-progress-track">
        <motion.div
          className="f1q-progress-fill"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5 }}
        />
        <span className="f1q-q-counter">{qIndex + 1} / {questions.length}</span>
      </div>

      {/* ── Question card ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={qIndex}
          className="f1q-q-card"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0,  scale: 1 }}
          exit={{   opacity: 0, y: -40, scale: 1.02 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Timer + diff badge */}
          <div className="f1q-q-meta">
            <span className="f1q-diff-chip" style={{ color: diffMeta.color }}>
              {diffMeta.label}
            </span>
            <TimerRing timeLeft={timeLeft} />
          </div>

          {/* Question text */}
          <p className="f1q-q-text" dir={isEn ? 'ltr' : 'rtl'}>{qText}</p>

          {/* Options */}
          <div className="f1q-options-grid" dir={isEn ? 'ltr' : 'rtl'}>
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
                  className={`f1q-option ${state}`}
                  onClick={() => handleAnswer(i)}
                  disabled={locked}
                  whileHover={!locked ? { scale: 1.02, x: 4 } : {}}
                  whileTap={!locked ? { scale: 0.98 } : {}}
                  animate={state === 'correct' ? { scale: [1, 1.04, 1] } : {}}
                  transition={{ duration: 0.3 }}
                >
                  <span className="f1q-opt-letter">{String.fromCharCode(65 + i)}</span>
                  <span className="f1q-opt-text">{opt}</span>
                  {state === 'correct' && <span className="f1q-opt-mark">✓</span>}
                  {state === 'wrong'   && <span className="f1q-opt-mark">✗</span>}
                </motion.button>
              );
            })}
          </div>

          {/* Timeout banner */}
          <AnimatePresence>
            {locked && timeLeft === 0 && (
              <motion.div
                className="f1q-timeout-banner"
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
      <div className="f1q-dots">
        {questions.map((_, i) => (
          <div
            key={`dot-${i}`}
            className={`f1q-dot ${i < qIndex ? 'done' : i === qIndex ? 'current' : ''}`}
          />
        ))}
      </div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Screen 3 – Results
══════════════════════════════════════════════════════════════════ */
function ResultsScreen({ score, answers, difficulty, onReplay, onBack }) {
  const diffMeta = DIFF_META[difficulty];
  const correct  = answers.filter(a => a.correct).length;
  const accuracy = Math.round((correct / answers.length) * 100);

  let grade = '🏆 Champion!';
  if (accuracy < 40)       grade = '😅 Rookie';
  else if (accuracy < 60)  grade = '🌱 Getting There';
  else if (accuracy < 80)  grade = '⚡ Race Winner!';
  else if (accuracy < 100) grade = '🏆 Champion!';
  else                     grade = '🔥 Legendary!';

  const stars = accuracy >= 80 ? 3 : accuracy >= 60 ? 2 : accuracy >= 40 ? 1 : 0;

  return (
    <motion.div
      className="f1q-screen f1q-results"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Glow orb */}
      <div className="f1q-results-glow" />

      <motion.div
        className="f1q-results-icon"
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
      >
        🏎️
      </motion.div>

      <h2 className="f1q-results-grade">{grade}</h2>

      {/* Stars */}
      <div className="f1q-stars">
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
      <div className="f1q-stats-grid">
        <div className="f1q-stat">
          <span className="f1q-stat-val" style={{ color: F1_COLOR }}>{score}</span>
          <span className="f1q-stat-lbl">Score</span>
        </div>
        <div className="f1q-stat">
          <span className="f1q-stat-val" style={{ color: '#00ff88' }}>{correct}/{answers.length}</span>
          <span className="f1q-stat-lbl">Correct</span>
        </div>
        <div className="f1q-stat">
          <span className="f1q-stat-val" style={{ color: '#ffd700' }}>{accuracy}%</span>
          <span className="f1q-stat-lbl">Accuracy</span>
        </div>
      </div>

      {/* Answer review dots */}
      <div className="f1q-review-dots">
        {answers.map((a, i) => (
          <div
            key={i}
            className={`f1q-review-dot ${a.correct ? 'ok' : 'fail'}`}
            title={`Q${i+1}: ${a.correct ? 'Correct' : 'Wrong'}`}
          />
        ))}
      </div>

      {/* CTA Buttons */}
      <div className="f1q-results-btns">
        <motion.button
          className="f1q-btn-primary"
          onClick={onReplay}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
        >
          🔁 Play Again
        </motion.button>
        <motion.button
          className="f1q-btn-secondary"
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
   Root – F1QuizGame
══════════════════════════════════════════════════════════════════ */
export default function F1QuizGame({ onBack }) {
  const [step,       setStep]       = useState('diff');   // 'diff' | 'quiz' | 'results'
  const [difficulty, setDifficulty] = useState(null);
  const [questions,  setQuestions]  = useState([]);
  const [result,     setResult]     = useState(null);
  const [allData,    setAllData]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);

  /* Load JSON once */
  useEffect(() => {
    fetch('/f1_questions.json')
      .then(r => { if (!r.ok) throw new Error('Failed to load F1 questions'); return r.json(); })
      .then(d  => { setAllData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  function startQuiz(diff) {
    const qs = pickQuestions(allData, diff);
    setQuestions(qs);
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
        category: 'f1',
        difficulty,
        score: res.score,
        correct,
        total: res.answers.length,
        timeSpent: totalTime,
      }).catch(err => console.error('Failed to save game result:', err));
    }
  }

  if (loading) return (
    <div className="f1q-loading">
      <div className="f1q-spinner" />
      <p>Loading F1 questions…</p>
    </div>
  );

  if (error) return (
    <div className="f1q-loading">
      <p style={{ color: '#ff3b3b' }}>⚠ {error}</p>
      <button onClick={onBack} className="f1q-btn-secondary" style={{ marginTop: 16 }}>← Back</button>
    </div>
  );

  return (
    <div className="f1q-root">
      {/* F1 themed floating elements */}
      <div className="f1q-bg-elements" aria-hidden="true">
        {['🏁','🏎️','🔧','⚡','🏆','💨','🔴','🛞','🔥','🎯'].map((k, i) => (
          <span key={i} className="f1q-float-icon" style={{
            left: `${(i * 11) % 95}%`,
            animationDelay: `${i * 1.1}s`,
            animationDuration: `${14 + i * 1.5}s`,
          }}>{k}</span>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 'diff' && (
          <DifficultySelector
            key="diff"
            onSelect={d => startQuiz(d)}
            onBack={onBack}
          />
        )}

        {step === 'quiz' && (
          <QuizScreen
            key="quiz"
            questions={questions}
            difficulty={difficulty}
            onFinish={handleFinish}
          />
        )}

        {step === 'results' && result && (
          <ResultsScreen
            key="results"
            score={result.score}
            answers={result.answers}
            difficulty={difficulty}
            onReplay={() => startQuiz(difficulty)}
            onBack={() => { setStep('diff'); setDifficulty(null); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
