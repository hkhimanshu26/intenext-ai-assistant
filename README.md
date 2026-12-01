# Intenext AI Assistant

A standalone AI chat assistant that can later be embedded into the existing Intenext website. It does **not** require the existing website's source code.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- AI: Google Gemini API (server-side only)
- Company knowledge: editable JSON file

## Project structure
```text
intenext-ai-assistant/
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── knowledge/intenext-data.json
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── .gitignore
└── README.md
```

## Requirements
- Node.js 20 or later
- npm
- A Google Gemini API key for AI responses

## Run locally

### 1. Backend
Open a terminal in `backend/`:

```bash
npm install
```

Copy `.env.example` to `.env` and add your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
PORT=5000
FRONTEND_ORIGIN=http://localhost:5173
GEMINI_MODEL=gemini-2.5-flash
```

Start the backend:

```bash
npm run dev
```

The API health check is available at `http://localhost:5000/api/health`.

### 2. Frontend
Open another terminal in `frontend/`:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Add verified Intenext information
Edit `backend/knowledge/intenext-data.json`. Replace the starter notes with verified information from the official Intenext website, such as:
- Services and service descriptions
- Industries served
- Careers and current openings
- Training programmes
- Official contact details and office address
- Links to relevant official pages

Do not add guessed prices, guarantees, client names, or contact details. The assistant is instructed to say when it does not know something and to direct visitors to official contact channels.

## Security notes
- Never put `GEMINI_API_KEY` in the frontend or commit `.env`.
- `.env` is ignored by Git. Commit `.env.example`, not `.env`.
- Before production, set `FRONTEND_ORIGIN` to the exact deployed frontend origin.
- Add rate limiting, monitoring, and privacy/consent wording before collecting visitor information.
- Do not collect sensitive personal information in chat.

## Deployment outline
1. Push this repository to GitHub.
2. Deploy `backend/` as a Node web service (for example, Render).
3. Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `FRONTEND_ORIGIN`, and `PORT` in backend hosting environment variables.
4. Deploy `frontend/` as a static site (for example, Vercel).
5. Set `VITE_API_BASE_URL` to the deployed backend URL (without a trailing slash), then redeploy the frontend.
6. Test the hosted assistant thoroughly.
7. Ask the Intenext website administrator/developer to embed the assistant. Website-only access does not itself grant permission to change the site.

## Current status
This is a working starter application and integration foundation. It is not yet trained on a complete, verified Intenext knowledge base, nor connected to the live Intenext website. Those are later steps.
