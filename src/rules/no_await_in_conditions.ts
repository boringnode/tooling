import { defineRule } from '@oxlint/plugins';
import type { ESTree } from '@oxlint/plugins';

type Conditional =
	| ESTree.IfStatement
	| ESTree.WhileStatement
	| ESTree.DoWhileStatement
	| ESTree.ForStatement
	| ESTree.ConditionalExpression;

const CONDITIONALS = new Set([
	'IfStatement',
	'WhileStatement',
	'DoWhileStatement',
	'ForStatement',
	'ConditionalExpression',
]);

function isConditional(node: ESTree.Node): node is Conditional {
	return CONDITIONALS.has(node.type);
}

/** Rejects an `await` in the test of an `if`, a loop or a ternary. Branches and loop bodies may still await. */
export const noAwaitInConditionsRule = defineRule({
	meta: {
		type: 'suggestion',
		docs: { description: 'Store awaited results before testing them in control-flow conditions.' },
		messages: { extract: 'Store this awaited result in a variable before using it in a condition.' },
	},
	createOnce(context) {
		return {
			AwaitExpression(node) {
				let child: ESTree.Node = node;
				let parent: ESTree.Node | null = child.parent;

				while (parent) {
					if (
						parent.type === 'ArrowFunctionExpression' ||
						parent.type === 'FunctionExpression' ||
						parent.type === 'FunctionDeclaration'
					) {
						return;
					}

					if (isConditional(parent) && parent.test === child) {
						context.report({ node, messageId: 'extract' });

						return;
					}

					child = parent;
					parent = child.parent;
				}
			},
		};
	},
});
