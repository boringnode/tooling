# @boringnode/tooling

Shared OXLint and OXFmt configurations.

## Installation

```sh
yarn add --dev @boringnode/tooling oxlint oxfmt
```

## OXLint

```ts
// oxlint.config.ts
import { boringnodePreset } from '@boringnode/tooling/oxlint';

export default boringnodePreset();
```

React and Vue rules are opt-in:

```ts
export default boringnodePreset({ react: true });
```

The preset enables these general rules by default:

- `complexity`
- `curly`
- `eqeqeq`
- `max-depth`
- `no-else-return`
- `no-nested-ternary`
- `oxc/no-accumulating-spread`, the native companion of `anti-slop/no-reduce-accumulator-copy`
- `prefer-const`
- `typescript/consistent-type-definitions`
- `typescript/no-explicit-any`
- `typescript/no-non-null-assertion`

It also enables the BoringNode-specific rules:

- `boringnode/blank-line-after-imports`
- `boringnode/max-logical-operands` (warning): name an inline `&&`/`||` chain of more than three operands
- `boringnode/max-params`: at most four parameters, except the constructor of an `@inject()` class
- `boringnode/no-await-in-call-arguments`: store `await` results before passing them to a call
- `boringnode/no-await-in-call-targets`: rejects `(await x).method()`
- `boringnode/no-await-in-conditions`: store `await` results before testing them
- `boringnode/no-constructor-defaults`: inject a dependency instead of building it in a constructor default
- `boringnode/no-typescript-private`: use `#private` members; private constructors and readonly constructor
  dependencies remain allowed

Finally, it enables all 18 generic rules from
[`dmmulroy/anti-slop`](https://github.com/dmmulroy/anti-slop). They reject low-evidence type assertions,
unsafe dictionary and `unknown` types, module mocking, reflection, runtime `typeof` narrowing, eager
`filter().map()` passes, accumulator copies in reducers, and similar patterns. `require-readable-spacing`
autofixes missing blank lines before control flow and `return`, after blocks, and around multiline
declarations, while keeping comments attached to their statement. The vendored source tracks upstream commit
`13909c9e07590f5a85d93c62712259fe14a883f7`; the optional Effect rules are not included.

OXLint options and rules can be overridden in the same object:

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
