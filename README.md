# Record — Adaptive Problem Reporting & Response Coordination

Record is a full-stack web application that turns natural-language problem descriptions and uploaded evidence into structured, trackable reports using an Adaptive UI and Google Gemini AI.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript, Zod, Multer
- **Database:** SQLite (`node:sqlite`)
- **AI:** Google Gemini API (`@google/genai`)

## Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/mrsantanu21/Devs.git
   cd Devs
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your local values (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY`: Your Google Gemini API key (kept on the backend only).
   - `COORDINATOR_ACCESS_CODE`: Access code used to unlock `/coordinator`.

4. **Run in development mode:**
   ```bash
   npm run dev
   ```
   - Frontend (Vite): `http://localhost:5173`
   - Backend API (Express): `http://localhost:3001`

5. **Build and test:**
   ```bash
   npm run build
   npm test
   ```

## Branch & Pull Request Workflow

- `main` — Stable integration branch (protected; merge via Pull Requests only).
- `feature/reporting-ui` — Frontend, Stitch UI, and reporting interface.
- `feature/ai-processing` — Gemini AI integration, multimodal analysis, and schema validation.
- `feature/incident-tracking` — Express APIs, SQLite database, uploads, and tracking/coordinator workflows.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the three-developer workflow and Pull Request guidelines.
