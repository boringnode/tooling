import { defineRule } from '@oxlint/plugins';
import { assertMethodName, calledMethodName, collectCallsInStatement, isPromiseConsumed } from './shared/test_ast.ts';
import { isTypeScriptWrapper } from './shared/typescript_wrapper.ts';
import type { ESTree, SourceCode } from '@oxlint/plugins';

/** Positive value assertions that silently pass when skipped inside an unguarded `catch`. */
const VALUE_ASSERT_METHODS = new Set([
	'equal',
	'strictEqual',
	'deepEqual',
	'deepStrictEqual',
	'include',
	'notInclude',
	'match',
	'notMatch',
	'isTrue',
	'isFalse',
	'isNull',
	'isNotNull',
	'isDefined',
	'exists',
	'lengthOf',
	'isEmpty',
	'isNotEmpty',
	'isAbove',
	'isAtLeast',
	'isBelow',
	'isAtMost',
	'containSubset',
	'sameMembers',
	'sameDeepMembers',
	'property',
	'properties',
	'notProperty',
	'instanceOf',
]);

const NON_EMPTY_ARRAY_ASSERTS = new Set([
	'isNotEmpty',
	'lengthOf',
	'includeMembers',
	'containsSubset',
	'containSubset',
]);

const SUBSET_ARRAY_ASSERTS = new Set(['containsSubset', 'containSubset', 'includeMembers']);
const EQUALITY_ARRAY_ASSERTS = new Set(['deepEqual', 'sameMembers', 'sameDeepMembers']);
const LENGTH_COMPARISON_ASSERTS = new Set(['isAbove', 'isAtLeast', 'equal', 'strictEqual']);
const SELF_COMPARISON_METHODS = new Set(['equal', 'strictEqual', 'deepEqual', 'deepStrictEqual', 'sameMembers']);
const ASYNC_ASSERT_METHODS = new Set(['rejects', 'doesNotReject']);
const PURE_UNARY_OPERATORS = new Set(['!', '+', '-', '~', 'typeof', 'void']);
const FUNCTION_BOUNDARIES = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression']);

const FLIPPED_COMPARISON: Readonly<Record<string, string | undefined>> = {
	'<': '>',
	'<=': '>=',
	'>': '<',
	'>=': '<=',
	'===': '===',
	'==': '==',
	'!==': '!==',
	'!=': '!=',
};

function extractNumericLiteral(node: ESTree.Node | null | undefined): number | null {
	if (!node) {
		return null;
	}

	if (isTypeScriptWrapper(node)) {
		return extractNumericLiteral(node.expression);
	}

	if (node.type === 'Literal' && typeof node.value === 'number') {
		return node.value;
	}

	if (node.type === 'UnaryExpression' && (node.operator === '-' || node.operator === '+')) {
		const inner = extractNumericLiteral(node.argument);

		if (inner === null) {
			return null;
		}

		return node.operator === '-' ? -inner : inner;
	}

	return null;
}

function isPureContainerExpression(node: ESTree.Node): boolean {
	if (node.type === 'ArrayExpression') {
		return node.elements.every(
			(element) =>
				element === null ||
				(element.type === 'SpreadElement' ? isPureValueExpression(element.argument) : isPureValueExpression(element)),
		);
	}

	if (node.type === 'ObjectExpression') {
		return node.properties.every((property) =>
			property.type === 'SpreadElement'
				? isPureValueExpression(property.argument)
				: (!property.computed || isPureValueExpression(property.key)) && isPureValueExpression(property.value),
		);
	}

	return false;
}

function isPureValueExpression(node: ESTree.Node | null | undefined): boolean {
	if (!node) {
		return false;
	}

	if (isTypeScriptWrapper(node) || node.type === 'ChainExpression') {
		return isPureValueExpression(node.expression);
	}

	if (node.type === 'Identifier' || node.type === 'ThisExpression' || node.type === 'Literal') {
		return true;
	}

	if (node.type === 'MemberExpression') {
		return isPureValueExpression(node.object) && (!node.computed || isPureValueExpression(node.property));
	}

	if (node.type === 'TemplateLiteral') {
		return node.expressions.every(isPureValueExpression);
	}

	if (node.type === 'UnaryExpression') {
		return PURE_UNARY_OPERATORS.has(node.operator) && isPureValueExpression(node.argument);
	}

	if (node.type === 'BinaryExpression' || node.type === 'LogicalExpression') {
		return isPureValueExpression(node.left) && isPureValueExpression(node.right);
	}

	if (node.type === 'ConditionalExpression') {
		return (
			isPureValueExpression(node.test) &&
			isPureValueExpression(node.consequent) &&
			isPureValueExpression(node.alternate)
		);
	}

	return isPureContainerExpression(node);
}

function isFailCall(call: ESTree.CallExpression): boolean {
	const method = assertMethodName(call);

	return method === 'fail' || (call.callee.type === 'Identifier' && call.callee.name === 'fail');
}

function isExpectAssertionsCall(call: ESTree.CallExpression): boolean {
	if (calledMethodName(call) !== 'assertions' || call.callee.type !== 'MemberExpression') {
		return false;
	}

	return call.callee.object.type === 'Identifier' && call.callee.object.name === 'expect';
}

function isAssertionPlanCall(call: ESTree.CallExpression): boolean {
	const isPlanCall = assertMethodName(call) === 'plan' || isExpectAssertionsCall(call);

	if (!isPlanCall) {
		return false;
	}

	const planned = extractNumericLiteral(call.arguments[0]);

	return planned === null || planned > 0;
}

function statementHasThrowOrInfiniteLoop(statement: ESTree.Statement | null | undefined): boolean {
	if (!statement) {
		return false;
	}

	if (statement.type === 'ThrowStatement') {
		return true;
	}

	if (statement.type === 'ForStatement' && statement.test === null) {
		return true;
	}

	if (statement.type === 'WhileStatement' && statement.test.type === 'Literal' && statement.test.value === true) {
		return true;
	}

	if (statement.type === 'BlockStatement') {
		return statement.body.some(statementHasThrowOrInfiniteLoop);
	}

	if (statement.type === 'IfStatement') {
		return (
			statementHasThrowOrInfiniteLoop(statement.consequent) || statementHasThrowOrInfiniteLoop(statement.alternate)
		);
	}

	if (statement.type === 'ForStatement' || statement.type === 'ForOfStatement' || statement.type === 'ForInStatement') {
		return statementHasThrowOrInfiniteLoop(statement.body);
	}

	if (statement.type === 'TryStatement') {
		return (
			statementHasThrowOrInfiniteLoop(statement.block) ||
			statementHasThrowOrInfiniteLoop(statement.handler?.body) ||
			statementHasThrowOrInfiniteLoop(statement.finalizer)
		);
	}

	return false;
}

function statementAlwaysExits(statement: ESTree.Statement | null | undefined): boolean {
	if (!statement) {
		return false;
	}

	if (statement.type === 'ReturnStatement' || statement.type === 'ThrowStatement') {
		return true;
	}

	if (statement.type === 'BlockStatement') {
		return statement.body.some(statementAlwaysExits);
	}

	if (statement.type === 'IfStatement') {
		return statementAlwaysExits(statement.consequent) && statementAlwaysExits(statement.alternate);
	}

	return false;
}

function statementUnconditionallyFails(
	statement: ESTree.Statement | ESTree.ModuleDeclaration,
	visitorKeys: SourceCode['visitorKeys'],
): boolean {
	if (statement.type === 'ThrowStatement') {
		return true;
	}

	const calls = collectCallsInStatement(statement, visitorKeys, { stopAtFunctions: true, skipBranches: true });

	return calls.some(isFailCall);
}

function blockHasPriorAssertionPlan(
	statements: Array<ESTree.Statement | ESTree.ModuleDeclaration>,
	stopBefore: ESTree.Node,
	visitorKeys: SourceCode['visitorKeys'],
): boolean {
	for (const statement of statements) {
		if (statement === stopBefore) {
			break;
		}

		const calls = collectCallsInStatement(statement, visitorKeys, { stopAtFunctions: true, skipBranches: true });

		if (calls.some(isAssertionPlanCall)) {
			return true;
		}
	}

	return false;
}

function hasPriorAssertionPlan(node: ESTree.TryStatement, visitorKeys: SourceCode['visitorKeys']): boolean {
	let child: ESTree.Node = node;
	let parent: ESTree.Node | null = node.parent;

	while (parent) {
		if (
			(parent.type === 'BlockStatement' || parent.type === 'Program') &&
			blockHasPriorAssertionPlan(parent.body, child, visitorKeys)
		) {
			return true;
		}

		if (FUNCTION_BOUNDARIES.has(parent.type)) {
			break;
		}

		child = parent;
		parent = parent.parent;
	}

	return false;
}

function catchExitsIntoFollowingFailure(node: ESTree.TryStatement, visitorKeys: SourceCode['visitorKeys']): boolean {
	if (!node.handler || !statementAlwaysExits(node.handler.body)) {
		return false;
	}

	const parent = node.parent;

	if (!parent || (parent.type !== 'BlockStatement' && parent.type !== 'Program')) {
		return false;
	}

	const index = parent.body.indexOf(node);

	if (index === -1) {
		return false;
	}

	for (let nextIndex = index + 1; nextIndex < parent.body.length; nextIndex++) {
		if (statementUnconditionallyFails(parent.body[nextIndex], visitorKeys)) {
			return true;
		}
	}

	return false;
}

function mapsFromCandidate(
	expression: ESTree.Argument,
	candidates: Set<string>,
	sourceOf: (node: ESTree.Node) => string,
): boolean {
	if (
		expression.type === 'NewExpression' &&
		expression.callee.type === 'Identifier' &&
		expression.callee.name === 'Set'
	) {
		const arg = expression.arguments[0];

		return arg !== undefined && candidates.has(sourceOf(arg).trim());
	}

	if (
		expression.type === 'CallExpression' &&
		calledMethodName(expression) === 'map' &&
		expression.callee.type === 'MemberExpression'
	) {
		return candidates.has(sourceOf(expression.callee.object).trim());
	}

	return false;
}

function provesNonEmptyByArrayAssertion(method: string, call: ESTree.CallExpression): boolean {
	if (method === 'lengthOf') {
		const expected = extractNumericLiteral(call.arguments[1]);

		return expected === null || expected > 0;
	}

	if (SUBSET_ARRAY_ASSERTS.has(method)) {
		const secondArg = call.arguments[1];

		return secondArg?.type === 'ArrayExpression' && secondArg.elements.length > 0;
	}

	return true;
}

function comparisonExcludesZero(operator: string, boundNode: ESTree.Node | undefined): boolean {
	const bound = extractNumericLiteral(boundNode);

	if (operator === '>') {
		return bound === null || bound >= 0;
	}

	if (operator === '>=' || operator === '===' || operator === '==') {
		return bound === null || bound > 0;
	}

	if (operator === '!==' || operator === '!=') {
		return bound === 0;
	}

	return false;
}

function lengthMethodExcludesZero(method: string, expectedNode: ESTree.Argument | undefined): boolean {
	const expected = extractNumericLiteral(expectedNode);

	if (method === 'isAbove') {
		return expected === null || expected >= 0;
	}

	return expected === null || expected > 0;
}

function provesNonEmptyByBinaryLength(
	expression: ESTree.BinaryExpression | ESTree.PrivateInExpression,
	candidates: Set<string>,
	sourceOf: (node: ESTree.Node) => string,
): boolean {
	const leftText = sourceOf(expression.left).trim();
	const rightText = sourceOf(expression.right).trim();

	if ([...candidates].some((candidate) => leftText === `${candidate}.length`)) {
		return comparisonExcludesZero(expression.operator, expression.right);
	}

	const flipped = FLIPPED_COMPARISON[expression.operator];

	if (flipped && [...candidates].some((candidate) => rightText === `${candidate}.length`)) {
		return comparisonExcludesZero(flipped, expression.left);
	}

	return false;
}

function provesNonEmptyByLengthCheck(options: {
	method: string;
	call: ESTree.CallExpression;
	firstArg: ESTree.Argument;
	firstText: string;
	candidates: Set<string>;
	sourceOf: (node: ESTree.Node) => string;
}): boolean {
	const { method, call, firstArg, firstText, candidates, sourceOf } = options;

	if (LENGTH_COMPARISON_ASSERTS.has(method)) {
		const targetsLength = [...candidates].some((candidate) => firstText === `${candidate}.length`);

		return targetsLength && lengthMethodExcludesZero(method, call.arguments[1]);
	}

	if ((method === 'ok' || method === 'isTrue') && firstArg.type === 'BinaryExpression') {
		return provesNonEmptyByBinaryLength(firstArg, candidates, sourceOf);
	}

	return false;
}

function callProvesNonEmpty(
	call: ESTree.CallExpression,
	candidates: Set<string>,
	sourceOf: (node: ESTree.Node) => string,
): boolean {
	const method = assertMethodName(call);

	if (method === null || call.arguments.length === 0) {
		return false;
	}

	const firstArg = call.arguments[0];
	const firstText = sourceOf(firstArg).trim();
	const targetsCandidate = candidates.has(firstText) || mapsFromCandidate(firstArg, candidates, sourceOf);

	if (NON_EMPTY_ARRAY_ASSERTS.has(method) && targetsCandidate) {
		return provesNonEmptyByArrayAssertion(method, call);
	}

	if (EQUALITY_ARRAY_ASSERTS.has(method)) {
		const secondArg = call.arguments[1];
		const nonEmptyArray = secondArg?.type === 'ArrayExpression' && secondArg.elements.length > 0;

		return targetsCandidate && nonEmptyArray;
	}

	return provesNonEmptyByLengthCheck({ method, call, firstArg, firstText, candidates, sourceOf });
}

function isNonEmptyLiteralArrayMap(init: ESTree.Expression | null | undefined): boolean {
	if (!init) {
		return false;
	}

	if (init.type === 'AwaitExpression') {
		return isNonEmptyLiteralArrayMap(init.argument);
	}

	if (init.type === 'CallExpression' && calledMethodName(init) === 'all' && init.arguments.length === 1) {
		const arg = init.arguments[0];

		return arg.type !== 'SpreadElement' && isNonEmptyLiteralArrayMap(arg);
	}

	if (init.type === 'CallExpression' && calledMethodName(init) === 'map' && init.callee.type === 'MemberExpression') {
		return (
			init.callee.object.type === 'ArrayExpression' &&
			init.callee.object.elements.some((element) => element !== null && element.type !== 'SpreadElement')
		);
	}

	return false;
}

function declaresNonEmptyCandidate(
	statement: ESTree.Statement | ESTree.ModuleDeclaration,
	candidates: Set<string>,
): boolean {
	if (statement.type !== 'VariableDeclaration') {
		return false;
	}

	return statement.declarations.some(
		(declarator) =>
			declarator.id.type === 'Identifier' &&
			candidates.has(declarator.id.name) &&
			isNonEmptyLiteralArrayMap(declarator.init),
	);
}

function hasLengthGuard(options: {
	callNode: ESTree.CallExpression;
	target: ESTree.Expression;
	sourceOf: (node: ESTree.Node) => string;
	visitorKeys: SourceCode['visitorKeys'];
}): boolean {
	const { callNode, target, sourceOf, visitorKeys } = options;
	const candidates = new Set<string>([sourceOf(target).trim()]);

	if (
		target.type === 'CallExpression' &&
		calledMethodName(target) === 'slice' &&
		target.callee.type === 'MemberExpression'
	) {
		candidates.add(sourceOf(target.callee.object).trim());
	}

	let statementChild: ESTree.Node = callNode;
	let current: ESTree.Node | null = callNode.parent;

	while (current && current.type !== 'BlockStatement' && current.type !== 'Program') {
		statementChild = current;
		current = current.parent;
	}

	if (!current) {
		return false;
	}

	for (const statement of current.body) {
		if (statement === statementChild) {
			break;
		}

		if (declaresNonEmptyCandidate(statement, candidates)) {
			return true;
		}

		const calls = collectCallsInStatement(statement, visitorKeys, { stopAtFunctions: true, skipBranches: true });

		if (calls.some((call) => callProvesNonEmpty(call, candidates, sourceOf))) {
			return true;
		}
	}

	return false;
}

function isEveryCall(expression: ESTree.Argument | undefined): expression is ESTree.CallExpression {
	return expression?.type === 'CallExpression' && calledMethodName(expression) === 'every';
}

function isBooleanTautology(method: string, argument: ESTree.Argument | undefined): boolean {
	if (argument?.type !== 'Literal' || typeof argument.value !== 'boolean') {
		return false;
	}

	return (method === 'isTrue' && argument.value) || (method === 'isFalse' && !argument.value);
}

function isProvablyNonEmptyArrayLiteral(node: ESTree.Expression): boolean {
	return (
		node.type === 'ArrayExpression' &&
		node.elements.some((element) => element !== null && element.type !== 'SpreadElement')
	);
}

function findVacuousEveryTarget(
	node: ESTree.CallExpression,
	method: string,
	firstArgument: ESTree.Argument | undefined,
): ESTree.Expression | null {
	const checksEveryTrue = method === 'isTrue' || method === 'equal' || method === 'strictEqual';

	if (!checksEveryTrue || !isEveryCall(firstArgument)) {
		return null;
	}

	if (method !== 'isTrue') {
		const secondArg = node.arguments[1];
		const expectsTrue = secondArg?.type === 'Literal' && secondArg.value === true;

		if (!expectsTrue) {
			return null;
		}
	}

	if (firstArgument.callee.type !== 'MemberExpression') {
		return null;
	}

	const target = firstArgument.callee.object;

	return isProvablyNonEmptyArrayLiteral(target) ? null : target;
}

export const noVacuousAssertionsRule = defineRule({
	meta: {
		type: 'problem',
		docs: {
			description:
				'Disallow assertions that can pass vacuously: try/catch without fail, unguarded .every() checks, self-comparisons, literal boolean checks, and unawaited async assertions.',
		},
		messages: {
			tryWithoutFail:
				'A try/catch block that asserts in `catch` must fail loudly in `try` (for example with `assert.fail(...)`) so the test cannot pass when nothing throws.',
			vacuousEvery:
				'Guard `{{target}}.every(...)` with a prior `assert.isNotEmpty` or `assert.lengthOf` check, since `.every()` returns `true` on an empty array.',
			selfComparison: 'Comparing `{{expr}}` to itself is tautological and can never fail.',
			literalBoolean: 'Asserting a boolean literal (`assert.{{method}}({{value}})`) can never fail.',
			unawaitedAsyncAssert: 'Await `assert.{{method}}(...)` so a failed rejection check fails the test.',
		},
	},
	createOnce(context) {
		const sourceOf = (node: ESTree.Node) => context.sourceCode.getText(node);

		return {
			TryStatement(node) {
				if (!node.handler) {
					return;
				}

				const visitorKeys = context.sourceCode.visitorKeys;
				const catchCalls = collectCallsInStatement(node.handler.body, visitorKeys, { stopAtFunctions: true });

				const catchAsserts = catchCalls.some((call) => {
					const method = assertMethodName(call);

					return method !== null && VALUE_ASSERT_METHODS.has(method);
				});

				if (!catchAsserts) {
					return;
				}

				const tryCalls = collectCallsInStatement(node.block, visitorKeys, { stopAtFunctions: true });

				const tryFails =
					statementHasThrowOrInfiniteLoop(node.block) ||
					tryCalls.some(isFailCall) ||
					hasPriorAssertionPlan(node, visitorKeys) ||
					catchExitsIntoFollowingFailure(node, visitorKeys);

				if (!tryFails) {
					context.report({ node, messageId: 'tryWithoutFail' });
				}
			},
			CallExpression(node) {
				const method = assertMethodName(node);

				if (method === null) {
					return;
				}

				if (ASYNC_ASSERT_METHODS.has(method) && !isPromiseConsumed(node)) {
					context.report({ node, messageId: 'unawaitedAsyncAssert', data: { method } });

					return;
				}

				const firstArgument = node.arguments[0];

				if (isBooleanTautology(method, firstArgument)) {
					context.report({
						node,
						messageId: 'literalBoolean',
						data: { method, value: String(method === 'isTrue') },
					});

					return;
				}

				const comparesPureValues =
					SELF_COMPARISON_METHODS.has(method) &&
					node.arguments.length >= 2 &&
					isPureValueExpression(node.arguments[0]) &&
					isPureValueExpression(node.arguments[1]);

				if (comparesPureValues) {
					const left = sourceOf(node.arguments[0]).trim();
					const right = sourceOf(node.arguments[1]).trim();

					if (left === right) {
						context.report({ node, messageId: 'selfComparison', data: { expr: left } });

						return;
					}
				}

				const target = findVacuousEveryTarget(node, method, firstArgument);

				if (
					target &&
					!hasLengthGuard({ callNode: node, target, sourceOf, visitorKeys: context.sourceCode.visitorKeys })
				) {
					context.report({ node, messageId: 'vacuousEvery', data: { target: sourceOf(target).trim() } });
				}
			},
		};
	},
});
