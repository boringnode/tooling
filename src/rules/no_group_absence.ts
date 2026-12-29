import { defineRule } from '@oxlint/plugins';

// `notIncludeMembers` and its deep and ordered forms pass as soon as one member of the list is missing.
const GROUP_ABSENCE = /^notInclude(?:Deep)?(?:Ordered)?Members$/u;

export const noGroupAbsenceRule = defineRule({
	meta: {
		type: 'problem',
		docs: { description: 'Assert each absence on its own instead of the absence of a group.' },
		messages: {
			each: [
				'`{{name}}` passes as soon as one member of the list is missing, so the others may all be present.',
				'Assert each absence on its own with `assert.notInclude(list, member)`.',
			].join(' '),
		},
	},
	createOnce(context) {
		return {
			CallExpression(node) {
				const callee = node.callee;

				if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
					return;
				}

				if (GROUP_ABSENCE.test(callee.property.name)) {
					context.report({ node: callee.property, messageId: 'each', data: { name: callee.property.name } });
				}
			},
		};
	},
});
