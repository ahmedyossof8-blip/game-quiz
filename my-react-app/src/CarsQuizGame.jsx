import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { submitGameResult, isLoggedIn } from './api';
import { getSettings, playClick, playTick, playUrgentTick, playCorrect, playWrong } from './audio';

const TOTAL_QUESTIONS = 10;
const TIME_PER_Q = 20;
const DIFF_META = {
  easy:   { label: 'Easy',   icon: '🟢', color: '#00ff88', points: 100 },
  medium: { label: 'Medium', icon: '🟡', color: '#ffd700', points: 200 },
  hard:   { label: 'Hard',   icon: '🔴', color: '#ff3b3b', points: 300 },
  mixed:  { label: 'Mixed',  icon: '🔮', color: '#b100ff', points: 'varies' },
};
const CAR_COLOR = '#00D4FF';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function shuffleOptions(q) {
  const n = q.options_en.length;
  const order = shuffle([...Array(n).keys()]);
  return { ...q, options_en: order.map(i => q.options_en[i]), options_ar: order.map(i => q.options_ar[i]), correct: order.indexOf(q.correct) };
}

function pickQuestions(data, difficulty) {
  if (!data) return [];
  let pool = difficulty === 'mixed' ? [...(data.easy||[]), ...(data.medium||[]), ...(data.hard||[])] : data[difficulty] || [];
  return shuffle(pool).slice(0, TOTAL_QUESTIONS).map(shuffleOptions);
}

function TimerRing({ timeLeft, total = TIME_PER_Q }) {
  const r = 26, circ = 2 * Math.PI * r, dash = (timeLeft / total) * circ;
  const urgent = timeLeft <= 5, col = urgent ? '#ff3b3b' : CAR_COLOR;
  return (
    <div className="carq-timer-ring">
      <svg width="68" height="68" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="4" />
        <circle cx="34" cy="34" r={r} fill="none" stroke={col} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`} strokeDashoffset={circ * 0.25}
          style={{ transition: 'stroke-dasharray 0.9s linear', filter: `drop-shadow(0 0 5px ${col})` }} />
      </svg>
      <span className={`carq-timer-num ${urgent ? 'urgent' : ''}`}>{timeLeft}</span>
    </div>
  );
}

function ScoreBadge({ score }) {
  return (<motion.div key={score} className="carq-score-badge" initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ duration: 0.4 }}>⭐ {score}</motion.div>);
}

function DifficultySelector({ onSelect, onBack }) {
  const handleSelect = (d) => {
    playClick();
    onSelect(d);
  };
  
  const handleBack = () => {
    playClick();
    onBack();
  };

  return (
    <motion.div className="carq-screen" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}>
      <button className="carq-back-btn" onClick={handleBack}>← Back to Menu</button>
      <div className="carq-header">
        <span className="carq-badge pulse-badge">🚗 Cars Quiz</span>
        <h1 className="carq-title">CHOOSE YOUR<br /><span className="carq-title-accent">DIFFICULTY</span></h1>
        <p className="carq-subtitle">Test your automotive intelligence</p>
      </div>
      <div className="carq-diff-grid">
        {['easy','medium','hard','mixed'].map((d, i) => {
          const dm = DIFF_META[d];
          return (
            <motion.button key={d} className="carq-diff-card" style={{ '--dc': dm.color, '--dg': dm.color + '33' }}
              onClick={() => handleSelect(d)} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }} whileHover={{ scale: 1.04, y: -3 }} whileTap={{ scale: 0.96 }}>
              <span className="carq-diff-icon">{dm.icon}</span>
              <span className="carq-diff-label">{dm.label}</span>
              <span className="carq-diff-pts">{typeof dm.points === 'number' ? `+${dm.points} pts/q` : dm.points}</span>
              <div className="carq-diff-bar" />
            </motion.button>
          );
        })}
      </div>
      <p className="carq-info-text">10 random questions · 20 sec each</p>
    </motion.div>
  );
}

function QuizScreen({ questions, difficulty, onFinish }) {
  const diffMeta = DIFF_META[difficulty];
  const [qIndex, setQIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_Q);
  const [selected, setSelected] = useState(null);
  const [locked, setLocked] = useState(false);
  const [lang, setLang] = useState(() => getSettings().language || 'en');
  const [scoreState, setScoreState] = useState(0);
  const scoreRef = useRef(0), answersRef = useRef([]), lockedRef = useRef(false), qIndexRef = useRef(0), timerRef = useRef(null);

  useEffect(() => { qIndexRef.current = qIndex; }, [qIndex]);
  const currentQ = questions[qIndex];
  const isEn = lang === 'en';

  const advance = useCallback(() => {
    const next = qIndexRef.current + 1;
    if (next >= questions.length) onFinish({ score: scoreRef.current, answers: answersRef.current });
    else setQIndex(next);
  }, [questions.length, onFinish]);

  useEffect(() => { setTimeLeft(TIME_PER_Q); setSelected(null); setLocked(false); lockedRef.current = false; }, [qIndex]);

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
    clearInterval(timerRef.current); lockedRef.current = true; setLocked(true); setSelected(idx);
    const isCorrect = idx === currentQ.correct;

    if (isCorrect) {
      playCorrect();
    } else {
      playWrong();
    }

    const pts = isCorrect ? (typeof diffMeta.points === 'number' ? diffMeta.points : 200) : 0;
    scoreRef.current += pts; setScoreState(scoreRef.current);
    answersRef.current = [...answersRef.current, { correct: isCorrect, timeUsed: TIME_PER_Q - timeLeft }];
    setTimeout(advance, 1400);
  }

  const opts = isEn ? currentQ.options_en : currentQ.options_ar;
  const qText = isEn ? currentQ.questionText_en : currentQ.questionText_ar;

  return (
    <motion.div className="carq-quiz-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="carq-topbar">
        <div className="carq-chip">🚗 Cars</div>
        <ScoreBadge score={scoreState} />
        <div className="carq-lang-toggle">
          <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
          <button className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>AR</button>
        </div>
      </div>
      <div className="carq-progress-track">
        <motion.div className="carq-progress-fill" animate={{ width: `${(qIndex / questions.length) * 100}%` }} transition={{ duration: 0.5 }} />
        <span className="carq-q-counter">{qIndex + 1} / {questions.length}</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={qIndex} className="carq-q-card" initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -40, scale: 1.02 }} transition={{ duration: 0.4 }}>
          <div className="carq-q-meta">
            <span className="carq-diff-chip" style={{ color: diffMeta.color }}>{diffMeta.label}</span>
            <TimerRing timeLeft={timeLeft} />
          </div>
          <p className="carq-q-text" dir={isEn ? 'ltr' : 'rtl'}>{qText}</p>
          <div className="carq-options-grid" dir={isEn ? 'ltr' : 'rtl'}>
            {opts.map((opt, i) => {
              let state = 'idle';
              if (locked) { if (i === currentQ.correct) state = 'correct'; else if (i === selected) state = 'wrong'; else state = 'dim'; }
              return (
                <motion.button key={i} className={`carq-option ${state}`} onClick={() => handleAnswer(i)} disabled={locked}
                  whileHover={!locked ? { scale: 1.02, x: 4 } : {}} whileTap={!locked ? { scale: 0.98 } : {}}
                  animate={state === 'correct' ? { scale: [1, 1.04, 1] } : {}} transition={{ duration: 0.3 }}>
                  <span className="carq-opt-letter">{String.fromCharCode(65 + i)}</span>
                  <span className="carq-opt-text">{opt}</span>
                  {state === 'correct' && <span className="carq-opt-mark">✓</span>}
                  {state === 'wrong' && <span className="carq-opt-mark">✗</span>}
                </motion.button>
              );
            })}
          </div>
          <AnimatePresence>
            {locked && timeLeft === 0 && (<motion.div className="carq-timeout-banner" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>⏱ Time's up!</motion.div>)}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
      <div className="carq-dots">
        {questions.map((_, i) => (<div key={`dot-${i}`} className={`carq-dot ${i < qIndex ? 'done' : i === qIndex ? 'current' : ''}`} />))}
      </div>
    </motion.div>
  );
}

function ResultsScreen({ score, answers, difficulty, onReplay, onBack }) {
  const correct = answers.filter(a => a.correct).length;
  const accuracy = Math.round((correct / answers.length) * 100);
  let grade = '🔥 Legend!';
  if (accuracy < 40) grade = '😅 Pedestrian';
  else if (accuracy < 60) grade = '🌱 Novice Driver';
  else if (accuracy < 80) grade = '⚡ Racer!';
  else if (accuracy < 100) grade = '🏆 Champion!';
  const stars = accuracy >= 80 ? 3 : accuracy >= 60 ? 2 : accuracy >= 40 ? 1 : 0;

  return (
    <motion.div className="carq-screen carq-results" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <div className="carq-results-glow" />
      <motion.div className="carq-results-icon" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}>🏎️</motion.div>
      <h2 className="carq-results-grade">{grade}</h2>
      <div className="carq-stars">
        {[0,1,2].map(i => (<motion.span key={i} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: i < stars ? 1 : 0.2, scale: 1 }} transition={{ delay: 0.4 + i * 0.12, type: 'spring' }} style={{ fontSize: '2rem' }}>⭐</motion.span>))}
      </div>
      <div className="carq-stats-grid">
        <div className="carq-stat"><span className="carq-stat-val" style={{ color: CAR_COLOR }}>{score}</span><span className="carq-stat-lbl">Score</span></div>
        <div className="carq-stat"><span className="carq-stat-val" style={{ color: '#00ff88' }}>{correct}/{answers.length}</span><span className="carq-stat-lbl">Correct</span></div>
        <div className="carq-stat"><span className="carq-stat-val" style={{ color: '#ffd700' }}>{accuracy}%</span><span className="carq-stat-lbl">Accuracy</span></div>
      </div>
      <div className="carq-review-dots">
        {answers.map((a, i) => (<div key={i} className={`carq-review-dot ${a.correct ? 'ok' : 'fail'}`} title={`Q${i+1}: ${a.correct ? 'Correct' : 'Wrong'}`} />))}
      </div>
      <div className="carq-results-btns">
        <motion.button className="carq-btn-primary" onClick={onReplay} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>🔁 Play Again</motion.button>
        <motion.button className="carq-btn-secondary" onClick={onBack} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>← Menu</motion.button>
      </div>
    </motion.div>
  );
}

export default function CarsQuizGame({ onBack }) {
  const [step, setStep] = useState('diff');
  const [difficulty, setDifficulty] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [result, setResult] = useState(null);
  const [allData, setAllData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/cars_questions.json')
      .then(r => { if (!r.ok) throw new Error('Failed to load cars questions'); return r.json(); })
      .then(d => { setAllData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  function startQuiz(diff) { const qs = pickQuestions(allData, diff); setQuestions(qs); setDifficulty(diff); setResult(null); setStep('quiz'); }
  function handleFinish(res) {
    setResult(res);
    setStep('results');
    if (isLoggedIn()) {
      const correct = res.answers.filter(a => a.correct).length;
      const totalTime = res.answers.reduce((sum, a) => sum + (a.timeUsed || 0), 0);
      submitGameResult({ category: 'cars', difficulty, score: res.score, correct, total: res.answers.length, timeSpent: totalTime }).catch(console.error);
    }
  }

  if (loading) return (<div className="carq-loading"><div className="carq-spinner" /><p>Loading automotive database…</p></div>);
  if (error) return (<div className="carq-loading"><p style={{ color: '#ff3b3b' }}>⚠ {error}</p><button onClick={onBack} className="carq-btn-secondary" style={{ marginTop: 16 }}>← Back</button></div>);

  return (
    <div className="carq-root">
      <div className="carq-bg-elements" aria-hidden="true">
        {['🚗','🏎️','🚘','🔋','🏁','🛠️','⚙️','⛽','🔌','🏆'].map((k, i) => (
          <span key={i} className="carq-float-icon" style={{ left: `${(i * 11) % 95}%`, animationDelay: `${i * 1.1}s`, animationDuration: `${14 + i * 1.5}s` }}>{k}</span>
        ))}
      </div>
      <AnimatePresence mode="wait">
        {step === 'diff' && <DifficultySelector key="diff" onSelect={d => startQuiz(d)} onBack={onBack} />}
        {step === 'quiz' && <QuizScreen key="quiz" questions={questions} difficulty={difficulty} onFinish={handleFinish} />}
        {step === 'results' && result && <ResultsScreen key="results" score={result.score} answers={result.answers} difficulty={difficulty} onReplay={() => startQuiz(difficulty)} onBack={() => { setStep('diff'); setDifficulty(null); }} />}
      </AnimatePresence>
    </div>
  );
}
