# @boringnode/tooling

Shared OXLint and OXFmt configurations.

## Installation

```sh
yarn add --dev @boringnode/tooling oxlint oxfmt tsrs
```

## OXLint

```ts
// oxlint.config.ts
import { boringnodePreset } from '@boringnode/tooling/oxlint';

export default boringnodePreset();
```

Framework and runtime options are opt-in:

```ts
export default boringnodePreset({
	adonis: true,
	react: true,
	vue: false,
});
```

- `adonis: true` disables `typescript/consistent-type-imports` and `import/consistent-type-specifier-style`
  (to preserve runtime references needed by `emitDecoratorMetadata` and `@inject()`), and enables the
  AdonisJS IoC test rules (`boringnode/no-ioc-instanceof-only-test` on test files and
  `boringnode/no-manual-inject-instantiation` on booted suites: `tests/bootstrap.*`, `tests/functional/**`,
  and `tests/browser/**`).
- `react: true` enables the `react`, `jsx-a11y`, and `react-perf` plugins, restores OXLint's React and
  `jsx-a11y` correctness rules, and disables `react/react-in-jsx-scope` and `react/no-unescaped-entities`.
- `vue: true` adds the `vue` plugin, enables OXLint's Vue correctness rules, and disables
  `typescript/no-namespace`.

The preset builds on [`@cloudflare/oxlint-config`](https://github.com/cloudflare/oxlint-config) with
type-aware linting enabled (`typeAware: true`, `typeCheck: false`, which requires `tsrs` for OXLint
consumers), disables rules that conflict with standard Node.js/TypeScript ergonomics
(`@nkzw/no-instanceof`, `import-x/no-namespace`), restores native OXLint `correctness` rules dropped by
`@nkzw/oxlint-config` (`no-caller`, `no-iterator`, `no-unassigned-vars`, `oxc/*`, `promise/*`,
`typescript/*`, and `unicorn/*`), and adds:

- Readability rules: `complexity`, `import/newline-after-import`, `max-depth`, `no-else-return`,
  `no-nested-ternary`
- BoringNode rules:
  - `boringnode/max-logical-operands` (warning): name an inline `&&`/`||` chain of more than three operands
  - `boringnode/max-params`: at most four parameters, except the constructor of an `@inject()` class
  - `boringnode/no-await-in-call-arguments`: store `await` results before passing them to a call
  - `boringnode/no-await-in-call-targets`: rejects `(await x).method()`
  - `boringnode/no-await-in-conditions`: store `await` results before testing them
  - `boringnode/no-constructor-defaults`: inject a dependency instead of building it in a constructor default
  - `boringnode/no-typescript-private`: use `#private` members; private constructors and readonly constructor
    dependencies remain allowed
  - `boringnode/statement-padding`: autofixes missing blank lines before control flow (`if`, `return`,
    `throw`, `switch`, `for`) and after `if` statements, while keeping comments attached to their statement
- Test-suite rules (enabled automatically on `**/*.{test,spec,integration,e2e}.*`, `**/__tests__/**`, and `**/tests/**`):
  - `boringnode/no-group-absence`: rejects `assert.notIncludeMembers` and its variants
  - `boringnode/no-vacuous-assertions`: rejects unguarded `try/catch` assertions, unguarded `.every()`,
    self-comparisons, literal boolean assertions, and unawaited `assert.rejects` / `assert.doesNotReject`
  - `boringnode/no-ioc-instanceof-only-test` (`adonis: true`): rejects tests that only resolve a service
    from `app.container.make(...)` and check `assert.instanceOf`
  - `boringnode/no-manual-inject-instantiation` (`adonis: true`, booted AdonisJS test suites): requires resolving
    `@inject()` / `containerInjections` classes through the container instead of `new`

OXLint options, rules, overrides, and `ignorePatterns` are merged with the preset defaults:

```ts
export default boringnodePreset({
	ignorePatterns: ['generated/**'],
	rules: { complexity: 'off' },
});
```

## OXFmt

```ts
// oxfmt.config.ts
import { boringnodePreset } from '@boringnode/tooling/oxfmt';

export default boringnodePreset();
```

Every OXFmt option can be overridden, and `ignorePatterns` is merged with the preset defaults:

```ts
export default boringnodePreset({
	printWidth: 100,
	ignorePatterns: ['apps/web/types/db.ts'],
});
```

## Scripts

```json
{
	"scripts": {
		"format": "oxfmt --check .",
		"format:fix": "oxfmt --write .",
		"lint": "oxlint",
		"lint:fix": "oxlint --fix"
	}
}
```

New rules and formatting defaults may be added in minor releases. API changes follow semantic versioning.
