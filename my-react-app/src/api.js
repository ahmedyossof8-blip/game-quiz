/* ══════════════════════════════════════════════════════════════
   api.js  – Centralized API helper + Auth state management
   Handles all communication with the Express backend
══════════════════════════════════════════════════════════════ */

const FALLBACK_API = 'https://andy-uses-loading-frontpage.trycloudflare.com';

export const API_HOST = (import.meta.env.VITE_API_BASE_URL || FALLBACK_API).replace(/\/+$/, '');

export const API_BASE = `${API_HOST}/api`;

/* ── Token management ──────────────────────────────────────── */
export function getToken() {
  return localStorage.getItem('quiz_token');
}

export function setToken(token) {
  localStorage.setItem('quiz_token', token);
}

export function clearToken() {
  localStorage.removeItem('quiz_token');
  localStorage.removeItem('quiz_user');
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('quiz_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  localStorage.setItem('quiz_user', JSON.stringify(user));
}

/* ── Generic fetch helper ──────────────────────────────────── */
async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.headers || {}),
  };

  // Don't set Content-Type for FormData (multer file upload)
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;

  const res = await fetch(url, {
    ...options,
    headers,
  });

  // Try parsing response
  let data;
  const contentType = res.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');

  if (isJson) {
    try {
      data = await res.json();
    } catch (e) {
      // JSON parse failed
    }
  }

  if (!res.ok) {
    let errorMsg = 'Request failed';
    if (data && (data.error || data.message)) {
      errorMsg = data.error || data.message;
    } else {
      try {
        const text = await res.text();
        errorMsg = text || `Request failed with status ${res.status}`;
      } catch (e) {
        errorMsg = `Request failed with status ${res.status}`;
      }
    }
    throw new Error(errorMsg);
  }

  if (isJson) {
    return data;
  } else {
    return await res.text();
  }
}

export async function signup(username, email, password) {
  const data = await apiFetch('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ username, email, password }),
  });
  if (data.token) setToken(data.token);
  if (data.user) setStoredUser(data.user);
  return data;
}

export async function login(email, password) {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (data.token) setToken(data.token);
  if (data.user) setStoredUser(data.user);
  return data;
}

export async function fetchMe() {
  const data = await apiFetch('/auth/me');
  setStoredUser(data.user);
  return data;
}

export function logout() {
  clearToken();
}

export function isLoggedIn() {
  return !!getToken();
}

/* ══════════════════════════════════════════════════════════════
   PROFILE API
══════════════════════════════════════════════════════════════ */
export async function updateProfile({ username, avatar, bio }) {
  const data = await apiFetch('/profile', {
    method: 'PUT',
    body: JSON.stringify({ username, avatar, bio }),
  });
  setStoredUser(data.user);
  return data;
}

export async function uploadProfilePhoto(file) {
  const formData = new FormData();
  formData.append('photo', file);

  const data = await apiFetch('/profile/photo', {
    method: 'POST',
    body: formData,
  });
  setStoredUser(data.user);
  return data;
}

/* ══════════════════════════════════════════════════════════════
   GAME SESSIONS API
══════════════════════════════════════════════════════════════ */
export async function submitGameResult({ category, difficulty, score, correct, total, timeSpent }) {
  if (!isLoggedIn()) {
    try {
      const raw = localStorage.getItem('quiz_guest_games');
      const games = raw ? JSON.parse(raw) : [];
      games.push({
        id: 'guest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        category,
        difficulty,
        score,
        correct,
        total,
        timeSpent,
        createdAt: new Date().toISOString()
      });
      localStorage.setItem('quiz_guest_games', JSON.stringify(games));
      return { success: true, guest: true };
    } catch (e) {
      console.error('Failed to store guest game locally:', e);
      return { success: false, error: 'LocalStorage failed' };
    }
  }

  return apiFetch('/games', {
    method: 'POST',
    body: JSON.stringify({ category, difficulty, score, correct, total, timeSpent }),
  });
}

export async function fetchGameHistory(limit = 20, offset = 0) {
  if (!isLoggedIn()) {
    try {
      const raw = localStorage.getItem('quiz_guest_games');
      const games = raw ? JSON.parse(raw) : [];
      const sorted = [...games].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return {
        recentGames: sorted.slice(offset, offset + limit),
        totalGames: sorted.length
      };
    } catch {
      return { recentGames: [], totalGames: 0 };
    }
  }
  return apiFetch(`/games/history?limit=${limit}&offset=${offset}`);
}

export async function syncGuestGames(games) {
  const res = await apiFetch('/games/sync', {
    method: 'POST',
    body: JSON.stringify({ games }),
  });
  // Clear guest data upon successful sync
  localStorage.removeItem('quiz_guest_games');
  return res;
}

/* ══════════════════════════════════════════════════════════════
   STATISTICS API
══════════════════════════════════════════════════════════════ */
export async function fetchStats() {
  if (!isLoggedIn()) {
    try {
      const raw = localStorage.getItem('quiz_guest_games');
      const games = raw ? JSON.parse(raw) : [];

      const totalGames = games.length;
      const totalScore = games.reduce((sum, g) => sum + g.score, 0);
      const totalCorrect = games.reduce((sum, g) => sum + g.correct, 0);
      const totalQuestions = games.reduce((sum, g) => sum + g.total, 0);
      const avgAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
      const perfectGames = games.filter(g => g.correct === g.total && g.total > 0).length;

      // Grouped stats by category
      const catMap = {};
      games.forEach(g => {
        if (!catMap[g.category]) {
          catMap[g.category] = { category: g.category, games: 0, totalScore: 0, correct: 0, total: 0, bestScore: 0 };
        }
        const c = catMap[g.category];
        c.games += 1;
        c.totalScore += g.score;
        c.correct += g.correct;
        c.total += g.total;
        if (g.score > c.bestScore) {
          c.bestScore = g.score;
        }
      });

      const categoryStats = Object.values(catMap).map(c => ({
        category: c.category,
        games: c.games,
        totalScore: c.totalScore,
        avgAccuracy: c.total > 0 ? Math.round((c.correct / c.total) * 100) : 0,
        bestScore: c.bestScore
      }));

      return {
        totalGames,
        totalScore,
        avgAccuracy,
        totalCorrect,
        totalQuestions,
        perfectGames,
        categoryStats,
        recentGames: games.slice(-10).reverse(),
        badges: [] // Guest mode has no badges unlocked
      };
    } catch {
      return {
        totalGames: 0,
        totalScore: 0,
        avgAccuracy: 0,
        totalCorrect: 0,
        totalQuestions: 0,
        perfectGames: 0,
        categoryStats: [],
        recentGames: [],
        badges: []
      };
    }
  }

  return apiFetch('/stats');
}

/* ══════════════════════════════════════════════════════════════
   LEADERBOARD API
══════════════════════════════════════════════════════════════ */
export async function fetchLeaderboard(category = 'all', limit = 20) {
  return apiFetch(`/leaderboard?category=${category}&limit=${limit}`);
}

/* ══════════════════════════════════════════════════════════════
   FEEDBACK API
══════════════════════════════════════════════════════════════ */
export async function submitFeedback({ rating, type, comment, email }) {
  return apiFetch('/feedback', {
    method: 'POST',
    body: JSON.stringify({ rating, type, comment, email }),
  });
}

/* ══════════════════════════════════════════════════════════════
   SETTINGS API
══════════════════════════════════════════════════════════════ */
export async function fetchSettings() {
  return apiFetch('/settings');
}

export async function updateSettings({ sfx, bgm, language, theme }) {
  return apiFetch('/settings', {
    method: 'PUT',
    body: JSON.stringify({ sfx, bgm, language, theme }),
  });
}
