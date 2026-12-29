import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boringnodePreset as oxfmtPreset } from '../src/oxfmt.ts';
import { boringnodePreset as oxlintPreset } from '../src/oxlint.ts';
import oxlintPlugin from '../src/oxlint_plugin.ts';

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

await test('omits React plugins and rules unless react is enabled', () => {
	for (const config of [oxlintPreset(), oxlintPreset({ react: false })]) {
		assert.equal(config.plugins?.includes('react'), false);
		assert.equal(config.plugins?.includes('jsx-a11y'), false);
		assert.equal(config.plugins?.includes('react-perf'), false);

		const ruleKeys = Object.keys(config.rules ?? {});

		assert.equal(
			ruleKeys.some(
				(key) =>
					key.startsWith('react/') || key.startsWith('jsx-a11y/') || key === '@nkzw/require-use-effect-arguments',
			),
			false,
		);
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

	assert.equal(config.rules?.complexity, 'off');
	assert.equal(config.rules?.['@nkzw/no-instanceof'], 'off');
	assert.equal(config.rules?.['import-x/no-namespace'], 'off');
	assert.equal(config.rules?.['react/no-unescaped-entities'], 'off');
	assert.equal(config.rules?.['react/react-in-jsx-scope'], 'off');
	assert.equal(config.rules?.['react/rules-of-hooks'], 'error');
	assert.equal(config.rules?.['typescript/no-namespace'], 'off');
	assert.equal(config.rules?.['typescript/consistent-type-imports'], 'error');
	assert.equal(config.rules?.['boringnode/no-typescript-private'], 'error');
	assert.equal(config.rules?.['boringnode/statement-padding'], 'error');
	assert.equal(config.rules?.['import/newline-after-import'], 'error');
	assert.equal(config.rules?.['quality/no-array-filter-map'], 'error');
	assert.deepEqual(config.rules?.['max-depth'], ['error', 3]);
	assert.equal(config.rules?.['no-else-return'], 'error');
	assert.equal(config.rules?.['no-nested-ternary'], 'error');

	const hasManualInjectOverride = config.overrides?.some(
		(override) => override.rules?.['boringnode/no-manual-inject-instantiation'] === 'error',
	);

	assert.equal(hasManualInjectOverride, false);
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
	assert.ok(testOverride?.files.some((glob) => glob.includes('{js,jsx,ts,tsx,mjs,mts,cjs,cts}')));

	const bootedOverride = config.overrides?.find(
		(override) => override.rules?.['boringnode/no-manual-inject-instantiation'] === 'error',
	);

	assert.ok(bootedOverride?.files.includes('**/tests/functional/**/*.{js,jsx,ts,tsx,mjs,mts,cts,cjs}'));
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
