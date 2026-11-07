import { boringnodePreset } from './src/oxlint.ts';
import type { OxlintConfig } from 'oxlint';

const preset = boringnodePreset();

const config: OxlintConfig = {
	...preset,
	ignorePatterns: [...(preset.ignorePatterns ?? []), 'src/anti_slop/**'],
	jsPlugins: [
		{ name: 'boringnode', specifier: './src/oxlint_plugin.ts' },
		{ name: 'anti-slop', specifier: './src/anti_slop/index.ts' },
	],
};

export default config;
