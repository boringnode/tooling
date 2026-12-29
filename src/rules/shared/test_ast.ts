import type { ESTree } from '@oxlint/plugins';

const PROMISE_CONSUMING_PARENTS = new Set([
	'AwaitExpression',
	'ReturnStatement',
	'ArrayExpression',
	'VariableDeclarator',
]);

const PROMISE_STOP_PARENTS = new Set([
	'ExpressionStatement',
	'UnaryExpression',
	'FunctionDeclaration',
	'FunctionExpression',
]);

const FUNCTION_NODES = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression']);

const BRANCHING_NODES = new Set([
	'ConditionalExpression',
	'DoWhileStatement',
	'ForInStatement',
	'ForOfStatement',
	'ForStatement',
	'IfStatement',
	'LogicalExpression',
	'SwitchStatement',
	'TryStatement',
	'WhileStatement',
]);

type VisitorKeys = Readonly<Record<string, ReadonlyArray<string> | undefined>>;

interface CollectCallsOptions {
	stopAtFunctions: boolean;
	skipBranches?: boolean;
}

export function calledMethodName(call: ESTree.CallExpression): string | null {
	if (call.callee.type === 'MemberExpression' && !call.callee.computed && call.callee.property.type === 'Identifier') {
		return call.callee.property.name;
	}

	return null;
}

export function assertMethodName(node: ESTree.CallExpression): string | null {
	if (node.callee.type !== 'MemberExpression' || node.callee.computed || node.callee.property.type !== 'Identifier') {
		return null;
	}

	const object = node.callee.object;

	const isAssertObject =
		(object.type === 'Identifier' && object.name === 'assert') ||
		(object.type === 'MemberExpression' &&
			!object.computed &&
			object.property.type === 'Identifier' &&
			object.property.name === 'assert');

	return isAssertObject ? node.callee.property.name : null;
}

/**
 * Whether an async assertion's promise is awaited, returned (including concise arrow bodies),
 * or stored in a binding/array for later consumption (for example `Promise.all([...])`).
 */
export function isPromiseConsumed(node: ESTree.CallExpression): boolean {
	let child: ESTree.Node = node;
	let parent: ESTree.Node | null = node.parent;

	while (parent) {
		if (PROMISE_CONSUMING_PARENTS.has(parent.type)) {
			return true;
		}

		if (parent.type === 'ArrowFunctionExpression') {
			return parent.body === child;
		}

		if (PROMISE_STOP_PARENTS.has(parent.type)) {
			return false;
		}

		child = parent;
		parent = parent.parent;
	}

	return false;
}

function isAstNode(value: unknown): value is ESTree.Node {
	return typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string';
}

function visitChildValue(value: unknown, visit: (child: ESTree.Node) => void) {
	if (Array.isArray(value)) {
		for (const item of value) {
			if (isAstNode(item)) {
				visit(item);
			}
		}

		return;
	}

	if (isAstNode(value)) {
		visit(value);
	}
}

function visitNodeChildren(node: ESTree.Node, visitorKeys: VisitorKeys, visit: (child: ESTree.Node) => void) {
	const keys = visitorKeys[node.type];

	if (!keys) {
		return;
	}

	const allowedKeys = new Set(keys);

	for (const [key, value] of Object.entries(node)) {
		if (allowedKeys.has(key)) {
			visitChildValue(value, visit);
		}
	}
}

export function collectCallsInStatement(
	root: ESTree.Node | null | undefined,
	visitorKeys: VisitorKeys,
	options: CollectCallsOptions,
): Array<ESTree.CallExpression> {
	const calls: Array<ESTree.CallExpression> = [];

	const visit = (node: ESTree.Node, isRoot: boolean) => {
		if (!isRoot && options.stopAtFunctions && FUNCTION_NODES.has(node.type)) {
			return;
		}

		if (options.skipBranches && BRANCHING_NODES.has(node.type)) {
			return;
		}

		if (node.type === 'CallExpression') {
			calls.push(node);
		}

		visitNodeChildren(node, visitorKeys, (child) => visit(child, false));
	};

	if (root) {
		visit(root, true);
	}

	return calls;
}
