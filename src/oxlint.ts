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

const TYPESCRIPT_FILES = ['**/*.{ts,tsx,mts,cts}'];

const TEST_FILES = [
	'**/*.{test,spec,integration,e2e}.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
	'**/__tests__/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
	'**/tests/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
];

const ADONIS_BOOTED_TEST_FILES = [
	'**/tests/bootstrap.{js,ts,mjs,mts,cjs,cts}',
	'**/tests/functional/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
	'**/tests/browser/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
];

// `@nkzw/oxlint-config` sets `categories: { correctness: 'off' }`, which silently drops
// native OXLint correctness rules not explicitly listed in `@cloudflare/oxlint-config`.
const RESTORED_CORRECTNESS_RULES: NonNullable<OxlintConfig['rules']> = {
	'no-caller': 'error',
	'no-iterator': 'error',
	'no-unassigned-vars': 'error',
	'oxc/bad-array-method-on-arguments': 'error',
	'oxc/bad-match-all-arg': 'error',
	'oxc/erasing-op': 'error',
	'oxc/only-used-in-recursion': 'error',
	'promise/no-callback-in-promise': 'error',
	'promise/valid-params': 'error',
	'typescript/no-base-to-string': 'error',
	'typescript/no-meaningless-void-operator': 'error',
	'typescript/no-redundant-type-constituents': 'error',
	'typescript/no-this-alias': 'error',
	'typescript/no-useless-default-assignment': 'error',
	'unicorn/no-await-in-promise-methods': 'error',
	'unicorn/no-new-array': 'error',
	'unicorn/no-single-promise-in-promise-methods': 'error',
	'unicorn/no-thenable': 'error',
	'unicorn/no-useless-fallback-in-spread': 'error',
	'unicorn/no-useless-length-check': 'error',
	'unicorn/prefer-string-starts-ends-with': 'error',
};

const RESTORED_REACT_CORRECTNESS_RULES: NonNullable<OxlintConfig['rules']> = {
	'jsx-a11y/anchor-has-content': 'error',
	'jsx-a11y/anchor-is-valid': 'error',
	'jsx-a11y/aria-activedescendant-has-tabindex': 'error',
	'jsx-a11y/aria-props': 'error',
	'jsx-a11y/aria-proptypes': 'error',
	'jsx-a11y/aria-role': 'error',
	'jsx-a11y/aria-unsupported-elements': 'error',
	'jsx-a11y/autocomplete-valid': 'error',
	'jsx-a11y/click-events-have-key-events': 'error',
	'jsx-a11y/control-has-associated-label': 'error',
	'jsx-a11y/heading-has-content': 'error',
	'jsx-a11y/html-has-lang': 'error',
	'jsx-a11y/iframe-has-title': 'error',
	'jsx-a11y/img-redundant-alt': 'error',
	'jsx-a11y/interactive-supports-focus': 'error',
	'jsx-a11y/label-has-associated-control': 'error',
	'jsx-a11y/lang': 'error',
	'jsx-a11y/media-has-caption': 'error',
	'jsx-a11y/mouse-events-have-key-events': 'error',
	'jsx-a11y/no-access-key': 'error',
	'jsx-a11y/no-aria-hidden-on-focusable': 'error',
	'jsx-a11y/no-autofocus': 'error',
	'jsx-a11y/no-distracting-elements': 'error',
	'jsx-a11y/no-interactive-element-to-noninteractive-role': 'error',
	'jsx-a11y/no-noninteractive-element-interactions': 'error',
	'jsx-a11y/no-noninteractive-element-to-interactive-role': 'error',
	'jsx-a11y/no-noninteractive-tabindex': 'error',
	'jsx-a11y/no-redundant-roles': 'error',
	'jsx-a11y/no-static-element-interactions': 'error',
	'jsx-a11y/prefer-tag-over-role': 'error',
	'jsx-a11y/role-has-required-aria-props': 'error',
	'jsx-a11y/role-supports-aria-props': 'error',
	'jsx-a11y/scope': 'error',
	'jsx-a11y/tabindex-no-positive': 'error',
	'react/forward-ref-uses-ref': 'error',
	'react/no-did-mount-set-state': 'error',
	'react/no-did-update-set-state': 'error',
	'react/no-this-in-sfc': 'error',
	'react/no-unsafe': 'error',
	'react/no-will-update-set-state': 'error',
	'react/void-use-memo': 'error',
};

const RESTORED_VUE_CORRECTNESS_RULES: NonNullable<OxlintConfig['rules']> = {
	'vue/no-arrow-functions-in-watch': 'error',
	'vue/no-async-in-computed-properties': 'error',
	'vue/no-computed-properties-in-data': 'error',
	'vue/no-deprecated-data-object-declaration': 'error',
	'vue/no-deprecated-delete-set': 'error',
	'vue/no-deprecated-destroyed-lifecycle': 'error',
	'vue/no-deprecated-events-api': 'error',
	'vue/no-deprecated-model-definition': 'error',
	'vue/no-deprecated-props-default-this': 'error',
	'vue/no-deprecated-vue-config-keycodes': 'error',
	'vue/no-dupe-keys': 'error',
	'vue/no-export-in-script-setup': 'error',
	'vue/no-expose-after-await': 'error',
	'vue/no-lifecycle-after-await': 'error',
	'vue/no-reserved-component-names': 'error',
	'vue/no-reserved-keys': 'error',
	'vue/no-reserved-props': 'error',
	'vue/no-shared-component-data': 'error',
	'vue/no-side-effects-in-computed-properties': 'error',
	'vue/no-this-in-before-route-enter': 'error',
	'vue/no-watch-after-await': 'error',
	'vue/prefer-import-from-vue': 'error',
	'vue/require-prop-type-constructor': 'error',
	'vue/require-render-return': 'error',
	'vue/require-slots-as-functions': 'error',
	'vue/return-in-computed-property': 'error',
	'vue/return-in-emits-validator': 'error',
	'vue/valid-define-emits': 'error',
	'vue/valid-define-options': 'error',
	'vue/valid-define-props': 'error',
	'vue/valid-next-tick': 'error',
};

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
		...RESTORED_CORRECTNESS_RULES,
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

function resolveImpliedEvalRule(
	rules: OxlintConfig['rules'],
): NonNullable<OxlintConfig['rules']>['typescript/no-implied-eval'] {
	const configured = rules?.['typescript/no-implied-eval'] ?? rules?.['@typescript-eslint/no-implied-eval'];

	if (Array.isArray(configured)) {
		return [configured[0]];
	}

	return configured ?? 'error';
}

export function boringnodePreset(options: BoringnodeOxlintOptions = {}): OxlintConfig {
	const { adonis, react, vue, ...config } = options;
	const includeReact = Boolean(react);

	const rules = buildBaseRules(includeReact);

	const testRules: NonNullable<OxlintConfig['rules']> = {
		'boringnode/no-group-absence': 'error',
		'boringnode/no-vacuous-assertions': 'error',
	};

	const typeAware = config.options?.typeAware ?? cloudflare.options?.typeAware ?? true;
	const overrides: NonNullable<OxlintConfig['overrides']> = [...(cloudflare.overrides ?? [])];

	if (typeAware !== false) {
		overrides.push({
			files: TYPESCRIPT_FILES,
			rules: {
				'no-implied-eval': 'off',
				'typescript/no-implied-eval': resolveImpliedEvalRule(config.rules),
			},
		});
	}

	overrides.push({
		files: TEST_FILES,
		rules: testRules,
	});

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
		Object.assign(rules, RESTORED_REACT_CORRECTNESS_RULES);
		rules['react/no-unescaped-entities'] = 'off';
		rules['react/react-in-jsx-scope'] = 'off';
		plugins.push('react', 'jsx-a11y', 'react-perf');
	}

	if (vue) {
		Object.assign(rules, RESTORED_VUE_CORRECTNESS_RULES);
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
