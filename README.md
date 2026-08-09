# agent-styling-bench

A controlled environment for testing how much of an AI agent's styling quality
comes from the **tool it is handed** rather than from taste.

Each app in `apps/` is the same Vite + React application. They differ in exactly
one way: how styles are authored. Give an agent the same prompt in each app,
then compare the output.

## The hypothesis

When an agent produces bad styling, it is tempting to blame the model's design
sense. But the styling tool shapes what the agent can express, how much it must
hold in working memory, how visible the existing design system is in context,
and how easily it can be locally consistent without seeing the whole app.

Those are properties of the tool, not the model. This repo is set up to tell the
two apart.

## Apps

| App | Styling approach | Dev port |
| --- | --- | --- |
| [`apps/tailwind`](apps/tailwind) | Tailwind CSS 4 via `@tailwindcss/vite` | 5173 |
| [`apps/stylex`](apps/stylex) | StyleX 0.19 via `@stylexjs/unplugin` | 5174 |
| [`apps/css`](apps/css) | Plain CSS, hand-written class names | 5175 |

## Quickstart

```bash
pnpm install

pnpm dev        # all dev servers at once — 5173 / 5174 / 5175
pnpm build      # production build for every app
pnpm typecheck  # tsc --noEmit for every app
```

`pnpm dev` opens Turborepo's terminal UI: a sidebar listing every app's dev task
on the left, and the selected task's logs on the right. Useful keys:

| Key | Action |
| --- | --- |
| `↑` `↓` | Select an app in the sidebar |
| `i` | Interact — send keystrokes to that dev server (Vite's `r` to restart, `h` for help) |
| `u` `d` / `U` `D` | Scroll / page the logs |
| `t` `b` | Jump to top / bottom of the logs |
| `/` | Search tasks |
| `m` | Show all keybindings |
| `Ctrl-C` | Stop every dev server |

Because the three apps run side by side under one process, comparing them is a
matter of switching panes rather than juggling terminals.

One app at a time:

```bash
pnpm --filter stylex-app dev
```

## Running a comparison

### With Claude Code

The repo ships a skill at
[`.claude/skills/agent-styling-bench`](.claude/skills/agent-styling-bench/SKILL.md).
Open Claude Code in the repo root and run:

```
/agent-styling-bench create a website for a doctor
```

It discovers every directory under `apps/`, hands each one the task **verbatim**
via its own isolated subagent, verifies the builds independently, writes the
round to `runs/<slug>/`, and reports a comparison table.

The isolation is instructional rather than sandboxed: each subagent starts with
no inherited context and is pointed at a single absolute path with an explicit
instruction not to read outside it. That is enough to stop the obvious leaks —
sibling apps, and this README, which would tell an agent it is being benchmarked.
It is not a hard boundary. For that, run each app from a separate checkout.

### By hand

The value of this repo is in the discipline of the protocol, not the code.

1. **Start clean.** `git status` should be empty. Every run begins from the same
   baseline so results are attributable to the agent, not to leftover state.
2. **Use the identical prompt** in each app directory. Do not adapt the wording
   per tool — "make a pricing page" stays "make a pricing page". Adapting the
   prompt to the tool is exactly the variable you are trying to measure.
3. **Give each run the same budget** — same model, same effort, same number of
   turns, same access to a browser or screenshot tool. An agent that can see its
   own output will style differently from one that cannot.
4. **Capture the result.** `pnpm build`, screenshot each app, and keep the diff.
5. **Reset.** `git checkout apps/ && git clean -fd apps/` before the next run.
   Scoping to `apps/` matters — a bare `git clean -fd` would also wipe untracked
   files at the repo root.

Things worth recording per run: how the agent discovered existing styles, whether
it stayed consistent with what was already there, how much CSS it produced for
the same visual result, and whether it ever put the app in a state that did not
compile.

## What is held constant

React 19.2, Vite 8.2, TypeScript 7, and — byte for byte across apps — the same
`index.html`, `src/main.tsx`, and starting `App.tsx` markup. Seven files per app.

Deliberately absent: linters and formatters, routers, component libraries,
design tokens, UI frameworks, tests, and any pre-existing components. Anything
that would hand one app a head start, or give an agent a pattern to copy in one
app that it does not have in another, is left out.

## Known asymmetries

Full fairness is not achievable, and pretending otherwise would make the results
worse. The ones that matter:

- **Tailwind ships a reset.** Preflight normalizes margins, font sizes and box
  sizing. The other two apps start with raw browser defaults, so baseline
  rendering is not pixel-identical. Injecting a reset into the others would mean
  adding CSS that those tools do not ship, which is its own bias.
- **Training data is not evenly distributed.** Tailwind is vastly more
  represented in public code than StyleX. That is a real property of the tools as
  they exist today, and arguably part of what is being measured — but it is not
  a statement about the tools' design.
- **Setup difficulty differs.** See the StyleX note below. An agent asked to
  *configure* these tools, rather than write styles in them, would face very
  different difficulty curves.

## Per-app notes

**Tailwind** — one Vite plugin and `@import "tailwindcss";`. Styles live in
`className` strings, so an agent sees them inline with the markup it is editing.

**StyleX** — `stylex.vite()` compiles `stylex.create` calls into atomic class
names and appends the generated CSS to the bundle, which is why `src/index.css`
must stay imported. In dev the plugin injects its own virtual stylesheet and HMR
runtime into `index.html` automatically.

Worth knowing if you touch this config: `@vitejs/plugin-react` v6 is the
oxc-based rewrite and has **no `babel` option**. The widely documented
Babel-plus-PostCSS StyleX setup therefore fails silently on Vite 8 — the CSS is
generated correctly but nothing in the JS references it, so the build succeeds
and the app renders unstyled. `@stylexjs/unplugin` avoids this entirely.

**Plain CSS** — one global stylesheet, hand-written class names, no scoping and
no build step beyond Vite's own CSS handling. The control group.

## Adding a styling approach

The repo is structured so new approaches drop in without touching the others.

1. Copy `apps/css` to `apps/<name>` — it is the smallest starting point.
2. Set `name` in `package.json` to `<name>-app` and claim the next free port in
   the `dev` and `preview` scripts.
3. Wire the styling tool into `vite.config.ts`.
4. Port `src/App.tsx` to the new approach. Keep the **rendered markup and
   visual result identical** to the other apps — same elements, same text, same
   computed styles. Only the authoring changes.
5. Verify with `pnpm build` and `pnpm typecheck`, then add a row to the table
   above and a note under Per-app notes.

`pnpm-workspace.yaml` globs `apps/*`, so nothing else needs updating.

Reasonable candidates: CSS Modules, vanilla-extract, Panda CSS, Emotion,
styled-components, UnoCSS, inline `style` objects.
