# PRD: PRD → Tech Spec AI Agent

## Overview

A developer-facing tool where a software engineer pastes or uploads a Product Requirements Document (PRD) and receives a structured, AI-generated technical specification — formatted as one or more `.md` files optimized for direct use in AI coding tools like Cursor, Claude Code, or similar.

The agent reads the PRD deeply, infers architecture and implementation decisions, and outputs docs that an AI coding assistant can reference without further interpretation.

---

## Problem Statement

Engineers using AI coding tools (Cursor, Claude Code, etc.) spend significant time translating product-level requirements into technical context before they can effectively prompt the AI. PRDs are written for product and design stakeholders — they lack the specificity, structure, and vocabulary that AI coding assistants need to generate accurate code.

This tool bridges that gap by automating the PRD → tech spec conversion, producing structured markdown that the AI can reference directly.

---

## Target User

- Software engineers working with AI coding assistants (Cursor, Claude Code, Windsurf, etc.)
- Developers receiving PRDs from product managers or clients
- Solo builders / indie hackers writing their own PRDs who want to accelerate implementation

---

## Goals

1. Accept PRD input (paste or file upload)
2. Parse and deeply understand the product intent, features, constraints, and user flows
3. Generate one or more structured `.md` files as output
4. Output files are immediately usable as context in Cursor / Claude Code (drop in `/docs` or reference via `@docs`)
5. No manual cleanup required from the engineer — output should be specific, unambiguous, and implementation-ready

---

## Non-Goals

- This tool does not generate code directly
- This tool does not replace the PRD — the PRD remains the source of truth
- This tool does not push generated specs back to Jira/Linear or manage task workflows (read-only JIRA import is supported)
- This tool does not validate the PRD for completeness or business logic

---

## Core User Flow

```
1. User opens the tool
2. User pastes PRD text OR uploads a .pdf / .md / .txt file
3. Agent processes the PRD:
   a. Extracts features, user stories, constraints, and flows
   b. Infers or asks for missing technical context (stack, auth strategy, etc.)
   c. Generates structured .md output files
4. User downloads or copies the generated files
5. User drops files into their project's /docs folder or references via @docs in Cursor
```

---

## Input

### Accepted formats
- Plain text (paste)
- Markdown (`.md`)
- PDF (`.pdf`)
- Plain text file (`.txt`)

### What the agent expects in the PRD
The agent will attempt to extract:
- Product overview and goals
- Feature list (epics and user stories)
- User roles / personas
- User flows and key journeys
- Functional requirements
- Non-functional requirements (performance, security, scale)
- Out-of-scope items
- Open questions / assumptions

The agent will handle missing sections gracefully — generating what it can and flagging gaps.

---

## Output

### File structure (generated)

```
/docs
  ├── overview.md          # Project summary, goals, non-goals
  ├── features.md          # Feature breakdown with acceptance criteria
  ├── data-models.md       # Inferred entities, relationships, field types
  ├── api-spec.md          # Inferred API endpoints, methods, payloads
  ├── user-flows.md        # Step-by-step flows per user journey
  ├── tech-decisions.md    # Stack assumptions, architectural decisions
  └── open-questions.md    # Flagged gaps, ambiguities, or assumptions made
```

Not all files are always generated — the agent produces only what can be meaningfully inferred from the PRD content.

### Output file requirements

Each generated `.md` file must:

- Use consistent heading hierarchy (`#`, `##`, `###`)
- Use fenced code blocks for schemas, endpoints, and examples
- Be self-contained — readable without the other files
- Include a `> Source: PRD section "..."` callout where content is directly derived
- Include a `> Inferred:` callout where the agent made an assumption

---

## Agent Behavior

### Parsing phase
- Read the full PRD before generating any output
- Identify and tag content by type: feature, constraint, user story, flow, assumption, out-of-scope
- Detect tech stack signals from the PRD (e.g., mentions of "mobile app", "API", "dashboard", "real-time")

### Generation phase
- For each output file, generate content section by section
- Make implementation decisions explicit (e.g., "Inferred: user authentication via JWT based on mention of 'login'")
- When a feature is ambiguous, document both interpretations and flag for the engineer
- Prefer specificity over generality — name the table, name the endpoint, name the field

### Tone and style
- Technical, terse, implementation-focused
- No fluff or marketing language
- Present tense for specs ("The API returns...", not "The API will return...")
- Use standard conventions: REST verbs, HTTP status codes, JSON field naming in `snake_case`

---

## Example Output Snippets

### `features.md`

```markdown
## Feature: User Authentication

### Description
Users can create an account and log in using email and password.

### Acceptance Criteria
- [ ] User can register with email + password
- [ ] User receives a verification email after registration
- [ ] User can log in and receives a session token
- [ ] Invalid credentials return a 401 with a clear error message
- [ ] Passwords are hashed (bcrypt, min cost 10)

> Source: PRD section "Onboarding & Auth"
> Inferred: Email verification step — not explicitly stated but standard for this flow
```

### `data-models.md`

```markdown
## Entity: User

| Field          | Type      | Constraints              |
|----------------|-----------|--------------------------|
| id             | uuid      | PK, auto-generated       |
| email          | string    | unique, not null         |
| password_hash  | string    | not null                 |
| verified_at    | timestamp | nullable                 |
| created_at     | timestamp | not null, default now()  |

> Inferred: verified_at field — derived from email verification requirement
```

### `api-spec.md`

```markdown
## POST /auth/register

Registers a new user.

**Request body**
```json
{
  "email": "user@example.com",
  "password": "string (min 8 chars)"
}
```

**Responses**
- `201 Created` — user registered, verification email sent
- `409 Conflict` — email already in use
- `422 Unprocessable Entity` — validation failure

> Source: PRD section "Onboarding & Auth"
```

---

## Constraints & Technical Notes

- The agent must not hallucinate feature behavior — if something is not in the PRD, it must be flagged as `Inferred` or `Assumption`, not presented as fact
- Generated files should be under 500 lines each — split into sub-files if needed
- Output must be valid GitHub-flavored Markdown
- Agent should complete generation in a single pass (no multi-turn conversation required)

---

## Optional: Stack Context Input (v1.5)

To improve output quality, the user may optionally provide:
- Preferred language / framework (e.g., "Next.js + Prisma + PostgreSQL")
- Auth strategy (e.g., "NextAuth", "Clerk", "custom JWT")
- Deployment target (e.g., "Vercel", "AWS", "Railway")

If not provided, the agent generates stack-agnostic specs and notes where decisions would vary by stack.

---

## Success Metrics

- Engineer can drop generated `/docs` into a Cursor project and immediately use `@docs` for accurate, grounded code generation
- Zero hallucinated features — every output section traces to PRD content or is marked as inferred
- Time from PRD paste → usable tech spec: under 60 seconds

---

## Open Questions

- Should the tool support iterative refinement (engineer asks follow-up questions to improve a specific file)?
- Should there be a "strict mode" that refuses to infer and only outputs what's explicitly in the PRD?
- For v2: should the tool detect conflicts or contradictions within the PRD?

---

## Appendix: Cursor / Claude Code Integration Notes

Generated files are designed for use with:

- **Cursor** — add `/docs` to the project root; reference with `@docs/features.md` in any prompt
- **Claude Code** — place files in project root or `/docs`; reference via `@` or include in system prompt context
- **Windsurf / Copilot** — same pattern; drop in project root and reference by filename

The `open-questions.md` file is particularly useful to include in your initial project prompt so the AI coding assistant is aware of known ambiguities before generating code.
