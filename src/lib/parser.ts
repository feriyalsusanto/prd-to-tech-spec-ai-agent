import type { GeneratedFile } from './types';

const FILE_SENTINEL = /^=== FILE: (.+\.md) ===/m;

export function parseFilesFromStream(raw: string): GeneratedFile[] {
	const trimmed = raw.trim();
	if (!trimmed) return [];

	const segments = trimmed.split(/(?=^=== FILE: .+\.md ===)/m);
	const files = segments
		.map((seg) => {
			const match = seg.match(FILE_SENTINEL);
			if (!match) return null;
			return {
				name: match[1].trim(),
				content: seg.replace(FILE_SENTINEL, '').trim()
			};
		})
		.filter((f): f is GeneratedFile => f !== null);

	if (files.length === 0) {
		return [{ name: 'output.md', content: trimmed }];
	}

	return files;
}

export function formatFilesForCopy(files: GeneratedFile[]): string {
	return files
		.map((file) => `=== FILE: ${file.name} ===\n${file.content}`)
		.join('\n\n');
}
