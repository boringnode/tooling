import { defineConfig } from 'tsup';

export default defineConfig({
	clean: true,
	dts: true,
	entry: {
		anti_slop: './src/anti_slop/index.ts',
		oxfmt: './src/oxfmt.ts',
		oxlint: './src/oxlint.ts',
		oxlint_plugin: './src/oxlint_plugin.ts',
	},
	format: 'esm',
	outDir: './build',
	sourcemap: true,
	target: 'esnext',
});
