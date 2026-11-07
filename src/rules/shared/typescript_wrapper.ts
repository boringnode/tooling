import type { ESTree } from '@oxlint/plugins';

type TypeScriptWrapper =
	| ESTree.TSNonNullExpression
	| ESTree.TSAsExpression
	| ESTree.TSSatisfiesExpression
	| ESTree.TSTypeAssertion;

/** TypeScript syntax that wraps an expression without changing its value. */
const TYPESCRIPT_WRAPPERS = new Set([
	'TSNonNullExpression',
	'TSAsExpression',
	'TSSatisfiesExpression',
	'TSTypeAssertion',
]);

/** Whether a node is `x!`, `x as T`, `x satisfies T` or `<T>x`. */
export function isTypeScriptWrapper(node: ESTree.Node): node is TypeScriptWrapper {
	return TYPESCRIPT_WRAPPERS.has(node.type);
}
