import { eslintCompatPlugin } from '@oxlint/plugins';
import { blankLineAfterImportsRule } from './rules/blank_line_after_imports.ts';
import { maxLogicalOperandsRule } from './rules/max_logical_operands.ts';
import { maxParamsRule } from './rules/max_params.ts';
import { noAwaitInCallArgumentsRule } from './rules/no_await_in_call_arguments.ts';
import { noAwaitInCallTargetsRule } from './rules/no_await_in_call_targets.ts';
import { noAwaitInConditionsRule } from './rules/no_await_in_conditions.ts';
import { noConstructorDefaultsRule } from './rules/no_constructor_defaults.ts';
import { noTypescriptPrivateRule } from './rules/no_typescript_private.ts';

export default eslintCompatPlugin({
	meta: { name: 'boringnode' },
	rules: {
		'blank-line-after-imports': blankLineAfterImportsRule,
		'max-logical-operands': maxLogicalOperandsRule,
		'max-params': maxParamsRule,
		'no-await-in-call-arguments': noAwaitInCallArgumentsRule,
		'no-await-in-call-targets': noAwaitInCallTargetsRule,
		'no-await-in-conditions': noAwaitInConditionsRule,
		'no-constructor-defaults': noConstructorDefaultsRule,
		'no-typescript-private': noTypescriptPrivateRule,
	},
});
