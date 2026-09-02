import { defineConfig } from 'oxfmt';
import { IGNORE_PATTERNS } from './shared.ts';

type OxfmtOptions = Partial<Parameters<typeof defineConfig>[0]>;

export function boringnodePreset(options: OxfmtOptions = {}): ReturnType<typeof defineConfig> {
	return defineConfig({
		arrowParens: 'always',
		bracketSpacing: true,
		ignorePatterns: [...IGNORE_PATTERNS, '**/package.json'],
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
		...options,
	});
}
