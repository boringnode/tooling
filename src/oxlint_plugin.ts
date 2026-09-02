import { eslintCompatPlugin } from '@oxlint/plugins';
import { blankLineAfterImportsRule } from './rules/blank_line_after_imports.ts';
import { blankLineBeforeIfRule } from './rules/blank_line_before_if.ts';
import { noTypescriptPrivateRule } from './rules/no_typescript_private.ts';

export default eslintCompatPlugin({
	meta: { name: 'boringnode' },
	rules: {
		'blank-line-after-imports': blankLineAfterImportsRule,
		'blank-line-before-if': blankLineBeforeIfRule,
		'no-typescript-private': noTypescriptPrivateRule,
	},
});
