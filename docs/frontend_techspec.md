# Tech Spec: PRD → Tech Spec AI Agent
**Stack:** SvelteKit · TypeScript · Bun · 9Router (OpenAI-compatible LLM)

---

## Stack Overview

| Layer | Choice | Notes |
|---|---|---|
| Framework | SvelteKit | SSR + SPA, file-based routing |
| Language | TypeScript (strict) | `"strict": true` in tsconfig |
| Runtime / Package Manager | Bun | Replaces Node + npm; use `bun run`, `bun add` |
| Styling | Tailwind CSS v4 | Via `@tailwindcss/vite` plugin |
| LLM | 9Router (self-hosted) | OpenAI-compatible at `https://llm-router.cekserver.my.id/v1` |
| Streaming | Server-Sent Events (SSE) | Via SvelteKit `+server.ts` route |
| File parsing | `pdf-parse` + native FileReader | PDF and text input |
| Markdown rendering | `marked` | Render preview of generated `.md` files |

---

## Project Structure

```
prd-agent/
├── src/
│   ├── app.html
│   ├── app.css                     # Tailwind base
│   ├── lib/
│   │   ├── llm.ts                  # LLM client (fetch wrapper, streaming)
│   │   ├── parser.ts               # PRD text extraction logic
│   │   ├── prompts.ts              # All system/user prompt templates
│   │   ├── types.ts                # Shared TypeScript types
│   │   └── components/
│   │       ├── PrdInput.svelte     # Paste + file upload
│   │       ├── OutputPanel.svelte  # Shows generated .md files
│   │       ├── FileTab.svelte      # Tab per generated file
│   │       └── StreamingText.svelte
│   └── routes/
│       ├── +page.svelte            # Main UI
│       ├── +page.ts
│       └── api/
│           └── generate/
│               └── +server.ts      # SSE streaming endpoint
├── static/
├── svelte.config.ts
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
└── package.json                    # Managed by Bun
```

---

## Environment Variables

```env
# .env
LLM_BASE_URL=https://llm-router.cekserver.my.id/v1
LLM_API_KEY=your_api_key_here
LLM_MODEL=claude-sonnet-4-5          # or any model available on your 9Router instance
```

Accessed in `+server.ts` via `import { env } from '$env/static/private'`.  
Never expose `LLM_API_KEY` to the client — all LLM calls go through the SvelteKit API route.

---

## LLM Integration

### Base URL & Auth

9Router exposes an OpenAI-compatible endpoint. All requests use standard `Authorization: Bearer` header.

```typescript
// src/lib/llm.ts

const LLM_BASE_URL = process.env.LLM_BASE_URL ?? 'https://llm-router.cekserver.my.id/v1'
const LLM_API_KEY  = process.env.LLM_API_KEY  ?? ''
const LLM_MODEL    = process.env.LLM_MODEL    ?? 'claude-sonnet-4-5'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function streamCompletion(
  messages: ChatMessage[],
  onChunk: (delta: string) => void,
  onDone: () => void,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: LLM_MODEL,
      stream: true,
      messages,
    }),
    signal,
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`LLM error ${res.status}: ${err}`)
  }

  const reader = res.body!.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    const lines = decoder.decode(value).split('\n')
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (data === '[DONE]') { onDone(); return }

      try {
        const json = JSON.parse(data)
        const delta = json.choices?.[0]?.delta?.content
        if (delta) onChunk(delta)
      } catch {
        // skip malformed chunks
      }
    }
  }

  onDone()
}
```

---

## API Route: `/api/generate`

```typescript
// src/routes/api/generate/+server.ts
import type { RequestHandler } from './$types'
import { streamCompletion } from '$lib/llm'
import { buildMessages } from '$lib/prompts'
import { env } from '$env/static/private'

export const POST: RequestHandler = async ({ request }) => {
  const { prdText, stackContext } = await request.json() as {
    prdText: string
    stackContext?: string
  }

  if (!prdText?.trim()) {
    return new Response('Missing PRD content', { status: 400 })
  }

  const messages = buildMessages(prdText, stackContext)

  // Return an SSE stream to the client
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()

      const send = (data: string) =>
        controller.enqueue(encoder.encode(`data: ${data}\n\n`))

      try {
        await streamCompletion(
          messages,
          (delta) => send(JSON.stringify({ type: 'chunk', content: delta })),
          ()     => { send(JSON.stringify({ type: 'done' })); controller.close() },
          request.signal,
        )
      } catch (err) {
        send(JSON.stringify({ type: 'error', message: String(err) }))
        controller.close()
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    }
  })
}
```

---

## Prompt Design

```typescript
// src/lib/prompts.ts

const SYSTEM_PROMPT = `
You are a senior software architect. Your job is to convert a Product Requirements Document (PRD)
into a structured technical specification formatted as multiple Markdown files.

Rules:
- Output ONLY valid Markdown. No preamble, no explanation outside the files.
- Each file starts with a sentinel: === FILE: filename.md ===
- Every claim derived directly from the PRD is followed by: <!-- source -->
- Every inferred detail not stated in the PRD is followed by: <!-- inferred -->
- Never invent features. If something is ambiguous, document both interpretations.
- Use snake_case for field names, REST verbs for endpoints, HTTP status codes.
- Present tense for all specs ("returns", not "will return").

Output these files (skip any you cannot meaningfully generate):
1. overview.md       — project summary, goals, non-goals
2. features.md       — feature list with acceptance criteria
3. data-models.md    — entities, fields, types, relationships
4. api-spec.md       — endpoints, methods, request/response shapes
5. user-flows.md     — step-by-step user journeys
6. tech-decisions.md — stack assumptions, architectural decisions
7. open-questions.md — gaps, ambiguities, flagged assumptions
`.trim()

export function buildMessages(
  prdText: string,
  stackContext?: string
): Array<{ role: 'system' | 'user'; content: string }> {
  const userContent = stackContext
    ? `Tech stack context: ${stackContext}\n\n---\n\nPRD:\n\n${prdText}`
    : `PRD:\n\n${prdText}`

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user',   content: userContent },
  ]
}
```

### Output parsing

The LLM output is a single stream. Parse it client-side by splitting on `=== FILE: *.md ===` sentinels:

```typescript
// src/lib/parser.ts

export interface GeneratedFile {
  name: string
  content: string
}

export function parseFilesFromStream(raw: string): GeneratedFile[] {
  const FILE_SENTINEL = /^=== FILE: (.+\.md) ===/m
  const segments = raw.split(/(?=^=== FILE: .+\.md ===)/m)

  return segments
    .map(seg => {
      const match = seg.match(FILE_SENTINEL)
      if (!match) return null
      return {
        name: match[1].trim(),
        content: seg.replace(FILE_SENTINEL, '').trim(),
      }
    })
    .filter((f): f is GeneratedFile => f !== null)
}
```

---

## UI Components

### `PrdInput.svelte`

Responsibilities:
- Textarea for paste input
- File drop zone accepting `.md`, `.txt`, `.pdf`
- PDF parsing: send file to `FileReader`, extract text via `pdf-parse` (loaded via dynamic import)
- Optional "Stack context" text input (e.g. `Next.js + Prisma + PostgreSQL`)
- "Generate" button → `POST /api/generate`
- Abort button while streaming

Props: none  
Emits: `generate` event with `{ prdText: string, stackContext?: string }`

### `OutputPanel.svelte`

Responsibilities:
- Receives streaming raw text, calls `parseFilesFromStream` reactively as chunks arrive
- Shows one `<FileTab>` per detected file
- "Copy all" and "Download as .zip" buttons (zip via `fflate`)
- Markdown preview toggle (raw vs rendered via `marked`)

Props: `files: GeneratedFile[]`, `streaming: boolean`

### `StreamingText.svelte`

Responsibilities:
- Animated cursor while streaming
- Smooth character append (no full re-render per chunk)

---

## Data Flow

```
User pastes PRD
       │
       ▼
PrdInput.svelte
  → POST /api/generate  { prdText, stackContext }
       │
       ▼ (SSE stream)
+server.ts  →  llm.ts  →  9Router /v1/chat/completions
                                  (streams back chunks)
       │
       ▼
Client EventSource / fetch reader
  → accumulates raw text
  → parseFilesFromStream() runs on each chunk
  → OutputPanel re-renders tabs reactively
       │
       ▼
User copies / downloads .md files
```

---

## File Download (zip)

```typescript
// in OutputPanel.svelte <script>
import { strToU8, zip } from 'fflate'

function downloadZip(files: GeneratedFile[]) {
  const zipInput: Record<string, Uint8Array> = {}
  for (const f of files) {
    zipInput[`docs/${f.name}`] = strToU8(f.content)
  }
  zip(zipInput, (err, data) => {
    if (err) throw err
    const blob = new Blob([data], { type: 'application/zip' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = 'tech-spec.zip'
    a.click()
    URL.revokeObjectURL(url)
  })
}
```

---

## SvelteKit Config

```typescript
// svelte.config.ts
import adapter from '@sveltejs/adapter-bun'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
  },
}
```

```typescript
// vite.config.ts
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
})
```

```json
// tsconfig.json (relevant additions)
{
  "compilerOptions": {
    "strict": true,
    "moduleResolution": "bundler",
    "target": "ES2022"
  }
}
```

---

## Dependencies

```bash
# Runtime
bun add marked fflate pdf-parse

# Dev
bun add -d @sveltejs/kit @sveltejs/adapter-bun svelte
bun add -d vite @sveltejs/vite-plugin-svelte
bun add -d tailwindcss @tailwindcss/vite
bun add -d typescript @types/pdf-parse
```

---

## Running the Project

```bash
# Install
bun install

# Dev
bun run dev

# Build
bun run build

# Start (production)
bun run start
```

---

## Error Handling

| Scenario | Behavior |
|---|---|
| LLM returns non-2xx | Show error banner with status code + raw message |
| Stream aborted by user | Clean up ReadableStream, show "Cancelled" state |
| PRD text too short (< 100 chars) | Validate client-side, block submission |
| PDF parse fails | Show inline error in file drop zone |
| No `=== FILE: ` sentinel found in output | Show raw output as single `output.md` fallback |

---

## Security Notes

- `LLM_API_KEY` is server-only (`$env/static/private`) — never bundled to client
- PRD content is not persisted — processed in memory per request
- Rate limiting: implement via Bun middleware or upstream 9Router config
- If deploying publicly: add CSRF protection to `/api/generate`

---

## Open Questions

- Which model string to use on `llm-router.cekserver.my.id`? Needs confirmation — check available models at `GET /v1/models` with your API key.
- Max token limit per model — large PRDs may hit context limits; add a client-side character counter with a soft warning at ~8000 chars.
- Should stack context be a freeform field or a structured multi-select (language, framework, database, auth)?
- Auth on the frontend itself? Currently open — add Svelte session if needed.
