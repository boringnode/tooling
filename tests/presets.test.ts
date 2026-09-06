import assert from 'node:assert/strict';
import { test } from 'node:test';
import antiSlopPlugin from '../src/anti_slop/index.ts';
import { boringnodePreset as oxfmtPreset } from '../src/oxfmt.ts';
import { boringnodePreset as oxlintPreset } from '../src/oxlint.ts';
import oxlintPlugin from '../src/oxlint_plugin.ts';

test('creates the OXFmt preset and applies overrides', () => {
	const config = oxfmtPreset({ printWidth: 100 });

	assert.equal(config.printWidth, 100);
	assert.equal(config.useTabs, true);
	assert.deepEqual(config.sortTailwindcss, { functions: ['tv'] });
});

test('enables framework-specific OXLint presets on demand', () => {
	const config = oxlintPreset({
		react: true,
		vue: true,
		rules: { complexity: 'off' },
	});

	assert.deepEqual(config.plugins, ['typescript', 'react', 'jsx-a11y', 'react-perf', 'vue']);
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
	assert.equal(config.rules?.['prefer-const'], 'error');
	assert.equal(config.rules?.['typescript/consistent-type-imports'], undefined);
	assert.equal(config.rules?.['typescript/no-explicit-any'], 'error');
	assert.equal(config.rules?.['typescript/no-non-null-assertion'], 'error');
});

test('exports the anti-slop OXLint rules', () => {
	assert.deepEqual(Object.keys(antiSlopPlugin.rules ?? {}), [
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
		'require-safety-comment-for-type-assertion',
	]);
});

test('exports the BoringNode-specific OXLint rules', () => {
	assert.deepEqual(Object.keys(oxlintPlugin.rules ?? {}), [
		'blank-line-after-imports',
		'blank-line-before-if',
		'no-typescript-private',
	]);
});
