import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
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

await test('no-group-absence rejects notIncludeMembers and its variants', () => {
	tester.run('no-group-absence', getRule('no-group-absence'), {
		valid: [
			'assert.notInclude(tools, "a");',
			'assert.includeMembers(tools, ["a", "b"]);',
			'assert.notSameMembers(actual, expected);',
		],
		invalid: [
			'assert.notIncludeMembers(tools, ["a", "b"]);',
			'this.assert.notIncludeDeepMembers(rows, [{ id: 1 }]);',
			'assert.notIncludeOrderedMembers(events, ["stop", "start"]);',
			'assert.notIncludeDeepOrderedMembers(events, [{ name: "stop" }]);',
		].map((code) => ({ code, output: null, errors: [{ messageId: 'each' }] })),
	});
});

await test('no-vacuous-assertions rejects vacuous test checks', () => {
	tester.run('no-vacuous-assertions', getRule('no-vacuous-assertions'), {
		valid: [
			'assert.isNotEmpty(rows); assert.isTrue(rows.every((row) => row.ok));',
			'assert.lengthOf(rows, 2); assert.isTrue(rows.every((row) => row.ok));',
			'assert.isAbove(rows.length, 0); assert.isTrue(rows.every((row) => row.ok));',
			'assert.ok(rows.length > 0); assert.isTrue(rows.every((row) => row.ok));',
			'assert.ok(rows.length !== 0); assert.isTrue(rows.every((row) => row.ok));',
			'assert.isTrue([1, 2].every((value) => value > 0));',
			'assert.equal(actual, expected);',
			'assert.equal(hash("a"), hash("a"));',
			'assert.strictEqual(queue.shift(), queue.shift());',
			'assert.deepEqual(new Point(1, 2), new Point(1, 2));',
			'try { run(); assert.fail("expected throw"); } catch (error) { assert.equal(error.message, "boom"); }',
			'assert.plan(1); try { run(); } catch (error) { assert.equal(error.message, "boom"); }',
			'function check() { try { run(); } catch (error) { assert.equal(error.message, "boom"); return; } assert.fail("expected throw"); }',
			'async function check() { await assert.rejects(() => run()); }',
			'test("rejects", () => assert.rejects(() => run()));',
			'test("doesNotReject", () => assert.doesNotReject(() => run()));',
		],
		invalid: [
			{
				code: 'assert.isTrue(rows.every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.lengthOf(rows, 0); assert.isTrue(rows.every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.strictEqual(rows.length, 0); assert.strictEqual(rows.every((row) => row.ok), true);',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.isAtLeast(rows.length, 0); assert.isTrue(rows.every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.ok(rows.length >= 0); assert.isTrue(rows.every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.ok(rows.length !== 5); assert.isTrue(rows.every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'if (flag) { assert.isNotEmpty(rows); } assert.isTrue(rows.every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.isTrue(rows.every((row) => row.ok)); assert.isNotEmpty(rows);',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.isTrue([].every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.isTrue([...rows].every((row) => row.ok));',
				errors: [{ messageId: 'vacuousEvery' }],
			},
			{
				code: 'assert.equal(value, value);',
				errors: [{ messageId: 'selfComparison' }],
			},
			{
				code: 'assert.isTrue(true);',
				errors: [{ messageId: 'literalBoolean' }],
			},
			{
				code: 'try { run(); } catch (error) { assert.equal(error.message, "boom"); }',
				errors: [{ messageId: 'tryWithoutFail' }],
			},
			{
				code: 'try { run(); } catch (error) { if (!(error instanceof Error)) throw error; assert.equal(error.message, "boom"); }',
				errors: [{ messageId: 'tryWithoutFail' }],
			},
			{
				code: 'async function check() { assert.rejects(() => run()); }',
				errors: [{ messageId: 'unawaitedAsyncAssert' }],
			},
		],
	});
});

await test('no-ioc-instanceof-only-test rejects tests that only check container.make with instanceOf', () => {
	tester.run('no-ioc-instanceof-only-test', getRule('no-ioc-instanceof-only-test'), {
		valid: [
			`test('exercises the resolved service', async ({ assert }) => {
				const service = await app.container.make(MyPort);
				const result = await service.run();
				assert.equal(result.ok, true);
			});`,
			`test('exercises service inside computed property key', async ({ assert }) => {
				const service = await app.container.make(MyPort);
				const record = { [service.run()]: true };
				assert.instanceOf(service, ConcreteService);
			});`,
			`test('exercises service inside tagged template', async ({ assert }) => {
				const service = await app.container.make(MyPort);
				const out = tag\`\${service.run()}\`;
				assert.instanceOf(service, ConcreteService);
			});`,
			`test('checks error class without container', ({ assert }) => {
				assert.instanceOf(caught, CustomError);
			});`,
		],
		invalid: [
			{
				code: `test('only checks instanceOf', async ({ assert }) => {
					const service = await app.container.make(MyPort);
					assert.instanceOf(service, ConcreteService);
				});`,
				errors: [{ messageId: 'onlyInstanceOf' }],
			},
		],
	});
});

await test('no-manual-inject-instantiation resolves relative and nearest package.json subpath imports', () => {
	const root = mkdtempSync(path.join(tmpdir(), 'boringnode-inject-rule-'));
	mkdirSync(path.join(root, 'app/services'), { recursive: true });
	mkdirSync(path.join(root, 'tests/functional'), { recursive: true });

	writeFileSync(
		path.join(root, 'package.json'),
		JSON.stringify({
			name: 'sample-adonis-app',
			imports: {
				'#*': './*.js',
				'#services/*': './app/services/*.js',
			},
		}),
	);

	writeFileSync(
		path.join(root, 'app/services/mailer.ts'),
		`import { inject } from '@adonisjs/core';

@inject()
export class MailerService {
	constructor(private readonly transport: object) {}
}

export class PlainHelper {}
`,
	);

	writeFileSync(
		path.join(root, 'app/services/manual_injections.ts'),
		`export class ManualService {
	static containerInjections = { _constructor: { dependencies: [] } };
}
`,
	);

	writeFileSync(
		path.join(root, 'app/services/controller.ts'),
		`import { inject } from '@adonisjs/core';

export class UsersController {
	@inject()
	handle(service: object) {
		return service;
	}
}

export class UnrelatedHelper {}

@inject() export class InlineInjectedService {}
`,
	);

	after(() => rmSync(root, { recursive: true, force: true }));

	const testFilename = path.join(root, 'tests/functional/mailer.spec.ts');

	tester.run('no-manual-inject-instantiation', getRule('no-manual-inject-instantiation'), {
		valid: [
			{
				code: "import { PlainHelper } from '../../app/services/mailer'; new PlainHelper();",
				filename: testFilename,
			},
			{
				code: "import { MailerService } from '#services/mailer'; app.container.make(MailerService);",
				filename: testFilename,
			},
			{
				code: "import { MailerService } from '#services/mailer'; function run(MailerService) { return new MailerService(); }",
				filename: testFilename,
			},
			{
				code: "import { MailerService } from '#services/mailer'; switch (kind) { case 1: const MailerService = Local; new MailerService(); break; }",
				filename: testFilename,
			},
			{
				code: "import { MailerService } from '#services/mailer'; function run() { if (cond) { var MailerService = Local; } return new MailerService(); }",
				filename: testFilename,
			},
			{
				code: "import { UnrelatedHelper } from '#app/services/controller'; new UnrelatedHelper();",
				filename: testFilename,
			},
		],
		invalid: [
			{
				code: "import { MailerService } from '../../app/services/mailer'; new MailerService({});",
				filename: testFilename,
				errors: [{ messageId: 'resolve', data: { name: 'MailerService' } }],
			},
			{
				code: "import { MailerService } from '#services/mailer'; new MailerService({});",
				filename: testFilename,
				errors: [{ messageId: 'resolve', data: { name: 'MailerService' } }],
			},
			{
				code: "import { MailerService } from '#app/services/mailer'; new MailerService({});",
				filename: testFilename,
				errors: [{ messageId: 'resolve', data: { name: 'MailerService' } }],
			},
			{
				code: "import * as services from '#services/mailer'; new services.MailerService({});",
				filename: testFilename,
				errors: [{ messageId: 'resolve', data: { name: 'MailerService' } }],
			},
			{
				code: "import { ManualService } from '#services/manual_injections'; new ManualService();",
				filename: testFilename,
				errors: [{ messageId: 'resolve', data: { name: 'ManualService' } }],
			},
			{
				code: "import { InlineInjectedService } from '#app/services/controller'; new InlineInjectedService();",
				filename: testFilename,
				errors: [{ messageId: 'resolve', data: { name: 'InlineInjectedService' } }],
			},
		],
	});
});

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
