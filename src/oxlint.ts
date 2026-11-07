import { defineConfig } from 'oxlint';
import { IGNORE_PATTERNS } from './shared.ts';
import type { OxlintConfig } from 'oxlint';

type BoringnodeOxlintOptions = OxlintConfig & {
	react?: boolean;
	vue?: boolean;
};

export function boringnodePreset(options: BoringnodeOxlintOptions = {}): OxlintConfig {
	const { react, vue, ...config } = options;

	const rules: NonNullable<OxlintConfig['rules']> = {
		'anti-slop/no-array-filter-map': 'error',
		'anti-slop/no-chained-type-assertions': 'error',
		'anti-slop/no-conditional-empty-object-spread': 'error',
		'anti-slop/no-known-value-widening': 'error',
		'anti-slop/no-module-mocking': 'error',
		'anti-slop/no-object-parameters': 'error',
		'anti-slop/no-reduce-accumulator-copy': 'error',
		'anti-slop/no-reflect-apply': 'error',
		'anti-slop/no-reflect-get': 'error',
		'anti-slop/no-runtime-typeof': 'error',
		'anti-slop/no-shape-in-symbol-names': 'error',
		'anti-slop/no-unknown-parameters': 'error',
		'anti-slop/no-unknown-returns': 'error',
		'anti-slop/no-unknown-type-aliases': 'error',
		'anti-slop/no-unsafe-dictionary-type': 'error',
		'anti-slop/no-widen-then-assert': 'error',
		'anti-slop/require-readable-spacing': 'error',
		'anti-slop/require-safety-comment-for-type-assertion': 'error',
		'boringnode/blank-line-after-imports': 'error',
		'boringnode/max-logical-operands': 'warn',
		'boringnode/max-params': 'error',
		'boringnode/no-await-in-call-arguments': 'error',
		'boringnode/no-await-in-call-targets': 'error',
		'boringnode/no-await-in-conditions': 'error',
		'boringnode/no-constructor-defaults': 'error',
		'boringnode/no-typescript-private': 'error',
		'complexity': 'error',
		'curly': ['error', 'all'],
		'eqeqeq': ['error', 'always'],
		'max-depth': ['error', 3],
		'oxc/no-accumulating-spread': 'error',
		'no-else-return': 'error',
		'no-nested-ternary': 'error',
		'prefer-const': 'error',
		'typescript/consistent-type-definitions': ['error', 'interface'],
		'typescript/no-explicit-any': 'error',
		'typescript/no-non-null-assertion': 'error',
	};

	if (react) {
		rules['react/react-in-jsx-scope'] = 'off';
	}

	if (vue) {
		rules['typescript/no-namespace'] = 'off';
	}

	return defineConfig({
		...config,
		ignorePatterns: config.ignorePatterns ?? IGNORE_PATTERNS,
		jsPlugins: [
			{
				name: 'boringnode',
				specifier: '@boringnode/tooling/oxlint/plugin',
			},
			{
				name: 'anti-slop',
				specifier: '@boringnode/tooling/oxlint/anti-slop',
			},
			...(config.jsPlugins ?? []),
		],
		plugins: [
			'typescript',
			'oxc',
			...(react ? (['react', 'jsx-a11y', 'react-perf'] as const) : []),
			...(vue ? (['vue'] as const) : []),
			...(config.plugins ?? []),
		],
		rules: { ...rules, ...config.rules },
	});
}
