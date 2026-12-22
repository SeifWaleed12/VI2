# Backend rules

Adds to the root `AGENTS.md`.

- Routing is file based: `src/api/{store,admin}/<path>/route.ts`. Route protection is in `src/api/middlewares.ts`.
- Do not create a module or workflow for something Medusa already does, or for trivial code.
- Changing a module model: change the model, generate a migration (`npx medusa db:generate <module>`), review it, run `npx medusa db:migrate`. Never edit an applied migration.
- Lint uses `@medusajs/eslint-plugin`. Never disable a `@medusajs/*` rule; fix the code.
- Style: no semicolons, double quotes, 2 spaces, kebab-case files. No emojis in code or commits.
- Tests: `src/**/__tests__/*.unit.spec.ts`, `src/modules/*/__tests__/`, `integration-tests/http/*.spec.ts`. An unreachable database is not a code failure.
