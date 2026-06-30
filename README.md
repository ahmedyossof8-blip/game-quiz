# 🎮 Ultimate Multilingual Quiz Arena

A premium, state-of-the-art interactive trivia game featuring multiple quiz domains (Formula 1, Anime, Cars, and Football) with bilingual support (English & Arabic), a rich audio design system, user settings, achievements, and statistics.

---

## ✨ Features

- **🏆 Dynamic Categories**: Play customized quizzes in four domains:
  - 🏎️ **Formula 1** (F1 trivia, historical records, driver highlights)
  - ⚡ **Anime** (Shonen, Seinen, details, character matching)
  - 🚗 **Cars** (Mechanical specs, model matching, supercars)
  - ⚽ **Football** (League details, World Cup facts, club history)
- **🔑 Guest Mode & Progression Syncing**:
  - Open the app and play immediately as a guest.
  - Scores and achievements persist offline in `localStorage`.
  - When you register or sign in, you will be prompted to **Merge Progress** (دمج التقدم) or discard it to start fresh.
- **🎵 Dynamic Audio System**:
  - Ambient background pads (quiet song/chimes) during quizzes.
  - Interactive sound effects (SFX) for correct/wrong answers, clicks, and timer ticks.
- **🎨 Theme Customization**: Select and apply UI accent themes (Red, Cyan, Purple, Green, Gold) globally.
- **🌐 Bilingual UI (اللغات)**: Seamlessly toggle between English and Arabic.
- **📊 Global Leaderboard & Badges**: Earn achievements (e.g., Veteran, ballon d'Or, Gearhead, Speed Demon) and climb the ranks.

---

## 📂 Project Structure

```
quiz_game/
├── my-react-app/
│   ├── public/             # Static files (Favicons, Question Databases)
│   ├── server/
│   │   ├── server.js       # Node Express REST API Server
│   │   ├── quiz_game.db    # SQLite Database (Auto-created on launch)
│   │   └── uploads/        # User Profile Photos
│   ├── src/                # React App Source Code
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## ⚙️ Local Development

### Prerequisites
- Node.js (v18+)
- npm

### Installation & Launch

1. Clone this repository to your system:
   ```bash
   git clone <your-repository-url>
   cd quiz_game/my-react-app
   ```

2. Install the application dependencies:
   ```bash
   npm install
   ```

3. Start the Express API server:
   ```bash
   npm run server
   ```
   *The server runs on http://localhost:5000.*

4. In a separate terminal tab, launch the Vite development server:
   ```bash
   npm run dev
   ```
   *The client will open on http://localhost:5173.*

---

## ☁️ Cloud Deployment

The application is structured to support **unified hosting** (serving the React frontend from the Express backend in production).

### Recommended Host: Render (Web Service) or Railway

1. **Build Settings**:
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start` (or `node server/server.js`)
   - Root Directory: `my-react-app`

2. **Environment Variables**:
   - `PORT`: (Optional) The port Express will listen on (defaults to `5000` or whatever is injected by the host).
   - `JWT_SECRET`: A secret key to sign authentication tokens.
   - `DATABASE_PATH`: (Optional) Path to database file. For persistent SQLite, use a persistent disk volume on your host.

---

## 🔒 Security & Git Protection
The codebase includes pre-configured `.gitignore` files to prevent the database, `.env` keys, and user uploaded profile photos from being tracked or exposed publicly on GitHub.
