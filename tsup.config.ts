import { defineConfig } from 'tsup';

export default defineConfig({
	clean: true,
	dts: true,
	entry: {
		oxfmt: './src/oxfmt.ts',
		oxlint: './src/oxlint.ts',
		oxlint_plugin: './src/oxlint_plugin.ts',
	},
	format: 'esm',
	outDir: './build',
	sourcemap: true,
	target: 'esnext',
});
