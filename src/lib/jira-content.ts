import pdf from 'pdf-parse';
import { downloadAttachment } from './jira';
import type { JiraAttachment, JiraIssue } from './jira';
import type { JiraIssueContent } from './types';

const MIN_PRD_LENGTH = 100;

interface AdfNode {
	type?: string;
	text?: string;
	content?: AdfNode[];
}

function isSupportedAttachment(attachment: JiraAttachment): boolean {
	const name = attachment.filename.toLowerCase();
	if (name.endsWith('.pdf') || attachment.mimeType === 'application/pdf') return true;
	if (name.endsWith('.md') || name.endsWith('.txt')) return true;
	if (attachment.mimeType.startsWith('text/')) return true;
	return false;
}

function pickBestAttachment(attachments: JiraAttachment[]): JiraAttachment | null {
	const supported = attachments.filter(isSupportedAttachment);
	if (supported.length === 0) return null;

	return supported.sort(
		(a, b) => new Date(b.created).getTime() - new Date(a.created).getTime()
	)[0];
}

export function adfToPlainText(node: unknown): string {
	if (!node) return '';

	if (typeof node === 'string') return node;

	const adf = node as AdfNode;
	if (adf.text) return adf.text;

	if (!adf.content?.length) return '';

	const blockTypes = new Set([
		'paragraph',
		'heading',
		'listItem',
		'blockquote',
		'codeBlock',
		'panel',
		'rule'
	]);

	const parts: string[] = [];
	for (const child of adf.content) {
		const text = adfToPlainText(child);
		if (!text) continue;
		parts.push(text);
	}

	const joined = parts.join(adf.type === 'bulletList' || adf.type === 'orderedList' ? '\n' : ' ');
	return blockTypes.has(adf.type ?? '') ? `${joined}\n` : joined;
}

async function extractAttachmentText(attachment: JiraAttachment): Promise<string> {
	const buffer = await downloadAttachment(attachment.content);
	const name = attachment.filename.toLowerCase();

	if (name.endsWith('.pdf') || attachment.mimeType === 'application/pdf') {
		const result = await pdf(Buffer.from(buffer));
		return result.text?.trim() ?? '';
	}

	return new TextDecoder('utf-8').decode(buffer).trim();
}

function buildPrdText(key: string, summary: string, body: string): string {
	return `# JIRA: ${key} — ${summary}\n\n${body}`.trim();
}

export async function extractIssueContent(issue: JiraIssue): Promise<JiraIssueContent> {
	const key = issue.key;
	const summary = issue.fields.summary ?? key;
	const attachments = issue.fields.attachment ?? [];
	const bestAttachment = pickBestAttachment(attachments);

	if (bestAttachment) {
		const body = await extractAttachmentText(bestAttachment);
		const prdText = buildPrdText(key, summary, body);

		if (prdText.length < MIN_PRD_LENGTH) {
			throw new Error(
				`Attachment "${bestAttachment.filename}" has too little text (minimum ${MIN_PRD_LENGTH} characters)`
			);
		}

		return {
			key,
			summary,
			source: 'attachment',
			sourceLabel: bestAttachment.filename,
			prdText,
			charCount: prdText.length
		};
	}

	const descriptionText = adfToPlainText(issue.fields.description).trim();
	const prdText = buildPrdText(key, summary, descriptionText);

	if (prdText.length < MIN_PRD_LENGTH) {
		throw new Error(
			`Issue has no supported attachment and description is too short (minimum ${MIN_PRD_LENGTH} characters)`
		);
	}

	return {
		key,
		summary,
		source: 'description',
		sourceLabel: 'description',
		prdText,
		charCount: prdText.length
	};
}
