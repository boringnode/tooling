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
- `prefer-const`
- `typescript/consistent-type-definitions`
- `typescript/consistent-type-imports`
- `typescript/no-explicit-any`
- `typescript/no-non-null-assertion`

It also enables the BoringNode-specific rules:

- `boringnode/blank-line-after-imports`
- `boringnode/blank-line-before-if`
- `boringnode/no-typescript-private`

Finally, it enables all 15 generic rules from
[`dmmulroy/anti-slop`](https://github.com/dmmulroy/anti-slop). They reject low-evidence type assertions,
unsafe dictionary and `unknown` types, module mocking, reflection, runtime `typeof` narrowing, and similar
patterns. The vendored source tracks upstream commit `e8c4880471b23ab7f216fba7b27d173a6ef07d4c`.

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

Every OXFmt option can be overridden:

```ts
export default boringnodePreset({ printWidth: 100, useTabs: false });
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
