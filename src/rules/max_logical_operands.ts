import { defineRule } from '@oxlint/plugins';
import { isTypeScriptWrapper } from './shared/typescript_wrapper.ts';
import type { ESTree } from '@oxlint/plugins';

const MAX_LOGICAL_OPERANDS = 3;

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

const FUNCTION_NAMERS = new Set([
	'VariableDeclarator',
	'Property',
	'PropertyDefinition',
	'MethodDefinition',
	'TSAbstractMethodDefinition',
]);

function isBooleanLogic(node: ESTree.Node): node is ESTree.LogicalExpression {
	return node.type === 'LogicalExpression' && node.operator !== '??';
}

/** An element rendered by `condition && <Element />` is not part of the condition. */
function countLogicalOperands(node: ESTree.Expression): number {
	if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
		return 0;
	}

	if (!isBooleanLogic(node)) {
		return 1;
	}

	return countLogicalOperands(node.left) + countLogicalOperands(node.right);
}

/** A function declared with a name, or bound to a variable, a property or a method. */
function isNamedFunction(node: ESTree.Node | null) {
	if (node?.type === 'FunctionDeclaration') {
		return node.id !== null;
	}

	const isFunctionValue = node?.type === 'FunctionExpression' || node?.type === 'ArrowFunctionExpression';

	return isFunctionValue && FUNCTION_NAMERS.has(node.parent.type);
}

function enclosingFunction(node: ESTree.Node) {
	let parent = node.parent;

	while (parent && !FUNCTIONS.has(parent.type)) {
		parent = parent.parent;
	}

	return parent;
}

/**
 * The chain is the complete value of a name: a variable, a property, or the result of a named function. A type
 * assertion around it keeps that name.
 */
function hasName(node: ESTree.LogicalExpression) {
	let value: ESTree.Node = node;
	let parent = node.parent;

	while (isTypeScriptWrapper(parent)) {
		value = parent;
		parent = value.parent;
	}

	switch (parent.type) {
		case 'VariableDeclarator':
			return parent.init === value && parent.id.type === 'Identifier';
		case 'Property':
		case 'PropertyDefinition':
			return parent.value === value && !parent.computed;
		case 'ArrowFunctionExpression':
			return parent.body === value && isNamedFunction(parent);
		case 'ReturnStatement':
			return isNamedFunction(enclosingFunction(parent));
		default:
			return false;
	}
}

/**
 * Asks to name an inline `&&`/`||` chain of more than three operands. `??` does not count, and a chain that is the
 * complete value of a variable, property or named function is accepted.
 */
export const maxLogicalOperandsRule = defineRule({
	meta: {
		type: 'suggestion',
		docs: { description: 'Name `&&` and `||` chains of more than three operands.' },
		messages: {
			tooMany: [
				'This condition chains {{count}} operands; the maximum inline is 3.',
				'Name what it means: move the complete condition into a `const` or a method',
				'whose name states the domain concept, such as `const changeAlreadyScheduled = ...` or `#canRetryDeletion()`.',
				'Do not split it into several `if` statements with the same outcome,',
				'and do not name its parts after their operands.',
			].join(' '),
		},
	},
	createOnce(context) {
		return {
			LogicalExpression(node) {
				if (!isBooleanLogic(node) || isBooleanLogic(node.parent) || hasName(node)) {
					return;
				}

				const count = countLogicalOperands(node);

				if (count > MAX_LOGICAL_OPERANDS) {
					context.report({ node, messageId: 'tooMany', data: { count } });
				}
			},
		};
	},
});
