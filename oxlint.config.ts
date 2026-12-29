import { boringnodePreset } from './src/oxlint.ts';
import type { OxlintConfig } from 'oxlint';

const preset = boringnodePreset();

const config: OxlintConfig = {
	...preset,
	jsPlugins: (preset.jsPlugins ?? []).map((plugin) =>
		typeof plugin === 'object' && plugin.name === 'boringnode'
			? { name: 'boringnode', specifier: './src/oxlint_plugin.ts' }
			: plugin,
	),
};

export default config;
