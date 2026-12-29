import { defineRule } from '@oxlint/plugins';
import type { ESTree } from '@oxlint/plugins';

const PADDED_NEXT_STATEMENTS = new Set([
	'IfStatement',
	'ReturnStatement',
	'ThrowStatement',
	'SwitchStatement',
	'ForStatement',
	'ForInStatement',
	'ForOfStatement',
]);

function splitGapComments(previous: ESTree.Statement | ESTree.ModuleDeclaration, comments: Array<ESTree.Comment>) {
	let trailingEndLine = previous.loc.end.line;
	let afterPreviousEnd = previous.range[1];
	let leadingComment: ESTree.Comment | undefined;

	for (const comment of comments) {
		if (comment.range[0] < previous.range[1]) {
			continue;
		}

		if (comment.loc.start.line <= trailingEndLine) {
			trailingEndLine = Math.max(trailingEndLine, comment.loc.end.line);
			afterPreviousEnd = comment.range[1];
			continue;
		}

		leadingComment = comment;
		break;
	}

	return { afterPreviousEnd, leadingComment };
}

/** Separate control-flow statements from sibling statements while keeping leading comments attached. */
export const statementPaddingRule = defineRule({
	meta: {
		type: 'layout',
		fixable: 'whitespace',
		docs: {
			description: 'Require a blank line before control-flow statements and after if statements.',
		},
		schema: [],
		messages: {
			missing: 'Add a blank line before control-flow statements and after if statements.',
		},
	},
	createOnce(context) {
		const checkStatements = (statements: Array<ESTree.Statement | ESTree.ModuleDeclaration>) => {
			for (let index = 1; index < statements.length; index++) {
				const previous = statements[index - 1];
				const next = statements[index];

				if (previous.type !== 'IfStatement' && !PADDED_NEXT_STATEMENTS.has(next.type)) {
					continue;
				}

				const { afterPreviousEnd, leadingComment } = splitGapComments(
					previous,
					context.sourceCode.getCommentsBefore(next),
				);
				const anchor = leadingComment ?? next;
				const gap = context.sourceCode.text.slice(afterPreviousEnd, anchor.range[0]);

				if (/\r?\n[\t ]*\r?\n/u.test(gap)) {
					continue;
				}

				context.report({
					node: next,
					messageId: 'missing',
					fix(fixer) {
						const newline = context.sourceCode.text.includes('\r\n') ? '\r\n' : '\n';
						const lastNewline = gap.lastIndexOf('\n');

						if (lastNewline === -1) {
							return fixer.replaceTextRange([afterPreviousEnd, anchor.range[0]], newline.repeat(2));
						}

						const insertOffset = afterPreviousEnd + lastNewline + 1;

						return fixer.insertTextBeforeRange([insertOffset, insertOffset], newline);
					},
				});
			}
		};

		return {
			Program: (node) => checkStatements(node.body),
			BlockStatement: (node) => checkStatements(node.body),
			SwitchCase: (node) => checkStatements(node.consequent),
		};
	},
});
