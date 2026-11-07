import { defineRule } from '@oxlint/plugins';
import { isTypeScriptWrapper } from './shared/typescript_wrapper.ts';
import type { ESTree } from '@oxlint/plugins';

const EMPTY_CONTAINERS = new Set(['Array', 'Map', 'Set']);

/** Whether a default value builds or captures a collaborator: an instance, a global, or a function. */
function buildsDependency(value: ESTree.Node): boolean {
	if (isTypeScriptWrapper(value)) {
		return buildsDependency(value.expression);
	}

	if (value.type === 'NewExpression') {
		const emptyContainer =
			value.arguments.length === 0 && value.callee.type === 'Identifier' && EMPTY_CONTAINERS.has(value.callee.name);

		return !emptyContainer;
	}

	if (value.type === 'MemberExpression') {
		return value.object.type === 'Identifier' && value.object.name === 'globalThis';
	}

	return value.type === 'ArrowFunctionExpression' || value.type === 'FunctionExpression';
}

/**
 * A constructor receives its collaborators from its caller: a default such as `scheduler = new RuntimeScheduler()`
 * builds one that the container and the tests never see.
 */
export const noConstructorDefaultsRule = defineRule({
	meta: {
		type: 'problem',
		docs: { description: 'Forbid constructor parameters whose default value builds or captures a dependency.' },
		messages: {
			injected:
				'Inject this dependency instead of building it in a default value: `new`, `globalThis` and functions are refused.',
		},
	},
	createOnce(context) {
		return {
			MethodDefinition(node) {
				if (node.kind !== 'constructor') {
					return;
				}

				for (const parameter of node.value.params) {
					const declared = parameter.type === 'TSParameterProperty' ? parameter.parameter : parameter;

					if (declared.type === 'AssignmentPattern' && buildsDependency(declared.right)) {
						context.report({ node: declared, messageId: 'injected' });
					}
				}
			},
		};
	},
});
