# Project Instructions

<!-- A filled-in example of templates/CLAUDE.md for a small web app. Yours should be about this short. -->

## About this project
- What we're building: a mobile-friendly web app for tracking household expenses
- Who uses it: me and my family, including people who aren't tech-savvy
- Current stage: prototype. Getting it working comes first; polish comes later

## Tech stack
- Language: TypeScript
- Framework and main libraries: React 19, Vite
- Package manager: npm (don't use yarn or pnpm)
- Where it runs: a static site published on GitHub Pages

## Common commands
- Run: `npm run dev`
- Test: `npm test`
- Lint / type check: `npm run lint`
- Build: `npm run build`

## Folder structure (main folders only)
- `src/`: the app itself
- `src/components/`: UI components
- `src/lib/`: date and money helpers. Reuse these instead of writing new ones
- `tests/`: tests

## Working rules
1. Before starting, explain what you'll change and how in 3 lines or fewer, then begin.
2. Only change files within the scope of the request. If you notice improvements outside that scope, don't make them; list them as bullet points at the end.
3. Before adding a new library, tell me its name and why you need it, and get my OK.
4. Follow the existing code's conventions (naming, how folders are split, how errors are handled).
5. When a test fails, fix the implementation, not the test. If you believe the test itself is wrong, explain why before changing it.
6. After making changes, run the test and check commands from "Common commands" and report the results.
7. Don't guess when you're unsure; ask. For small decisions (variable names and the like), decide yourself and report what you decided.

## What not to do (and what to do instead)
- Don't rewrite lots of files at once → Split the work into small pieces and check each one as you go.
- Don't say "done" without verifying it works → Report the commands you ran and their results.
- Don't put secrets (API keys, passwords) in the code → Load them from environment variables.
- Don't store amounts as floating-point numbers → Keep money as whole yen in integers.
- Don't change the saved data format without asking → Old entries in the browser's storage must keep loading.

## Report format
When you finish, give a short report in this format:
- What changed:
- Files changed:
- What you verified (commands run and results):
- Concerns / suggested next steps:
