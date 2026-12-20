# Code style

These conventions apply to all packages, including tests and configuration files.

## Always use braces

Wrap every branch and loop body in braces, even for a single statement. This includes
early returns, throws, `continue`, `break` and awaited calls. Use the same layout for
`if`, `else if`, `else`, `for`, `for…of`, `for…in`, `while` and `do…while`.

Put the opening brace on the control statement's line and the body on its own indented
lines. Keep `else` on the same line as the preceding closing brace. Separate distinct
steps with a blank line when it helps distinguish the guard, calculation and decision.

```ts
for (const task of tasks) {
  if (task.universeId !== universeId) {
    throw new Error('Task outside the locked universe')
  }

  const invalid = validateTask(task)

  if (invalid) {
    await executeTask(task, second, transact, invalid)
  } else {
    batch.push(task)
  }
}
```

## Formatting and checks

Use strict TypeScript and the repository's Prettier settings. Use two spaces, single
quotes, a print width of 100, no trailing commas and no optional semicolons.

Run `yarn lint:check` from the repository root. Both ESLint configurations enforce
`curly` with the `all` option, and `prettier --check .` checks the format of every file of the
repository (code, configuration and documentation; the `.gitignore` files are skipped). To fix a specific file, run `yarn eslint --fix <file>`
and then `yarn prettier --write <file>`. Review the diff before committing.
