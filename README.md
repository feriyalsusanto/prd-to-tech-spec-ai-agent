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

## Usage

1. Paste a PRD or upload a `.md`, `.txt`, or `.pdf` file
2. Optionally add stack context (e.g. `Next.js + Prisma + PostgreSQL`)
3. Click **Generate tech spec**
4. Review streaming output in tabbed markdown files
5. Copy all or download as `tech-spec.zip` (files under `docs/`)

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

## Security

- LLM API key is server-only (`$env/static/private`)
- PRD content is not persisted — processed in memory per request

## Docs

- [Agent PRD](docs/ai_agent_techspec.md)
- [Frontend tech spec](docs/frontend_techspec.md)
