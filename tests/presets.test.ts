import assert from 'node:assert/strict';
import { test } from 'node:test';
import antiSlopPlugin from '../src/anti_slop/index.ts';
import { boringnodePreset as oxfmtPreset } from '../src/oxfmt.ts';
import { boringnodePreset as oxlintPreset } from '../src/oxlint.ts';
import oxlintPlugin from '../src/oxlint_plugin.ts';

test('creates the OXFmt preset, applies overrides, and merges ignorePatterns', () => {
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

test('enables framework-specific OXLint presets on demand', () => {
	const config = oxlintPreset({
		react: true,
		vue: true,
		rules: { complexity: 'off' },
	});

	assert.deepEqual(config.plugins, ['typescript', 'oxc', 'react', 'jsx-a11y', 'react-perf', 'vue']);
	assert.deepEqual(config.jsPlugins, [
		{ name: 'boringnode', specifier: '@boringnode/tooling/oxlint/plugin' },
		{ name: 'anti-slop', specifier: '@boringnode/tooling/oxlint/anti-slop' },
	]);
	assert.equal(config.rules?.complexity, 'off');
	assert.equal(config.rules?.['react/react-in-jsx-scope'], 'off');
	assert.equal(config.rules?.['typescript/no-namespace'], 'off');
	assert.equal(config.rules?.['boringnode/no-typescript-private'], 'error');
	assert.deepEqual(config.rules?.eqeqeq, ['error', 'always']);
	assert.deepEqual(config.rules?.['max-depth'], ['error', 3]);
	assert.equal(config.rules?.['no-else-return'], 'error');
	assert.equal(config.rules?.['no-nested-ternary'], 'error');
	assert.equal(config.rules?.['oxc/no-accumulating-spread'], 'error');
	assert.equal(config.rules?.['prefer-const'], 'error');
	assert.equal(config.rules?.['typescript/consistent-type-imports'], undefined);
	assert.equal(config.rules?.['typescript/no-explicit-any'], 'error');
	assert.equal(config.rules?.['typescript/no-non-null-assertion'], 'error');
});

test('exports the anti-slop OXLint rules', () => {
	assert.deepEqual(Object.keys(antiSlopPlugin.rules ?? {}), [
		'no-array-filter-map',
		'no-reduce-accumulator-copy',
		'no-chained-type-assertions',
		'no-conditional-empty-object-spread',
		'no-known-value-widening',
		'no-module-mocking',
		'no-object-parameters',
		'no-reflect-apply',
		'no-reflect-get',
		'no-runtime-typeof',
		'no-unsafe-dictionary-type',
		'no-shape-in-symbol-names',
		'no-unknown-parameters',
		'no-unknown-returns',
		'no-unknown-type-aliases',
		'no-widen-then-assert',
		'require-readable-spacing',
		'require-safety-comment-for-type-assertion',
	]);
});

test('exports the BoringNode-specific OXLint rules', () => {
	assert.deepEqual(Object.keys(oxlintPlugin.rules ?? {}), [
		'blank-line-after-imports',
		'max-logical-operands',
		'max-params',
		'no-await-in-call-arguments',
		'no-await-in-call-targets',
		'no-await-in-conditions',
		'no-constructor-defaults',
		'no-typescript-private',
	]);
});
