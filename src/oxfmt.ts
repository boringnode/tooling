import { defineConfig } from 'oxfmt';
import { IGNORE_PATTERNS } from './shared.ts';

type OxfmtOptions = Partial<Parameters<typeof defineConfig>[0]>;

const DEFAULT_IGNORE_PATTERNS = [...IGNORE_PATTERNS, '**/package.json'];

export function boringnodePreset(options: OxfmtOptions = {}): ReturnType<typeof defineConfig> {
	const { ignorePatterns, ...config } = options;

	return defineConfig({
		arrowParens: 'always',
		bracketSpacing: true,
		printWidth: 120,
		quoteProps: 'consistent',
		semi: true,
		singleQuote: true,
		sortImports: {
			groups: ['side_effect', 'builtin', 'external', 'internal', 'parent', 'sibling', 'index', 'type', 'unknown'],
			internalPattern: ['#', '~/'],
			newlinesBetween: false,
			order: 'asc',
		},
		sortTailwindcss: {
			functions: ['tv'],
		},
		trailingComma: 'all',
		useTabs: true,
		...config,
		ignorePatterns: Array.from(new Set([...DEFAULT_IGNORE_PATTERNS, ...(ignorePatterns ?? [])])),
	});
}
