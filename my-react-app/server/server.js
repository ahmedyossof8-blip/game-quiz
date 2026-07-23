import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

/* ── Paths ──────────────────────────────────────────────────── */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

/* ── Config ─────────────────────────────────────────────────── */
const JWT_SECRET = process.env.JWT_SECRET || 'quiz_game_super_secret_key_2026';
const TOKEN_EXPIRY = '7d';
const PORT = process.env.PORT || 5000;

/* ══════════════════════════════════════════════════════════════
   DATABASE SETUP
   ══════════════════════════════════════════════════════════════ */
const dbPath = process.env.DATABASE_PATH || (process.env.VERCEL ? '/tmp/quiz_game.db' : path.join(__dirname, 'quiz_game.db'));
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Users table
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id         TEXT PRIMARY KEY,
    username   TEXT UNIQUE NOT NULL,
    email      TEXT UNIQUE NOT NULL,
    password   TEXT NOT NULL,
    avatar     TEXT DEFAULT '🎮',
    photo_url  TEXT DEFAULT NULL,
    bio        TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )
`);

// Game sessions table – stores each quiz run
db.exec(`
  CREATE TABLE IF NOT EXISTS game_sessions (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    category    TEXT NOT NULL,
    difficulty  TEXT NOT NULL,
    score       INTEGER NOT NULL DEFAULT 0,
    correct     INTEGER NOT NULL DEFAULT 0,
    total       INTEGER NOT NULL DEFAULT 0,
    accuracy    REAL NOT NULL DEFAULT 0,
    time_spent  INTEGER NOT NULL DEFAULT 0,
    played_at   TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

// Badges table
db.exec(`
  CREATE TABLE IF NOT EXISTS badges (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    icon        TEXT NOT NULL,
    description TEXT NOT NULL,
    condition_type TEXT NOT NULL,
    condition_value INTEGER NOT NULL DEFAULT 0
  )
`);

// User badges (earned)
db.exec(`
  CREATE TABLE IF NOT EXISTS user_badges (
    user_id    TEXT NOT NULL,
    badge_id   TEXT NOT NULL,
    earned_at  TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, badge_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
  )
`);

// Feedback table
db.exec(`
  CREATE TABLE IF NOT EXISTS feedback (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    rating     INTEGER NOT NULL,
    type       TEXT NOT NULL,
    comment    TEXT NOT NULL,
    email      TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  )
`);

// User settings table
db.exec(`
  CREATE TABLE IF NOT EXISTS user_settings (
    user_id    TEXT PRIMARY KEY,
    sfx        INTEGER DEFAULT 1,
    bgm        INTEGER DEFAULT 0,
    language   TEXT DEFAULT 'en',
    theme      TEXT DEFAULT 'Cyan',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

/* ── Seed default badges ──────────────────────────────────── */
const defaultBadges = [
  { id: 'first_game', title: 'First Steps', icon: '🎮', description: 'Complete your first quiz', condition_type: 'total_games', condition_value: 1 },
  { id: 'speed_demon', title: 'Speed Demon', icon: '🏁', description: 'Play 5 F1 quizzes', condition_type: 'category_games', condition_value: 5 },
  { id: 'gearhead', title: 'Gearhead', icon: '⚙️', description: 'Play 5 Cars quizzes', condition_type: 'category_games', condition_value: 5 },
  { id: 'anime_master', title: 'Anime Master', icon: '⚡', description: 'Play 5 Anime quizzes', condition_type: 'category_games', condition_value: 5 },
  { id: 'ballon_dor', title: "Ballon d'Or", icon: '🏆', description: 'Play 5 Football quizzes', condition_type: 'category_games', condition_value: 5 },
  { id: 'grandmaster', title: 'Grandmaster', icon: '🧠', description: 'Score 100% accuracy in any quiz', condition_type: 'perfect_score', condition_value: 1 },
  { id: 'veteran', title: 'Veteran', icon: '🎖️', description: 'Complete 25 quizzes total', condition_type: 'total_games', condition_value: 25 },
  { id: 'high_roller', title: 'High Roller', icon: '💎', description: 'Accumulate 5000 total points', condition_type: 'total_score', condition_value: 5000 },
  { id: 'perfectionist', title: 'Perfectionist', icon: '✨', description: 'Get 5 perfect scores', condition_type: 'perfect_count', condition_value: 5 },
  { id: 'legend', title: 'Legend', icon: '🔥', description: 'Accumulate 10000 total points', condition_type: 'total_score', condition_value: 10000 },
];

const insertBadge = db.prepare(`INSERT OR IGNORE INTO badges (id, title, icon, description, condition_type, condition_value) VALUES (?, ?, ?, ?, ?, ?)`);
for (const b of defaultBadges) {
  insertBadge.run(b.id, b.title, b.icon, b.description, b.condition_type, b.condition_value);
}

/* ══════════════════════════════════════════════════════════════
   EXPRESS APP
══════════════════════════════════════════════════════════════ */
const app = express();

// السماح لجميع المصادر أو استخدام الدومينات المحددة مع التعامل مع طلبات OPTIONS (Preflight)
const allowedOrigins = [
  'https://game-quiz-wine.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
];

const corsOptions = {
  origin: function (origin, callback) {
    // السماح بالطلبات بدون origin (مثل طلبات الهاتف أو Postman) أو الموجودة في القائمة
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(null, true); // يمكنك تغييرها لـ callback(new Error('Not allowed by CORS')) لو أردت حظراً صارماً
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // سطر مهم جداً للتعامل مع طلبات الـ OPTIONS مسبقاً

app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

/* ── Multer config for profile photos ─────────────────────── */
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `avatar_${req.userId}_${Date.now()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) cb(null, true);
    else cb(new Error('Only image files allowed'));
  },
});

/* ── Auth middleware ──────────────────────────────────────── */
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/* Optional auth – doesn't fail if no token */
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const token = header.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      req.userId = decoded.userId;
    } catch { /* ignore */ }
  }
  next();
}

/* ══════════════════════════════════════════════════════════════
   AUTH ROUTES
══════════════════════════════════════════════════════════════ */

// SIGNUP
app.post('/api/auth/signup', (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required' });
    }
    if (username.length < 3 || username.length > 20) {
      return res.status(400).json({ error: 'Username must be 3-20 characters' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check existing
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existingUser) {
      return res.status(409).json({ error: 'Username or email already exists' });
    }

    const id = uuidv4();
    const hashedPass = bcrypt.hashSync(password, 10);

    db.prepare('INSERT INTO users (id, username, email, password) VALUES (?, ?, ?, ?)').run(id, username, email, hashedPass);
    db.prepare('INSERT INTO user_settings (user_id) VALUES (?)').run(id);

    const token = jwt.sign({ userId: id }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
    const user = db.prepare('SELECT id, username, email, avatar, photo_url, bio, created_at FROM users WHERE id = ?').get(id);

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Server error during signup' });
  }
});

// LOGIN
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const match = bcrypt.compareSync(password, user.password);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
    const { password: _, ...safeUser } = user;

    res.json({ token, user: safeUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// GET current user profile
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, username, email, avatar, photo_url, bio, created_at FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

/* ══════════════════════════════════════════════════════════════
   PROFILE ROUTES
══════════════════════════════════════════════════════════════ */

// Update profile info
app.put('/api/profile', authMiddleware, (req, res) => {
  const { username, avatar, bio } = req.body;

  if (username) {
    if (username.length < 3 || username.length > 20) {
      return res.status(400).json({ error: 'Username must be 3-20 characters' });
    }
    const existing = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, req.userId);
    if (existing) {
      return res.status(409).json({ error: 'Username already taken' });
    }
  }

  const updates = [];
  const values = [];
  if (username) { updates.push('username = ?'); values.push(username); }
  if (avatar) { updates.push('avatar = ?'); values.push(avatar); }
  if (bio !== undefined) { updates.push('bio = ?'); values.push(bio); }
  updates.push("updated_at = datetime('now')");
  values.push(req.userId);

  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  const user = db.prepare('SELECT id, username, email, avatar, photo_url, bio, created_at FROM users WHERE id = ?').get(req.userId);
  res.json({ user });
});

// Upload profile photo
app.post('/api/profile/photo', authMiddleware, (req, res, next) => {
  upload.single('photo')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Delete old photo if exists
    const oldUser = db.prepare('SELECT photo_url FROM users WHERE id = ?').get(req.userId);
    if (oldUser && oldUser.photo_url) {
      const oldPath = path.join(__dirname, oldUser.photo_url.replace(/^\//, ''));
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch { }
      }
    }

    const photoUrl = `/uploads/${req.file.filename}`;
    db.prepare("UPDATE users SET photo_url = ?, updated_at = datetime('now') WHERE id = ?").run(photoUrl, req.userId);

    const user = db.prepare('SELECT id, username, email, avatar, photo_url, bio, created_at FROM users WHERE id = ?').get(req.userId);
    res.json({ user, photoUrl });
  });
});

/* ══════════════════════════════════════════════════════════════
   GAME SESSIONS / STATISTICS ROUTES
══════════════════════════════════════════════════════════════ */

// Submit a game result
app.post('/api/games', authMiddleware, (req, res) => {
  try {
    const { category, difficulty, score, correct, total, timeSpent } = req.body;

    if (!category || !difficulty || score === undefined || correct === undefined || total === undefined) {
      return res.status(400).json({ error: 'Missing game data' });
    }

    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const id = uuidv4();

    db.prepare(`
      INSERT INTO game_sessions (id, user_id, category, difficulty, score, correct, total, accuracy, time_spent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.userId, category, difficulty, score, correct, total, accuracy, timeSpent || 0);

    // Check and award badges
    awardBadges(req.userId, category, accuracy);

    res.status(201).json({ success: true, sessionId: id });
  } catch (err) {
    console.error('Game submit error:', err);
    res.status(500).json({ error: 'Failed to save game result' });
  }
});

// Bulk sync game results (e.g. merging guest progress)
app.post('/api/games/sync', authMiddleware, (req, res) => {
  try {
    const { games } = req.body;

    if (!Array.isArray(games)) {
      return res.status(400).json({ error: 'Missing or invalid games array' });
    }

    const insertSession = db.prepare(`
      INSERT INTO game_sessions (id, user_id, category, difficulty, score, correct, total, accuracy, time_spent, played_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
    `);

    // Use a transaction for fast bulk insertion
    const transaction = db.transaction((gamesList) => {
      for (const g of gamesList) {
        const { category, difficulty, score, correct, total, timeSpent, createdAt } = g;
        if (!category || !difficulty || score === undefined || correct === undefined || total === undefined) {
          continue; // skip invalid games
        }
        const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
        const id = uuidv4();
        // Convert ISO timestamp to SQLite datetime format YYYY-MM-DD HH:MM:SS
        const playedAt = createdAt ? new Date(createdAt).toISOString().replace('T', ' ').substring(0, 19) : null;
        insertSession.run(id, req.userId, category, difficulty, score, correct, total, accuracy, timeSpent || 0, playedAt);
      }
    });

    transaction(games);

    // Re-evaluate badges for user
    const categoriesPlayed = [...new Set(games.map(g => g.category))];
    for (const cat of categoriesPlayed) {
      awardBadges(req.userId, cat, 0);
    }

    res.status(200).json({ success: true, syncedCount: games.length });
  } catch (err) {
    console.error('Game sync error:', err);
    res.status(500).json({ error: 'Failed to sync guest game results' });
  }
});

// Get user statistics
app.get('/api/stats', authMiddleware, (req, res) => {
  const userId = req.userId;

  const totalGames = db.prepare('SELECT COUNT(*) as count FROM game_sessions WHERE user_id = ?').get(userId).count;
  const totalScore = db.prepare('SELECT COALESCE(SUM(score), 0) as total FROM game_sessions WHERE user_id = ?').get(userId).total;
  const avgAccuracy = db.prepare('SELECT COALESCE(AVG(accuracy), 0) as avg FROM game_sessions WHERE user_id = ?').get(userId).avg;
  const totalCorrect = db.prepare('SELECT COALESCE(SUM(correct), 0) as total FROM game_sessions WHERE user_id = ?').get(userId).total;
  const totalQuestions = db.prepare('SELECT COALESCE(SUM(total), 0) as total FROM game_sessions WHERE user_id = ?').get(userId).total;
  const perfectGames = db.prepare('SELECT COUNT(*) as count FROM game_sessions WHERE user_id = ? AND accuracy = 100').get(userId).count;

  // Per-category stats
  const categoryStats = db.prepare(`
    SELECT category,
           COUNT(*) as games,
           COALESCE(SUM(score), 0) as totalScore,
           COALESCE(AVG(accuracy), 0) as avgAccuracy,
           MAX(score) as bestScore
    FROM game_sessions
    WHERE user_id = ?
    GROUP BY category
  `).all(userId);

  // Recent games (last 10)
  const recentGames = db.prepare(`
    SELECT id, category, difficulty, score, correct, total, accuracy, time_spent, played_at
    FROM game_sessions
    WHERE user_id = ?
    ORDER BY played_at DESC
    LIMIT 10
  `).all(userId);

  // Badges
  const userBadges = db.prepare(`
    SELECT b.id, b.title, b.icon, b.description, b.condition_type, b.condition_value, ub.earned_at
    FROM badges b
    LEFT JOIN user_badges ub ON b.id = ub.badge_id AND ub.user_id = ?
  `).all(userId);

  const badges = userBadges.map(b => ({
    id: b.id,
    title: b.title,
    icon: b.icon,
    description: b.description,
    unlocked: !!b.earned_at,
    earnedAt: b.earned_at,
  }));

  res.json({
    totalGames,
    totalScore,
    avgAccuracy: Math.round(avgAccuracy),
    totalCorrect,
    totalQuestions,
    perfectGames,
    categoryStats,
    recentGames,
    badges,
  });
});

// Get game history
app.get('/api/games/history', authMiddleware, (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  const offset = parseInt(req.query.offset) || 0;

  const games = db.prepare(`
    SELECT id, category, difficulty, score, correct, total, accuracy, time_spent, played_at
    FROM game_sessions
    WHERE user_id = ?
    ORDER BY played_at DESC
    LIMIT ? OFFSET ?
  `).all(req.userId, limit, offset);

  const totalCount = db.prepare('SELECT COUNT(*) as count FROM game_sessions WHERE user_id = ?').get(req.userId).count;

  res.json({ games, totalCount });
});

/* ══════════════════════════════════════════════════════════════
   LEADERBOARD ROUTES
══════════════════════════════════════════════════════════════ */
app.get('/api/leaderboard', optionalAuth, (req, res) => {
  const category = req.query.category || 'all';
  const limit = parseInt(req.query.limit) || 20;

  let query;
  if (category === 'all') {
    query = db.prepare(`
      SELECT u.id, u.username, u.avatar, u.photo_url,
             COALESCE(SUM(gs.score), 0) as totalScore,
             COUNT(gs.id) as gamesPlayed,
             COALESCE(AVG(gs.accuracy), 0) as avgAccuracy
      FROM users u
      LEFT JOIN game_sessions gs ON u.id = gs.user_id
      GROUP BY u.id
      HAVING gamesPlayed > 0
      ORDER BY totalScore DESC
      LIMIT ?
    `);
  } else {
    query = db.prepare(`
      SELECT u.id, u.username, u.avatar, u.photo_url,
             COALESCE(SUM(gs.score), 0) as totalScore,
             COUNT(gs.id) as gamesPlayed,
             COALESCE(AVG(gs.accuracy), 0) as avgAccuracy
      FROM users u
      LEFT JOIN game_sessions gs ON u.id = gs.user_id AND gs.category = ?
      GROUP BY u.id
      HAVING gamesPlayed > 0
      ORDER BY totalScore DESC
      LIMIT ?
    `);
  }

  const board = category === 'all' ? query.all(limit) : query.all(category, limit);

  const ranked = board.map((row, idx) => ({
    rank: idx + 1,
    id: row.id,
    username: row.username,
    avatar: row.avatar,
    photoUrl: row.photo_url,
    totalScore: row.totalScore,
    gamesPlayed: row.gamesPlayed,
    avgAccuracy: Math.round(row.avgAccuracy),
    isCurrentUser: req.userId ? row.id === req.userId : false,
  }));

  res.json({ leaderboard: ranked });
});

/* ══════════════════════════════════════════════════════════════
   FEEDBACK ROUTES
══════════════════════════════════════════════════════════════ */
app.post('/api/feedback', optionalAuth, (req, res) => {
  try {
    const { rating, type, comment, email } = req.body;

    if (!comment || !comment.trim()) {
      return res.status(400).json({ error: 'Comment is required' });
    }
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be 1-5' });
    }

    const id = uuidv4();
    db.prepare(`
      INSERT INTO feedback (id, user_id, rating, type, comment, email)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, req.userId || null, rating, type || 'Suggestion', comment.trim(), email || '');

    res.status(201).json({ success: true, feedbackId: id });
  } catch (err) {
    console.error('Feedback error:', err);
    res.status(500).json({ error: 'Failed to save feedback' });
  }
});

/* ══════════════════════════════════════════════════════════════
   SETTINGS ROUTES
══════════════════════════════════════════════════════════════ */
app.get('/api/settings', authMiddleware, (req, res) => {
  let settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(req.userId);
  if (!settings) {
    db.prepare('INSERT INTO user_settings (user_id) VALUES (?)').run(req.userId);
    settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(req.userId);
  }
  res.json({ settings });
});

app.put('/api/settings', authMiddleware, (req, res) => {
  const { sfx, bgm, language, theme } = req.body;

  // Ensure row exists
  db.prepare('INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)').run(req.userId);

  const updates = [];
  const values = [];
  if (sfx !== undefined) { updates.push('sfx = ?'); values.push(sfx ? 1 : 0); }
  if (bgm !== undefined) { updates.push('bgm = ?'); values.push(bgm ? 1 : 0); }
  if (language !== undefined) { updates.push('language = ?'); values.push(language); }
  if (theme !== undefined) { updates.push('theme = ?'); values.push(theme); }

  if (updates.length > 0) {
    values.push(req.userId);
    db.prepare(`UPDATE user_settings SET ${updates.join(', ')} WHERE user_id = ?`).run(...values);
  }

  const settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(req.userId);
  res.json({ settings });
});

/* ══════════════════════════════════════════════════════════════
   BADGE AWARD ENGINE
══════════════════════════════════════════════════════════════ */
function awardBadges(userId, category, accuracy) {
  const totalGames = db.prepare('SELECT COUNT(*) as c FROM game_sessions WHERE user_id = ?').get(userId).c;
  const totalScore = db.prepare('SELECT COALESCE(SUM(score), 0) as s FROM game_sessions WHERE user_id = ?').get(userId).s;
  const perfectCount = db.prepare('SELECT COUNT(*) as c FROM game_sessions WHERE user_id = ? AND accuracy = 100').get(userId).c;
  const categoryGames = db.prepare('SELECT COUNT(*) as c FROM game_sessions WHERE user_id = ? AND category = ?').get(userId, category).c;

  const allBadges = db.prepare('SELECT * FROM badges').all();
  const earnedBadgeIds = new Set(
    db.prepare('SELECT badge_id FROM user_badges WHERE user_id = ?').all(userId).map(r => r.badge_id)
  );

  const insertBadge = db.prepare('INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)');

  for (const badge of allBadges) {
    if (earnedBadgeIds.has(badge.id)) continue;

    let earned = false;
    switch (badge.condition_type) {
      case 'total_games':
        earned = totalGames >= badge.condition_value;
        break;
      case 'total_score':
        earned = totalScore >= badge.condition_value;
        break;
      case 'perfect_score':
        earned = accuracy === 100;
        break;
      case 'perfect_count':
        earned = perfectCount >= badge.condition_value;
        break;
      case 'category_games':
        // Match badge to category
        const badgeCategoryMap = {
          speed_demon: 'f1',
          gearhead: 'cars',
          anime_master: 'anime',
          ballon_dor: 'football',
        };
        const matchCat = badgeCategoryMap[badge.id];
        if (matchCat === category) {
          const catCount = db.prepare('SELECT COUNT(*) as c FROM game_sessions WHERE user_id = ? AND category = ?').get(userId, matchCat).c;
          earned = catCount >= badge.condition_value;
        }
        break;
    }

    if (earned) {
      insertBadge.run(userId, badge.id);
    }
  }
}

/* ── Health check ────────────────────────────────────────────── */
app.get('/api', (req, res) => {
  res.json({ message: 'Quiz Game API is running! 🎮', status: 'ok' });
});

// Serve static assets from build in production
const frontendBuildPath = path.join(__dirname, '../dist');
if (fs.existsSync(frontendBuildPath)) {
  console.log(`Serving static frontend build from ${frontendBuildPath}`);
  app.use(express.static(frontendBuildPath));
  app.get(/.*/, (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(frontendBuildPath, 'index.html'));
  });
}

/* ── Start server ──────────────────────────────────────────── */
app.listen(PORT, () => {
  console.log(`\n🎮 Quiz Game API running on http://localhost:${PORT}`);
  console.log(`📁 Uploads directory: ${UPLOADS_DIR}\n`);
});