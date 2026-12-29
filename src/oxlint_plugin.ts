import { eslintCompatPlugin } from '@oxlint/plugins';
import { maxLogicalOperandsRule } from './rules/max_logical_operands.ts';
import { maxParamsRule } from './rules/max_params.ts';
import { noAwaitInCallArgumentsRule } from './rules/no_await_in_call_arguments.ts';
import { noAwaitInCallTargetsRule } from './rules/no_await_in_call_targets.ts';
import { noAwaitInConditionsRule } from './rules/no_await_in_conditions.ts';
import { noConstructorDefaultsRule } from './rules/no_constructor_defaults.ts';
import { noGroupAbsenceRule } from './rules/no_group_absence.ts';
import { noIocInstanceofOnlyTestRule } from './rules/no_ioc_instanceof_only_test.ts';
import { noManualInjectInstantiationRule } from './rules/no_manual_inject_instantiation.ts';
import { noTypescriptPrivateRule } from './rules/no_typescript_private.ts';
import { noVacuousAssertionsRule } from './rules/no_vacuous_assertions.ts';
import { statementPaddingRule } from './rules/statement_padding.ts';

export default eslintCompatPlugin({
	meta: { name: 'boringnode' },
	rules: {
		'max-logical-operands': maxLogicalOperandsRule,
		'max-params': maxParamsRule,
		'no-await-in-call-arguments': noAwaitInCallArgumentsRule,
		'no-await-in-call-targets': noAwaitInCallTargetsRule,
		'no-await-in-conditions': noAwaitInConditionsRule,
		'no-constructor-defaults': noConstructorDefaultsRule,
		'no-group-absence': noGroupAbsenceRule,
		'no-ioc-instanceof-only-test': noIocInstanceofOnlyTestRule,
		'no-manual-inject-instantiation': noManualInjectInstantiationRule,
		'no-typescript-private': noTypescriptPrivateRule,
		'no-vacuous-assertions': noVacuousAssertionsRule,
		'statement-padding': statementPaddingRule,
	},
});
