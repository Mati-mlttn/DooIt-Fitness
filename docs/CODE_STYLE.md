# Code Style

## Comments

- Write comments in English.
- Explain **why**, not **what**. Delete comments that restate the code.
- Keep comments for invariants, platform quirks, workarounds, complex math, animation/worklet synchronization, regex, and business rules.
- Use JSDoc for exported functions, hooks, and services.
- Do not keep commented-out code.
- Use `// TODO(name): reason (issue link)` when something must be revisited.
- Prefer a clearer name over a comment.

Examples:

```ts
// Bad: restates the code
// Load the history
loadHistory();

// Good: explains a non-obvious constraint
// The weekly trigger uses 1=Sunday, while the UI uses 0=Monday.
```

## Naming

- Components: `PascalCase`.
- Functions and variables: `camelCase`.
- Hooks: `useSomething`.
- Services: `SomethingService`.
- Constants: `SCREAMING_SNAKE_CASE`.

## Types

- Avoid `any` at module boundaries. Use `unknown` plus validation.
- Define domain types in `types/`.
- Type service return values and exported hooks.
- Prefer `as const` for constant maps.

## i18n

- Do not hardcode user-facing strings. Use `t()`.
- Add every key to both `locales/en.json` and `locales/es.json`.
- Keep user-facing text out of services and pure logic.

## Errors and logs

- Do not swallow errors silently.
- Use a logger that only prints in `__DEV__`.
- Never log personal data, backup contents, or file paths.
- Show user-facing errors through i18n.

## Storage

- Centralize AsyncStorage keys in `constants/storageKeys.ts`.
- Avoid magic strings and duplicated keys.

## Imports

- Use the `@/` alias for project imports.
- Keep imports grouped: external, internal, types.

## Formatting

- Prettier defaults, 2 spaces, double quotes, semicolons.
- Run `npm run lint` and `npm run typecheck` before committing.

## Git

- Small, focused commits.
- One concern per commit: formatting, comments, types, behavior.
- Do not mix formatting changes with functional changes.
