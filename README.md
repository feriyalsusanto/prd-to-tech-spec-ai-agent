# PRD → Tech Spec AI Agent

Convert Product Requirements Documents into structured markdown technical specifications optimized for AI coding tools like Cursor and Claude Code.

## Stack

- **SvelteKit** + **TypeScript** (strict)
- **Bun** runtime and package manager
- **Tailwind CSS v4**
- **9Router** (OpenAI-compatible LLM) with SSE streaming

## Setup

1. Install dependencies:

```bash
bun install
```

2. Copy environment variables:

```bash
cp .env.example .env
```

3. Edit `.env` and set your LLM credentials:

```env
LLM_BASE_URL=https://llm-router.cekserver.my.id/v1
LLM_API_KEY=your_api_key_here
LLM_MODEL=claude-sonnet-4-5
```

4. Optionally configure JIRA to sync tasks as PRD input:

```env
JIRA_BASE_URL=https://your-company.atlassian.net
JIRA_EMAIL=you@company.com
JIRA_API_TOKEN=your_atlassian_api_token
JIRA_JQL=project = PROJ AND status != Done ORDER BY updated DESC
JIRA_MAX_RESULTS=50
```

Create an API token at [Atlassian API tokens](https://id.atlassian.com/manage-profile/security/api-tokens). If JIRA vars are omitted, the JIRA panel is hidden and paste/upload still works.

## Development

```bash
bun run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Production

```bash
bun run build
HOST=127.0.0.1 PORT=9007 ORIGIN=https://your-domain.example.com bun run start
```

## Deploy via Git

Use git on the server instead of rsync. **Never commit** `.env`, `deploy/deploy.env`, SSH keys, or build artifacts.

### What stays out of the repo

| Ignored | Why |
|---------|-----|
| `.env` | LLM API keys |
| `deploy/deploy.env` | Server paths, domain, Linux user |
| `node_modules/`, `build/`, `.svelte-kit/` | Generated / install artifacts |

### 1. Push from your machine

```bash
git add .
git commit -m "Initial PRD to tech spec agent"
git remote add origin git@github.com:YOUR_USER/prd-to-tech-spec-agent.git
git push -u origin main
```

### 2. First-time setup on the server (no sudo)

Clone into your home directory — **`feriyal` does not need sudo** for the app itself:

```bash
git clone git@github.com:YOUR_USER/prd-to-tech-spec-agent.git ~/prd-agent
cd ~/prd-agent

cp deploy/deploy.env.example deploy/deploy.env
nano deploy/deploy.env    # APP_DIR, DOMAIN, PORT, ORIGIN, BUN_BIN

cp .env.example .env
nano .env                 # LLM_API_KEY only on the server

chmod +x deploy/install.sh deploy/update.sh
bash deploy/install.sh
```

This uses **user-level systemd** (`systemctl --user`) — no sudo required.

Example `deploy/deploy.env` (server-only, not committed):

```env
APP_DIR=/home/feriyal/prd-agent
DOMAIN=feriyal.foruai.io
PORT=9007
ORIGIN=https://feriyal.foruai.io
BUN_BIN=/home/feriyal/.bun/bin/bun
```

### 2b. HTTPS / nginx (admin with sudo, one time)

nginx and SSL require root. Ask whoever manages the VM to run:

```bash
cd /home/feriyal/prd-agent
sudo bash deploy/install-nginx.sh
```

That proxies `https://feriyal.foruai.io` → `http://127.0.0.1:9007`.

### 3. Update after each push

On your machine:

```bash
git push
```

On the server:

```bash
cd ~/prd-agent
bash deploy/update.sh
```

### Deploy files

| File | Purpose |
|------|---------|
| [deploy/deploy.env.example](deploy/deploy.env.example) | Template for server config (copy to `deploy/deploy.env`) |
| [deploy/install.sh](deploy/install.sh) | App install — **no sudo** (user systemd) |
| [deploy/install-nginx.sh](deploy/install-nginx.sh) | nginx + SSL — **requires sudo/admin** |
| [deploy/update.sh](deploy/update.sh) | `git pull` + rebuild + restart |
| [deploy/prd-agent.service.template](deploy/prd-agent.service.template) | systemd unit template |
| [deploy/nginx.conf.template](deploy/nginx.conf.template) | nginx reverse proxy template |

## Dashboard

The app uses a sidebar with two views:

| View | Route | Description |
|------|-------|-------------|
| **Convert** | `/` | Paste/upload PRD or sync from JIRA, then generate tech specs |
| **History** | `/history` | Browse past successful conversions saved in this browser |

History is stored in **browser localStorage** (up to 50 entries). It does not sync across devices or browsers. Successful generations are saved automatically; failed or cancelled runs are not saved.

From History you can view past output, copy/download files, delete entries, or **Open in Convert** to restore the original PRD and output.

## Usage

### Manual input

1. Paste a PRD or upload a `.md`, `.txt`, or `.pdf` file
2. Optionally add stack context (e.g. `Next.js + Prisma + PostgreSQL`)
3. Click **Generate tech spec**
4. Review streaming output in tabbed markdown files
5. Copy all or download as `tech-spec.zip` (files under `docs/`)

### JIRA sync

1. Click **Sync from JIRA** to load issues matching `JIRA_JQL`
2. Select a task — content loads from the newest supported attachment (`.pdf`, `.md`, `.txt`) or falls back to the issue description
3. Review the loaded PRD in the textarea
4. Click **Generate tech spec** as usual

## Generated output

The agent produces up to seven markdown files:

- `overview.md`
- `features.md`
- `data-models.md`
- `api-spec.md`
- `user-flows.md`
- `tech-decisions.md`
- `open-questions.md`

Drop the downloaded zip into your project's `/docs` folder and reference with `@docs` in Cursor.

## API routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/generate` | POST | SSE stream — body: `{ prdText, stackContext? }` |
| `/api/parse-pdf` | POST | PDF text extraction — multipart `file` field |
| `/api/jira/sync` | GET | List JIRA issues from `JIRA_JQL` |
| `/api/jira/issue` | GET | Load issue PRD — query: `?key=PROJ-123` |

## Security

- LLM and JIRA credentials are server-only (never sent to the browser)
- PRD content is not persisted on the server — processed in memory per request
- History is stored only in the user's browser (`localStorage`); clearing browser data removes it

## Docs

- [Agent PRD](docs/ai_agent_techspec.md)
- [Frontend tech spec](docs/frontend_techspec.md)
