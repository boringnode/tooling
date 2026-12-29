import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';
import { IGNORE_PATTERNS } from './shared.ts';
import type { OxlintConfig } from 'oxlint';

type BoringnodeOxlintOptions = OxlintConfig & {
	adonis?: boolean;
	react?: boolean;
	vue?: boolean;
};

const REACT_PLUGINS = new Set(['react', 'jsx-a11y']);

const TEST_FILES = [
	'**/*.{test,spec,scenario,integration,e2e}.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
	'**/__tests__/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
];

const ADONIS_BOOTED_TEST_FILES = [
	'**/tests/bootstrap.{js,ts,mjs,mts,cjs,cts}',
	'**/tests/functional/**/*.{js,jsx,ts,tsx,mjs,mts,cts,cjs}',
	'**/tests/browser/**/*.{js,jsx,ts,tsx,mjs,mts,cts,cjs}',
	'**/tests/fixtures/**/*.{js,jsx,ts,tsx,mjs,mts,cts,cjs}',
	'**/tests/integration/**/*.{js,jsx,ts,tsx,mjs,mts,cts,cjs}',
	'**/tests/e2e/**/*.{js,jsx,ts,tsx,mjs,mts,cts,cjs}',
];

function isReactRule(ruleName: string): boolean {
	return (
		ruleName.startsWith('react/') ||
		ruleName.startsWith('jsx-a11y/') ||
		ruleName === '@nkzw/require-use-effect-arguments'
	);
}

function buildBaseRules(includeReact: boolean): NonNullable<OxlintConfig['rules']> {
	const inheritedRules: NonNullable<OxlintConfig['rules']> = {};

	for (const [name, value] of Object.entries(cloudflare.rules ?? {})) {
		if (includeReact || !isReactRule(name)) {
			inheritedRules[name] = value;
		}
	}

	return {
		...inheritedRules,
		// Standard in Node.js and TypeScript (Error subclasses, Date, URL, Buffer).
		'@nkzw/no-instanceof': 'off',
		// Required by idiomatic namespace APIs such as AdonisJS Bouncer abilities and fast-check.
		'import-x/no-namespace': 'off',
		'boringnode/max-logical-operands': 'warn',
		'boringnode/max-params': 'error',
		'boringnode/no-await-in-call-arguments': 'error',
		'boringnode/no-await-in-call-targets': 'error',
		'boringnode/no-await-in-conditions': 'error',
		'boringnode/no-constructor-defaults': 'error',
		'boringnode/no-typescript-private': 'error',
		'boringnode/statement-padding': 'error',
		'complexity': 'error',
		'import/newline-after-import': 'error',
		'max-depth': ['error', 3],
		'no-else-return': 'error',
		'no-nested-ternary': 'error',
	};
}

export function boringnodePreset(options: BoringnodeOxlintOptions = {}): OxlintConfig {
	const { adonis, react, vue, ...config } = options;
	const includeReact = Boolean(react);

	const rules = buildBaseRules(includeReact);

	const testRules: NonNullable<OxlintConfig['rules']> = {
		'boringnode/no-group-absence': 'error',
		'boringnode/no-vacuous-assertions': 'error',
	};

	const overrides: NonNullable<OxlintConfig['overrides']> = [
		...(cloudflare.overrides ?? []),
		{
			files: TEST_FILES,
			rules: testRules,
		},
	];

	const plugins = (cloudflare.plugins ?? []).filter((plugin) => includeReact || !REACT_PLUGINS.has(plugin));

	if (adonis) {
		// AdonisJS relies on `emitDecoratorMetadata` for `@inject()`; converting injected class
		// imports into `import type` strips the runtime reference needed by the IoC container.
		rules['import/consistent-type-specifier-style'] = 'off';
		rules['typescript/consistent-type-imports'] = 'off';
		testRules['boringnode/no-ioc-instanceof-only-test'] = 'error';
		overrides.push({
			files: ADONIS_BOOTED_TEST_FILES,
			rules: {
				'boringnode/no-manual-inject-instantiation': 'error',
			},
		});
	}

	if (includeReact) {
		rules['react/no-unescaped-entities'] = 'off';
		rules['react/react-in-jsx-scope'] = 'off';
		plugins.push('react', 'jsx-a11y', 'react-perf');
	}

	if (vue) {
		rules['typescript/no-namespace'] = 'off';
		plugins.push('vue');
	}

	if (config.overrides) {
		overrides.push(...config.overrides);
	}

	if (config.plugins) {
		plugins.push(...config.plugins);
	}

	return defineConfig({
		...cloudflare,
		...config,
		options: {
			...cloudflare.options,
			typeCheck: false,
			...config.options,
		},
		ignorePatterns: Array.from(new Set([...IGNORE_PATTERNS, ...(config.ignorePatterns ?? [])])),
		jsPlugins: [
			...(cloudflare.jsPlugins ?? []),
			{
				name: 'boringnode',
				specifier: '@boringnode/tooling/oxlint/plugin',
			},
			...(config.jsPlugins ?? []),
		],
		plugins: Array.from(new Set(plugins)),
		overrides,
		rules: { ...rules, ...config.rules },
	});
}
