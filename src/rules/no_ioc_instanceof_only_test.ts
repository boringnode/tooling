import { defineRule } from '@oxlint/plugins';
import { assertMethodName, calledMethodName, collectCallsInStatement } from './shared/test_ast.ts';
import type { ESTree } from '@oxlint/plugins';

function isContainerMakeCall(call: ESTree.CallExpression): boolean {
	if (calledMethodName(call) !== 'make' || call.callee.type !== 'MemberExpression') {
		return false;
	}

	const receiver = call.callee.object;

	return (
		receiver.type === 'MemberExpression' &&
		!receiver.computed &&
		receiver.property.type === 'Identifier' &&
		receiver.property.name === 'container'
	);
}

function findTestCallback(call: ESTree.CallExpression): ESTree.ArrowFunctionExpression | ESTree.Function | undefined {
	for (const argument of call.arguments) {
		if (argument.type === 'ArrowFunctionExpression' || argument.type === 'FunctionExpression') {
			return argument;
		}
	}

	return undefined;
}

/** Rejects tests that only resolve a binding from the AdonisJS IoC container and assert `assert.instanceOf`. */
export const noIocInstanceofOnlyTestRule = defineRule({
	meta: {
		type: 'problem',
		docs: {
			description: 'Disallow tests that only resolve a service from the IoC container and assert `assert.instanceOf`.',
		},
		messages: {
			onlyInstanceOf:
				'This test only resolves a binding from the container and checks `assert.instanceOf`; exercise behavior on the resolved service or delete the test.',
		},
	},
	createOnce(context) {
		return {
			CallExpression(node) {
				if (node.callee.type !== 'Identifier' || node.callee.name !== 'test') {
					return;
				}

				const callback = findTestCallback(node);

				if (!callback?.body || callback.body.type !== 'BlockStatement') {
					return;
				}

				const calls = collectCallsInStatement(callback.body, context.sourceCode.visitorKeys, {
					stopAtFunctions: false,
				});
				const containerMakes = calls.filter(isContainerMakeCall);

				if (containerMakes.length === 0) {
					return;
				}

				const assertCalls = calls
					.map((call) => ({ call, method: assertMethodName(call) }))
					.filter((item): item is { call: ESTree.CallExpression; method: string } => item.method !== null);

				if (assertCalls.length === 0 || !assertCalls.every((item) => item.method === 'instanceOf')) {
					return;
				}

				// If the test only runs container.make(...) and assert.instanceOf(...), nothing else is exercised.
				const otherCalls = calls.filter((call) => !isContainerMakeCall(call) && assertMethodName(call) === null);

				if (otherCalls.length === 0) {
					context.report({ node, messageId: 'onlyInstanceOf' });
				}
			},
		};
	},
});
