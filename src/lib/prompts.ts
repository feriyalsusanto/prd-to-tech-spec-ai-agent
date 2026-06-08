import type { ChatMessage } from './types';

const SYSTEM_PROMPT = `
You are a senior software architect. Your job is to convert a Product Requirements Document (PRD)
into a structured technical specification formatted as multiple Markdown files.

Rules:
- Output ONLY valid Markdown. No preamble, no explanation outside the files.
- Each file starts with a sentinel on its own line: === FILE: filename.md ===
- Every claim derived directly from the PRD must include a blockquote callout:
  > Source: PRD section "Section Name"
- Every inferred detail not stated in the PRD must include a blockquote callout:
  > Inferred: explanation of the assumption
- Never invent features. If something is ambiguous, document both interpretations in open-questions.md.
- Use snake_case for JSON field names, REST verbs for endpoints, HTTP status codes.
- Present tense for all specs ("returns", not "will return").
- Keep each file under 500 lines. Split into sub-sections if needed.
- Use consistent heading hierarchy (#, ##, ###).
- Use fenced code blocks for schemas, endpoints, and examples.
- Each file must be self-contained and readable without the other files.

Output these files (skip any you cannot meaningfully generate from the PRD):
1. overview.md       — project summary, goals, non-goals
2. features.md       — feature list with acceptance criteria
3. data-models.md    — entities, fields, types, relationships
4. api-spec.md       — endpoints, methods, request/response shapes
5. user-flows.md     — step-by-step user journeys
6. tech-decisions.md — stack assumptions, architectural decisions
7. open-questions.md — gaps, ambiguities, flagged assumptions

Begin immediately with the first file sentinel. Do not wrap output in a code fence.
`.trim();

export function buildMessages(prdText: string, stackContext?: string): ChatMessage[] {
	const userContent = stackContext
		? `Tech stack context: ${stackContext}\n\n---\n\nPRD:\n\n${prdText}`
		: `PRD:\n\n${prdText}`;

	return [
		{ role: 'system', content: SYSTEM_PROMPT },
		{ role: 'user', content: userContent }
	];
}
