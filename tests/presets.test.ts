import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { boringnodePreset as oxfmtPreset } from '../src/oxfmt.ts';
import { boringnodePreset as oxlintPreset } from '../src/oxlint.ts';
import oxlintPlugin from '../src/oxlint_plugin.ts';

const require = createRequire(import.meta.url);

function isFrameworkRule(ruleName: string): boolean {
	if (ruleName === '@nkzw/require-use-effect-arguments') {
		return true;
	}

	return ruleName.startsWith('react/') || ruleName.startsWith('jsx-a11y/') || ruleName.startsWith('vue/');
}

function isDiagnosticWithCode(entry: unknown): entry is { code: string } {
	return typeof entry === 'object' && entry !== null && 'code' in entry && typeof entry.code === 'string';
}

function readDiagnosticCodes(jsonOutput: string): Set<string> {
	const parsed: unknown = JSON.parse(jsonOutput);

	if (typeof parsed !== 'object' || parsed === null || !('diagnostics' in parsed)) {
		throw new Error(`Expected OXLint JSON output with diagnostics, got: ${jsonOutput}`);
	}

	const diagnostics = parsed.diagnostics;

	if (!Array.isArray(diagnostics)) {
		throw new Error(`Expected diagnostics array in OXLint JSON output, got: ${jsonOutput}`);
	}

	const codes = new Set<string>();

	for (const entry of diagnostics) {
		if (isDiagnosticWithCode(entry)) {
			codes.add(entry.code);
		}
	}

	return codes;
}

await test('creates the OXFmt preset, applies overrides, and merges ignorePatterns', () => {
	const config = oxfmtPreset({
		printWidth: 100,
		ignorePatterns: ['apps/web/types/db.ts', '**/package.json'],
	});

	assert.equal(config.printWidth, 100);
	assert.equal(config.useTabs, true);
	assert.deepEqual(config.sortTailwindcss, { functions: ['tv'] });
	assert.ok(config.ignorePatterns?.includes('**/package.json'));
	assert.ok(config.ignorePatterns?.includes('**/.adonisjs/**'));
	assert.ok(config.ignorePatterns?.includes('apps/web/types/db.ts'));
	assert.equal(config.ignorePatterns?.filter((pattern) => pattern === '**/package.json').length, 1);
});

await test('omits React and Vue plugins and rules unless enabled', () => {
	for (const config of [oxlintPreset(), oxlintPreset({ react: false, vue: false })]) {
		assert.equal(config.plugins?.includes('react'), false);
		assert.equal(config.plugins?.includes('jsx-a11y'), false);
		assert.equal(config.plugins?.includes('react-perf'), false);
		assert.equal(config.plugins?.includes('vue'), false);

		const ruleKeys = Object.keys(config.rules ?? {});

		assert.equal(ruleKeys.some(isFrameworkRule), false);
	}
});

await test('merges plugins, jsPlugins, and ignorePatterns on top of Cloudflare', () => {
	const config = oxlintPreset({
		ignorePatterns: ['generated/**'],
		react: true,
		vue: true,
	});

	assert.equal(config.options?.typeAware, true);
	assert.equal(config.options?.typeCheck, false);
	assert.ok(config.ignorePatterns?.includes('**/.adonisjs/**'));
	assert.ok(config.ignorePatterns?.includes('generated/**'));
	assert.ok(config.plugins?.includes('typescript'));
	assert.ok(config.plugins?.includes('oxc'));
	assert.ok(config.plugins?.includes('react'));
	assert.ok(config.plugins?.includes('jsx-a11y'));
	assert.ok(config.plugins?.includes('react-perf'));
	assert.ok(config.plugins?.includes('vue'));
	assert.ok(
		config.jsPlugins?.some(
			(plugin) =>
				typeof plugin === 'object' &&
				plugin.name === 'boringnode' &&
				plugin.specifier === '@boringnode/tooling/oxlint/plugin',
		),
	);
	assert.ok(config.jsPlugins?.some((plugin) => typeof plugin === 'object' && plugin.name === 'quality'));
});

await test('applies BoringNode rule overrides and framework toggles', () => {
	const config = oxlintPreset({
		react: true,
		vue: true,
		rules: { complexity: 'off' },
	});

	const rules = config.rules ?? {};

	assert.equal(rules.complexity, 'off');
	assert.equal(rules['@nkzw/no-instanceof'], 'off');
	assert.equal(rules['import-x/no-namespace'], 'off');
	assert.equal(rules['react/no-unescaped-entities'], 'off');
	assert.equal(rules['react/react-in-jsx-scope'], 'off');
	assert.equal(rules['react/rules-of-hooks'], 'error');
	assert.equal(rules['typescript/no-namespace'], 'off');
	assert.equal(rules['typescript/consistent-type-imports'], 'error');
	assert.equal(rules['boringnode/no-typescript-private'], 'error');
	assert.equal(rules['boringnode/statement-padding'], 'error');
	assert.equal(rules['import/newline-after-import'], 'error');
	assert.equal(rules['quality/no-array-filter-map'], 'error');
	assert.equal(rules['quality/no-known-value-widening'], 'off');
	assert.equal(rules['quality/no-object-parameters'], 'off');
	assert.deepEqual(rules['max-depth'], ['error', 3]);
	assert.equal(rules['no-else-return'], 'error');
	assert.equal(rules['no-nested-ternary'], 'error');

	// Restored OXLint correctness rules (silently disabled by `@nkzw/oxlint-config`).
	for (const ruleName of [
		'no-caller',
		'no-iterator',
		'no-unassigned-vars',
		'oxc/bad-array-method-on-arguments',
		'oxc/bad-match-all-arg',
		'oxc/erasing-op',
		'oxc/only-used-in-recursion',
		'promise/no-callback-in-promise',
		'promise/valid-params',
		'typescript/no-base-to-string',
		'typescript/no-meaningless-void-operator',
		'typescript/no-redundant-type-constituents',
		'typescript/no-this-alias',
		'typescript/no-useless-default-assignment',
		'unicorn/no-await-in-promise-methods',
		'unicorn/no-new-array',
		'unicorn/no-single-promise-in-promise-methods',
		'unicorn/no-thenable',
		'unicorn/no-useless-fallback-in-spread',
		'unicorn/no-useless-length-check',
		'unicorn/prefer-string-starts-ends-with',
		'react/forward-ref-uses-ref',
		'react/no-did-mount-set-state',
		'react/no-did-update-set-state',
		'react/no-this-in-sfc',
		'react/no-unsafe',
		'react/no-will-update-set-state',
		'react/void-use-memo',
		'jsx-a11y/alt-text',
		'jsx-a11y/anchor-has-content',
		'jsx-a11y/aria-role',
		'jsx-a11y/control-has-associated-label',
		'jsx-a11y/tabindex-no-positive',
		'vue/no-async-in-computed-properties',
		'vue/return-in-computed-property',
		'vue/valid-define-props',
	]) {
		assert.equal(rules[ruleName], 'error', `Expected ${ruleName} to be enabled at error`);
	}

	const overrides = config.overrides ?? [];
	const impliedEvalOverride = overrides.find((override) => override.rules?.['typescript/no-implied-eval'] === 'error');

	assert.equal(impliedEvalOverride?.rules?.['no-implied-eval'], 'off');
	assert.ok(impliedEvalOverride?.files.includes('**/*.{ts,tsx,mts,cts}'));

	const hasManualInjectOverride = overrides.some(
		(override) => override.rules?.['boringnode/no-manual-inject-instantiation'] === 'error',
	);

	assert.equal(hasManualInjectOverride, false);

	const disabledImpliedEval = oxlintPreset({
		rules: { 'typescript/no-implied-eval': 'off' },
	});
	const disabledImpliedEvalOverride = disabledImpliedEval.overrides?.find(
		(override) => override.rules?.['no-implied-eval'] === 'off',
	);

	assert.equal(disabledImpliedEvalOverride?.rules?.['typescript/no-implied-eval'], 'off');

	const withoutTypeAware = oxlintPreset({
		options: { typeAware: false },
	});
	const impliedEvalOverrideWithoutTypeAware = withoutTypeAware.overrides?.find(
		(override) => override.rules?.['no-implied-eval'] === 'off',
	);

	assert.equal(impliedEvalOverrideWithoutTypeAware, undefined);
});

await test('enables AdonisJS adjustments and JavaScript/TypeScript test overrides', () => {
	const config = oxlintPreset({ adonis: true });

	assert.equal(config.rules?.['typescript/consistent-type-imports'], 'off');
	assert.equal(config.rules?.['import/consistent-type-specifier-style'], 'off');

	const testOverride = config.overrides?.find(
		(override) => override.rules?.['boringnode/no-vacuous-assertions'] === 'error',
	);

	assert.equal(testOverride?.rules?.['boringnode/no-group-absence'], 'error');
	assert.equal(testOverride?.rules?.['boringnode/no-ioc-instanceof-only-test'], 'error');
	assert.ok(testOverride?.files.includes('**/*.{test,spec,integration,e2e}.{js,jsx,ts,tsx,mjs,mts,cjs,cts}'));
	assert.ok(testOverride?.files.includes('**/tests/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}'));
	assert.equal(
		testOverride?.files.some((glob) => glob.includes('scenario')),
		false,
	);

	const bootedOverride = config.overrides?.find(
		(override) => override.rules?.['boringnode/no-manual-inject-instantiation'] === 'error',
	);

	assert.deepEqual(bootedOverride?.files, [
		'**/tests/bootstrap.{js,ts,mjs,mts,cjs,cts}',
		'**/tests/functional/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
		'**/tests/browser/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}',
	]);
});

await test('runs restored correctness and test rules through oxlint', () => {
	const root = mkdtempSync(path.join(tmpdir(), 'boringnode-preset-oxlint-'));
	after(() => rmSync(root, { recursive: true, force: true }));

	mkdirSync(path.join(root, 'src'), { recursive: true });
	mkdirSync(path.join(root, 'tests/helpers'), { recursive: true });

	const presetModuleUrl = new URL('../src/oxlint.ts', import.meta.url).href;
	const pluginModuleUrl = new URL('../src/oxlint_plugin.ts', import.meta.url).href;

	writeFileSync(
		path.join(root, 'tsconfig.json'),
		JSON.stringify({
			compilerOptions: {
				jsx: 'react-jsx',
				module: 'ESNext',
				moduleResolution: 'bundler',
				strict: true,
				target: 'ESNext',
			},
			include: ['src/**/*', 'tests/**/*'],
		}),
	);

	writeFileSync(
		path.join(root, 'oxlint.config.mjs'),
		`import { boringnodePreset } from ${JSON.stringify(presetModuleUrl)};

const preset = boringnodePreset({ react: true, vue: true });

export default {
	...preset,
	jsPlugins: (preset.jsPlugins ?? []).map((plugin) =>
		typeof plugin === 'object' && plugin.name === 'boringnode'
			? { name: 'boringnode', specifier: ${JSON.stringify(pluginModuleUrl)} }
			: plugin,
	),
};
`,
	);

	writeFileSync(
		path.join(root, 'src/correctness.tsx'),
		`import { useMemo } from 'react';

export async function runAsync(task: Promise<number>) {
	const fn = 'alert(1)';
	setTimeout(fn, 10);

	return Promise.all([await task]);
}

export function Example() {
	let unassigned: string | undefined;
	const self = this;
	const match = 'abc'.matchAll(/a/);
	const memo = useMemo(() => {
		console.log(unassigned, self, match);
	}, []);

	return (
		<div>
			<a href="https://example.com" />
			<span>{String(memo)}</span>
		</div>
	);
}
`,
	);

	writeFileSync(
		path.join(root, 'src/Example.vue'),
		`<script lang="ts">
export default {
	computed: {
		broken() {
			const value = 1;
			console.log(value);
		},
	},
};
</script>
`,
	);

	writeFileSync(
		path.join(root, 'tests/helpers/assertions.ts'),
		`export function checkMissing(assert: { notIncludeMembers: (a: Array<string>, b: Array<string>) => void }) {
	assert.notIncludeMembers(['a'], ['b', 'c']);
}
`,
	);

	const repoRoot = path.resolve(import.meta.dirname, '..');
	const oxlintCli = path.resolve(path.dirname(require.resolve('oxlint/package.json')), 'bin/oxlint');
	const binDir = path.join(repoRoot, 'node_modules', '.bin');
	const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === 'path') ?? 'PATH';
	const result = spawnSync(
		process.execPath,
		[oxlintCli, '--format', 'json', '-c', path.join(root, 'oxlint.config.mjs'), root],
		{
			cwd: repoRoot,
			encoding: 'utf8',
			env: {
				...process.env,
				[pathKey]: [binDir, process.env[pathKey]].filter(Boolean).join(path.delimiter),
			},
		},
	);

	assert.equal(result.error, undefined, `Failed to spawn OXLint: ${String(result.error)}`);
	assert.equal(result.stderr, '', `Unexpected OXLint stderr: ${result.stderr}`);

	const codes = readDiagnosticCodes(result.stdout);

	for (const expectedCode of [
		'eslint(no-unassigned-vars)',
		'typescript(no-this-alias)',
		'typescript(no-implied-eval)',
		'oxc(bad-match-all-arg)',
		'unicorn(no-await-in-promise-methods)',
		'react(void-use-memo)',
		'jsx-a11y(anchor-has-content)',
		'vue(return-in-computed-property)',
		'boringnode(no-group-absence)',
	]) {
		assert.ok(codes.has(expectedCode), `Expected oxlint to report ${expectedCode}, got: ${[...codes].join(', ')}`);
	}

	assert.equal(
		codes.has('eslint(no-implied-eval)'),
		false,
		'Expected typescript(no-implied-eval) to replace eslint(no-implied-eval) in TS files',
	);
});

await test('exports all BoringNode OXLint rules', () => {
	assert.deepEqual(Object.keys(oxlintPlugin.rules ?? {}), [
		'max-logical-operands',
		'max-params',
		'no-await-in-call-arguments',
		'no-await-in-call-targets',
		'no-await-in-conditions',
		'no-constructor-defaults',
		'no-group-absence',
		'no-ioc-instanceof-only-test',
		'no-manual-inject-instantiation',
		'no-typescript-private',
		'no-vacuous-assertions',
		'statement-padding',
	]);
});
