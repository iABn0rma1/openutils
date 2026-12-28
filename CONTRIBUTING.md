# Contributing

Bug reports, fixes and ideas are welcome.

## Reporting a bug

Include the smallest input that shows the problem, what you expected and what happened. Replace real tokens, keys and customer data with made-up values first.

## Making a change

1. For anything larger than a fix, open an issue first so we can agree on the approach.
2. Fork the repository and create a branch.
3. Run `npm install` and `npm run dev`.
4. Add or update tests next to the code you change.
5. Run `npm run typecheck`, `npm test` and `npm run build`, then open a pull request.

## Ground rules

- **No tracking and no third-party requests.** Pages must work under the security policy in `scripts/prerender.mjs`.
- **Keep logic out of components.** Put it in a plain TypeScript file in the tool's folder, with tests.
- **Explain errors.** Say what is wrong, where, and how to fix it.
- **Do not guess.** If a result might be wrong, tell the person using the tool.
- **Everything must work with a keyboard, in light and dark, and on a phone.**

## Adding a tool

1. Create `src/tools/<name>/` with the logic, its tests and `Page.tsx`.
2. Add its details to `src/site.ts` and its page to `src/routes.ts`.
3. Add a check to `tests/smoke.mjs`.
