import { test } from 'node:test';
import { RuleTester } from 'eslint';
import oxlintPlugin from '../src/oxlint_plugin.ts';
import type { Rule } from 'eslint';

const tester = new RuleTester();

const rules = oxlintPlugin.rules;

if (!rules) {
	throw new Error('Expected boringnode OXLint plugin to export rules.');
}

function getRule(name: string): Rule.RuleModule {
	const rule = rules[name];

	if (!rule) {
		throw new Error(`Missing rule ${name} in boringnode OXLint plugin.`);
	}

	const adapted = {
		...rule,
		meta: rule.meta
			? {
					...rule.meta,
					fixable: rule.meta.fixable ?? undefined,
				}
			: undefined,
	};

	// `@oxlint/plugins` still types ESLint 8/9 legacy methods on `Context` that ESLint 10 removed
	// from `RuleContext`, though `eslintCompatPlugin` rules run directly under ESLint 10's RuleTester.
	// oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion
	return adapted as unknown as Rule.RuleModule;
}

await test('statement-padding enforces blank lines around control flow and keeps comments attached', () => {
	tester.run('statement-padding', getRule('statement-padding'), {
		valid: [
			'function check(a, b) {\n\tconst x = a;\n\tconst y = b;\n\n\tif (x > y) {\n\t\treturn x;\n\t}\n\n\treturn y;\n}\n',
		],
		invalid: [
			{
				code: 'function check(a) {\n\tconst x = a;\n\t// check\n\tif (x > 0) {\n\t\treturn x;\n\t}\n\treturn 0;\n}\n',
				output:
					'function check(a) {\n\tconst x = a;\n\n\t// check\n\tif (x > 0) {\n\t\treturn x;\n\t}\n\n\treturn 0;\n}\n',
				errors: [{ messageId: 'missing' }, { messageId: 'missing' }],
			},
			{
				code: 'function check(a) {\n\tconst x = a; /* note\n\t * about x */ return x;\n}\n',
				output: 'function check(a) {\n\tconst x = a; /* note\n\t * about x */\n\nreturn x;\n}\n',
				errors: [{ messageId: 'missing' }],
			},
			{
				code: 'function check(a) {\n\tconst x = a; /* line1\n\n\t * line2 */ return x;\n}\n',
				output: 'function check(a) {\n\tconst x = a; /* line1\n\n\t * line2 */\n\nreturn x;\n}\n',
				errors: [{ messageId: 'missing' }],
			},
		],
	});
});
