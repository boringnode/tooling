import { defineRule } from '@oxlint/plugins';
import { isTypeScriptWrapper } from './shared/typescript_wrapper.ts';
import type { ESTree } from '@oxlint/plugins';

/** `x?.`, `x!`, `x as T`, `x satisfies T` and `<T>x` keep the awaited value as the call target. */
function isCallTargetWrapper(node: ESTree.Node) {
	return node.type === 'ChainExpression' || isTypeScriptWrapper(node);
}

/** Rejects `(await x).method()` and `(await x)()`, also through `?.` and type assertions. */
export const noAwaitInCallTargetsRule = defineRule({
	meta: {
		type: 'suggestion',
		docs: { description: 'Store awaited results before calling them or their methods.' },
		messages: { extract: 'Store this awaited result in a variable before calling it or its methods.' },
	},
	createOnce(context) {
		return {
			AwaitExpression(node) {
				let child: ESTree.Node = node;
				let parent = child.parent;

				while ((parent.type === 'MemberExpression' && parent.object === child) || isCallTargetWrapper(parent)) {
					child = parent;
					parent = child.parent;
				}

				if ((parent.type === 'CallExpression' || parent.type === 'NewExpression') && parent.callee === child) {
					context.report({ node, messageId: 'extract' });
				}
			},
		};
	},
});
