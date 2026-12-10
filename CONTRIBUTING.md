# Contributing to Record

## Team Responsibilities (3-Developer Setup)

- **Developer 1 — Frontend (`feature/reporting-ui`)**
  - Existing Stitch design implementation (`src/pages/`, `src/components/`)
  - React components and responsive interface
  - Reporting interface and Adaptive UI registry
  - Frontend API integration (`src/lib/api.ts`, `src/context/`)

- **Developer 2 — AI Integration (`feature/ai-processing`)**
  - Google Gemini API integration (`server/ai.ts`)
  - Text and image multimodal analysis
  - Contextual follow-up question generation
  - Structured AI response validation (`shared/schemas.ts`)

- **Developer 3 — Backend (`feature/incident-tracking`)**
  - Express API (`server/app.ts`, `server/index.ts`)
  - SQLite database (`server/db.ts`)
  - Image upload and authorized retrieval
  - Incident submission, tracking, and coordinator status updates

## Collaboration Workflow

1. **Clone the repository** and install dependencies (`npm install`).
2. **Checkout your assigned feature branch** (or create a sub-branch from it):
   ```bash
   git fetch origin
   git checkout feature/reporting-ui
   ```
3. **Keep secrets local:** Never commit `.env`, API keys, `data/`, or `uploads/`.
4. **Commit and push to your feature branch:**
   ```bash
   git add <files>
   git commit -m "feat: describe your change"
   git push -u origin <your-branch>
   ```
5. **Open a Pull Request targeting `main`:**
   - Do not push unfinished work directly to `main`.
   - Recommend enabling **Require a pull request before merging** on `main` in GitHub Settings → Branches.
6. **Sync after PRs are merged into `main`:**
   ```bash
   git checkout main
   git pull origin main
   git checkout <your-branch>
   git merge main
   ```
