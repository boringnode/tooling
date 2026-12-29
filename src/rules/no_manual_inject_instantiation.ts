import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { defineRule } from '@oxlint/plugins';
import type { ESTree, Scope, SourceCode } from '@oxlint/plugins';

interface SubpathImportEntry {
	prefix: string;
	suffix: string;
	targetDir: string;
}

interface ImportedInjectedBindings {
	direct: Map<string, string>;
	namespaces: Map<string, Set<string>>;
}

interface Token {
	kind: 'identifier' | 'symbol';
	value: string;
}

const packageDirByFolder = new Map<string, string | null>();
const subpathImportsByPackage = new Map<string, { mtimeMs: number; entries: Array<SubpathImportEntry> }>();
const injectedClassesByFile = new Map<string, { mtimeMs: number; names: Set<string> }>();

const SUPPORTED_TARGET_EXTENSIONS = new Set(['', '.js', '.ts', '.mts', '.cts', '.mjs', '.cjs']);
const SYMBOL_CHARS = new Set(['@', '(', ')', '{', '}', ';']);
const TOP_LEVEL_RESET_KEYWORDS = new Set(['import', 'const', 'let', 'var', 'function', 'interface', 'type', 'enum']);
const CLASS_NAME_STOP_KEYWORDS = new Set(['extends', 'implements']);

function findNearestPackageDir(startDir: string): string | null {
	const cached = packageDirByFolder.get(startDir);

	if (cached !== undefined) {
		return cached;
	}

	const visited: Array<string> = [];
	let current = startDir;

	while (true) {
		const known = packageDirByFolder.get(current);

		if (known !== undefined) {
			for (const dir of visited) {
				packageDirByFolder.set(dir, known);
			}

			return known;
		}

		visited.push(current);

		if (existsSync(path.join(current, 'package.json'))) {
			for (const dir of visited) {
				packageDirByFolder.set(dir, current);
			}

			return current;
		}

		const parent = path.dirname(current);

		if (parent === current) {
			for (const dir of visited) {
				packageDirByFolder.set(dir, null);
			}

			return null;
		}

		current = parent;
	}
}

function extractSubpathTarget(rawTarget: unknown): string | null {
	if (typeof rawTarget === 'string') {
		return rawTarget;
	}

	if (typeof rawTarget === 'object' && rawTarget !== null) {
		if ('default' in rawTarget) {
			return extractSubpathTarget(rawTarget.default);
		}

		if ('import' in rawTarget) {
			return extractSubpathTarget(rawTarget.import);
		}
	}

	return null;
}

function isSingleWildcardSubpath(pattern: string, patternStar: number): boolean {
	return pattern.startsWith('#') && patternStar !== -1 && pattern.indexOf('*', patternStar + 1) === -1;
}

function parseSubpathImportEntry(pattern: string, rawTarget: unknown, packageDir: string): SubpathImportEntry | null {
	const target = extractSubpathTarget(rawTarget);
	const patternStar = pattern.indexOf('*');

	if (!target || !isSingleWildcardSubpath(pattern, patternStar)) {
		return null;
	}

	const targetStar = target.indexOf('*');

	if (targetStar === -1 || target.indexOf('*', targetStar + 1) !== -1) {
		return null;
	}

	const targetExtension = target.slice(targetStar + 1);

	if (!SUPPORTED_TARGET_EXTENSIONS.has(targetExtension)) {
		return null;
	}

	return {
		prefix: pattern.slice(0, patternStar),
		suffix: pattern.slice(patternStar + 1),
		targetDir: path.resolve(packageDir, target.slice(0, targetStar)),
	};
}

function readPackageImports(manifestPath: string): object | null {
	try {
		const parsed: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));

		if (typeof parsed !== 'object' || parsed === null || !('imports' in parsed)) {
			return null;
		}

		const importsField = parsed.imports;

		return typeof importsField === 'object' && importsField !== null ? importsField : null;
	} catch {
		return null;
	}
}

function loadSubpathImports(importerFilename: string): Array<SubpathImportEntry> {
	const packageDir = findNearestPackageDir(path.dirname(importerFilename));

	if (!packageDir) {
		return [];
	}

	const manifestPath = path.join(packageDir, 'package.json');
	const mtimeMs = statSync(manifestPath).mtimeMs;
	const cached = subpathImportsByPackage.get(manifestPath);

	if (cached && cached.mtimeMs === mtimeMs) {
		return cached.entries;
	}

	const importsField = readPackageImports(manifestPath);

	if (!importsField) {
		return [];
	}

	const entries: Array<SubpathImportEntry> = [];

	for (const [pattern, rawTarget] of Object.entries(importsField)) {
		const entry = parseSubpathImportEntry(pattern, rawTarget, packageDir);

		if (entry) {
			entries.push(entry);
		}
	}

	// Match Node.js subpath pattern specificity: longest prefix wins over wildcards like `#*`.
	entries.sort((left, right) => right.prefix.length - left.prefix.length);
	subpathImportsByPackage.set(manifestPath, { mtimeMs, entries });

	return entries;
}

function resolveSubpathBasePath(specifier: string, importerFilename: string): string | null {
	for (const entry of loadSubpathImports(importerFilename)) {
		const matchesBounds =
			specifier.startsWith(entry.prefix) &&
			specifier.endsWith(entry.suffix) &&
			specifier.length >= entry.prefix.length + entry.suffix.length;

		if (!matchesBounds) {
			continue;
		}

		const end = entry.suffix.length > 0 ? -entry.suffix.length : undefined;
		const rest = specifier.slice(entry.prefix.length, end).replace(/\.js$/u, '');

		return path.join(entry.targetDir, rest);
	}

	return null;
}

function resolveImportedTypeScriptFile(specifier: string, importerFilename: string): string | null {
	if (!importerFilename || importerFilename.startsWith('<')) {
		return null;
	}

	let basePath: string | null = null;

	if (specifier.startsWith('#')) {
		basePath = resolveSubpathBasePath(specifier, importerFilename);
	} else if (specifier.startsWith('.')) {
		const cleaned = specifier.replace(/\.js$/u, '');
		basePath = path.resolve(path.dirname(importerFilename), cleaned);
	}

	if (!basePath) {
		return null;
	}

	const candidates = basePath.endsWith('.ts') ? [basePath] : [`${basePath}.ts`, path.join(basePath, 'index.ts')];

	for (const candidate of candidates) {
		if (existsSync(candidate)) {
			return candidate;
		}
	}

	return null;
}

function isIdentifierStart(char: string): boolean {
	return (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z') || char === '_' || char === '$';
}

function isIdentifierPart(char: string): boolean {
	return isIdentifierStart(char) || (char >= '0' && char <= '9');
}

function skipQuotedString(source: string, start: number, quote: string): number {
	let index = start + 1;

	while (index < source.length) {
		const char = source[index];

		if (char === '\\') {
			index += 2;
			continue;
		}

		if (char === quote) {
			return index + 1;
		}

		index++;
	}

	return index;
}

function skipTemplateLiteral(source: string, start: number): number {
	let index = start + 1;

	while (index < source.length) {
		const char = source[index];

		if (char === '\\') {
			index += 2;
			continue;
		}

		if (char === '`') {
			return index + 1;
		}

		if (char === '$' && source[index + 1] === '{') {
			index = skipBalancedTemplateExpression(source, index + 2);
			continue;
		}

		index++;
	}

	return index;
}

function skipBalancedTemplateExpression(source: string, start: number): number {
	let index = start;
	let depth = 1;

	while (index < source.length && depth > 0) {
		const char = source[index];

		if (char === "'" || char === '"') {
			index = skipQuotedString(source, index, char);
			continue;
		}

		if (char === '`') {
			index = skipTemplateLiteral(source, index);
			continue;
		}

		if (char === '{') {
			depth++;
		} else if (char === '}') {
			depth--;
		}

		index++;
	}

	return index;
}

function skipComment(source: string, start: number): number | null {
	const next = source[start + 1];

	if (next === '/') {
		const lineEnd = source.indexOf('\n', start + 2);

		return lineEnd === -1 ? source.length : lineEnd + 1;
	}

	if (next === '*') {
		const blockEnd = source.indexOf('*/', start + 2);

		return blockEnd === -1 ? source.length : blockEnd + 2;
	}

	return null;
}

function tokenizeSource(source: string): Array<Token> {
	const tokens: Array<Token> = [];
	let index = 0;

	while (index < source.length) {
		const char = source[index];

		if (char === '/') {
			const afterComment = skipComment(source, index);

			if (afterComment !== null) {
				index = afterComment;
				continue;
			}
		}

		if (char === "'" || char === '"') {
			index = skipQuotedString(source, index, char);
			continue;
		}

		if (char === '`') {
			index = skipTemplateLiteral(source, index);
			continue;
		}

		if (isIdentifierStart(char)) {
			let end = index + 1;

			while (end < source.length && isIdentifierPart(source[end])) {
				end++;
			}

			tokens.push({ kind: 'identifier', value: source.slice(index, end) });
			index = end;
			continue;
		}

		if (SYMBOL_CHARS.has(char)) {
			tokens.push({ kind: 'symbol', value: char });
		}

		index++;
	}

	return tokens;
}

function skipBalancedParens(tokens: Array<Token>, openIndex: number): number {
	let depth = 1;
	let index = openIndex + 1;

	while (index < tokens.length && depth > 0) {
		if (tokens[index].value === '(') {
			depth++;
		} else if (tokens[index].value === ')') {
			depth--;
		}

		index++;
	}

	return index;
}

function skipDecorator(tokens: Array<Token>, atIndex: number): { isInject: boolean; nextIndex: number } {
	let index = atIndex + 1;
	const firstName = tokens[index]?.kind === 'identifier' ? tokens[index].value : null;

	while (index < tokens.length && tokens[index].kind === 'identifier') {
		index++;
	}

	const hasCall = tokens[index]?.value === '(';

	if (hasCall) {
		index = skipBalancedParens(tokens, index);
	}

	return { isInject: firstName === 'inject' && hasCall, nextIndex: index };
}

function recordExportedClassName(exportedClass: { isDefault: boolean; name: string | null }, found: Set<string>): void {
	if (exportedClass.isDefault) {
		found.add('default');
	}

	if (exportedClass.name) {
		found.add(exportedClass.name);
	}
}

interface ClassScanState {
	pendingInject: boolean;
	sawExport: boolean;
	sawDefault: boolean;
	currentExportedClass: { isDefault: boolean; name: string | null } | null;
}

function resetDeclarationState(state: ClassScanState): void {
	state.pendingInject = false;
	state.sawExport = false;
	state.sawDefault = false;
}

function processTopLevelToken(state: ClassScanState, tokens: Array<Token>, index: number, found: Set<string>): number {
	const token = tokens[index];

	if (token.value === '@') {
		const result = skipDecorator(tokens, index);

		if (result.isInject) {
			state.pendingInject = true;
		}

		return result.nextIndex - 1;
	}

	if (token.value === 'export') {
		state.sawExport = true;
		state.sawDefault = false;

		return index;
	}

	if (token.value === 'default' && state.sawExport) {
		state.sawDefault = true;

		return index;
	}

	if (token.value === 'abstract') {
		return index;
	}

	if (token.value === 'class') {
		const nextToken = tokens[index + 1];
		const className =
			nextToken?.kind === 'identifier' && !CLASS_NAME_STOP_KEYWORDS.has(nextToken.value) ? nextToken.value : null;

		state.currentExportedClass = state.sawExport ? { isDefault: state.sawDefault, name: className } : null;

		if (state.currentExportedClass && state.pendingInject) {
			recordExportedClassName(state.currentExportedClass, found);
		}

		resetDeclarationState(state);

		return index;
	}

	if (token.value === ';' || TOP_LEVEL_RESET_KEYWORDS.has(token.value)) {
		resetDeclarationState(state);
	}

	return index;
}

function scanExportedInjectedClasses(source: string): Set<string> {
	const tokens = tokenizeSource(source);
	const found = new Set<string>();
	const state: ClassScanState = {
		pendingInject: false,
		sawExport: false,
		sawDefault: false,
		currentExportedClass: null,
	};
	let braceDepth = 0;

	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index];

		if (token.value === '{') {
			braceDepth++;
			continue;
		}

		if (token.value === '}') {
			braceDepth = Math.max(0, braceDepth - 1);

			if (braceDepth === 0) {
				state.currentExportedClass = null;
				resetDeclarationState(state);
			}

			continue;
		}

		if (braceDepth === 1 && state.currentExportedClass !== null) {
			if (token.value === 'static' && tokens[index + 1]?.value === 'containerInjections') {
				recordExportedClassName(state.currentExportedClass, found);
			}

			continue;
		}

		if (braceDepth === 0) {
			index = processTopLevelToken(state, tokens, index, found);
		}
	}

	return found;
}

function exportedInjectedClasses(filePath: string): Set<string> {
	const mtimeMs = statSync(filePath).mtimeMs;
	const cached = injectedClassesByFile.get(filePath);

	if (cached && cached.mtimeMs === mtimeMs) {
		return cached.names;
	}

	const found = scanExportedInjectedClasses(readFileSync(filePath, 'utf8'));
	injectedClassesByFile.set(filePath, { mtimeMs, names: found });

	return found;
}

function recordImportSpecifier(
	specifier: ESTree.ImportDeclarationSpecifier,
	injected: Set<string>,
	bindings: ImportedInjectedBindings,
) {
	if (specifier.type === 'ImportDefaultSpecifier') {
		if (injected.has('default')) {
			bindings.direct.set(specifier.local.name, specifier.local.name);
		}

		return;
	}

	if (specifier.type === 'ImportNamespaceSpecifier') {
		bindings.namespaces.set(specifier.local.name, injected);

		return;
	}

	if (specifier.type !== 'ImportSpecifier' || specifier.importKind === 'type') {
		return;
	}

	const importedName =
		specifier.imported.type === 'Identifier' ? specifier.imported.name : String(specifier.imported.value);

	if (injected.has(importedName)) {
		bindings.direct.set(specifier.local.name, importedName);
	}
}

function collectImportedInjectedClasses(program: ESTree.Program, filename: string): ImportedInjectedBindings {
	const bindings: ImportedInjectedBindings = { direct: new Map(), namespaces: new Map() };

	for (const statement of program.body) {
		if (statement.type !== 'ImportDeclaration' || statement.importKind === 'type') {
			continue;
		}

		const filePath = resolveImportedTypeScriptFile(statement.source.value, filename);

		if (!filePath) {
			continue;
		}

		const injected = exportedInjectedClasses(filePath);

		if (injected.size === 0) {
			continue;
		}

		for (const specifier of statement.specifiers) {
			recordImportSpecifier(specifier, injected, bindings);
		}
	}

	return bindings;
}

/** Whether an identifier resolves to an ES module import rather than a shadowing local binding. */
function resolvesToImportBinding(sourceCode: SourceCode, identifier: ESTree.IdentifierReference): boolean {
	let scope: Scope | null = sourceCode.getScope(identifier);

	while (scope !== null) {
		const variable = scope.set.get(identifier.name);

		if (variable !== undefined) {
			return variable.defs.some((definition) => definition.type === 'ImportBinding');
		}

		scope = scope.upper;
	}

	return false;
}

/** Rejects manual `new` instantiation of imported `@inject()` / `containerInjections` classes in booted test suites. */
export const noManualInjectInstantiationRule = defineRule({
	meta: {
		type: 'problem',
		docs: {
			description: 'Resolve @inject() classes through the AdonisJS container instead of calling `new` in booted tests.',
		},
		messages: {
			resolve:
				'Resolve `{{name}}` through `app.container.make(...)` or `app.container.createResolver()` instead of calling `new {{name}}(...)`.',
		},
	},
	createOnce(context) {
		let injectedBindings: ImportedInjectedBindings = { direct: new Map(), namespaces: new Map() };

		return {
			Program(node) {
				injectedBindings = collectImportedInjectedClasses(node, context.filename);
			},
			NewExpression(node) {
				if (node.callee.type === 'Identifier') {
					const exportedName = injectedBindings.direct.get(node.callee.name);

					if (exportedName && resolvesToImportBinding(context.sourceCode, node.callee)) {
						context.report({ node, messageId: 'resolve', data: { name: exportedName } });
					}

					return;
				}

				if (node.callee.type !== 'MemberExpression' || node.callee.computed) {
					return;
				}

				if (node.callee.object.type === 'Identifier' && node.callee.property.type === 'Identifier') {
					const namespaceExports = injectedBindings.namespaces.get(node.callee.object.name);
					const memberName = node.callee.property.name;

					if (namespaceExports?.has(memberName) && resolvesToImportBinding(context.sourceCode, node.callee.object)) {
						context.report({ node, messageId: 'resolve', data: { name: memberName } });
					}
				}
			},
		};
	},
});
