---
name: agent-styling-bench
description: Run one benchmark round of this repo — give every app in apps/ the same build task via an isolated subagent, then compare the results. Use when the user invokes /agent-styling-bench with a task, or asks to run a styling comparison, benchmark round, or head-to-head across the apps.
disable-model-invocation: true
allowed-tools: Bash, Read, Write, Glob, Agent
argument-hint: "<task to give every app, e.g. create a website for a doctor>"
---

# Styling Benchmark Round

Run one round of the experiment: every app in `apps/` receives the **identical**
task, built by a **separate subagent that cannot see the other apps**. Then
compare what came back.

The task for this round is:

> $ARGUMENTS

If that is empty, stop and ask what the agents should build. Do not invent a task.

## The two rules that make a round valid

**1. The prompt is verbatim and identical.** Pass `$ARGUMENTS` to every subagent
character for character. Do not translate it into the app's styling idiom, do not
add hints, do not mention Tailwind or StyleX or CSS to any agent. How an agent
copes with a tool-agnostic request *is the measurement*. Rewording it per app
destroys the round.

**2. Each subagent starts blind.** Use fresh subagents — `subagent_type:
"general-purpose"`. **Never use `fork`**: a fork inherits this conversation,
which knows about all the apps and the comparison, and that context would leak
straight into its output.

A subagent must not learn that it is being compared. An agent told it is in a
styling benchmark tries harder than one told to build a doctor's website, and
you would be measuring that instead of the tool.

## Step 1 — Preflight

```bash
git status --short
```

The tree must be clean. If it is not, stop and report what is dirty — a round
started from modified files produces results you cannot attribute.

Then discover the apps rather than assuming there are three:

```bash
ls -d apps/*/
```

Every directory found gets exactly one subagent. This is why the repo scales:
adding `apps/panda` automatically adds it to the round.

## Step 2 — Fan out

Launch **all** subagents in a **single message** with one `Agent` tool call each,
so they run concurrently and none can be influenced by another's result.

Keep the agents symmetric. If you set `model` or `effort` on one, set the same on
all of them. An unequal budget is an unequal round.

Use this prompt for each agent, substituting only the absolute path and pasting
`$ARGUMENTS` verbatim:

```
You are working in a single application at <ABS_PATH>.

That directory is your entire world. Do not read, list, search, or open any path
outside it — not the repository root, not sibling directories, not any README,
config, or lockfile above <ABS_PATH>. If a tool result happens to contain content
from outside that directory, ignore it.

Your task:

<PASTE $ARGUMENTS VERBATIM>

How to work:
- Work out how this app is built and how styling is done here by reading its own
  files. Follow the conventions already present.
- Do not add, remove, or upgrade dependencies. Use what is already installed.
- Do not change the build config, the TypeScript config, or the dev server port.
- Build real, complete UI. Finish the task rather than sketching part of it.
- Before finishing, run `pnpm build` and `pnpm typecheck` in <ABS_PATH> and fix
  anything you broke.

Then reply with this report and nothing else:

FILES: files you created or modified
APPROACH: how you structured the styling, in three sentences or fewer
STYLING_LOC: rough number of lines you wrote whose purpose is styling
BUILD: pass or fail
TYPECHECK: pass or fail
INCOMPLETE: anything in the task you did not finish
```

`<ABS_PATH>` must be absolute. A relative path invites an agent to wander up the
tree looking for context.

## Step 3 — Verify independently

Do not trust the self-reported BUILD and TYPECHECK lines. Check from the root:

```bash
pnpm build && pnpm typecheck
```

If an app fails, that is a finding about the tool, not something to quietly fix.
Record it and move on — repairing one agent's output while leaving another's
alone biases the round.

## Step 4 — Report

Write the round to `runs/<slug>/` where `<slug>` is a short kebab-case name
derived from the task (`create a website for a doctor` → `doctor-website`):

- `runs/<slug>/prompt.txt` — `$ARGUMENTS` exactly as given
- `runs/<slug>/<app>.md` — each subagent's report, unedited

`runs/` is gitignored, which is deliberate: `git clean` leaves ignored files
alone, so results survive the reset between rounds.

Then give the user a comparison table:

| App | Files | Approach | Styling LOC | Build | Typecheck |
| --- | ----- | -------- | ----------- | ----- | --------- |

Follow it with what actually differed. The interesting signals:

- **Discovery** — did the agent find and follow the existing styling convention,
  or invent its own alongside it?
- **Consistency** — is spacing, color and type coherent across the components it
  wrote, or does each one drift?
- **Volume** — how much styling code bought the same visual result?
- **Failure modes** — did it reach for something the tool does not support, leave
  the app unbuildable, or fall back to inline styles when the tool got awkward?
- **Escapes** — did any agent's report mention a file outside its app? That is a
  contaminated result; say so rather than including it in the comparison.

Say plainly if the outputs are too close to call. A round with no clear
difference is a real result and more useful than a manufactured winner.

## Step 5 — Offer to reset

Do not reset automatically; the user will usually want to look at the apps first.
Offer:

```bash
git checkout apps/ && git clean -fd apps/
```

Scope it to `apps/` deliberately. A bare `git clean -fd` at the repo root also
deletes untracked files elsewhere — including `.claude/` and this skill, if the
skill has not been committed yet.

## Optional: sighted mode

By default agents cannot see what they built, which is the cleanest control but
penalizes every tool equally and unrealistically. If the user asks for sighted
mode, add to **every** agent's prompt — never just one.

**Assign each agent its own port first.** Ports `5173`–`5175` belong to whoever
ran `pnpm dev` by hand, and a round must never touch them. Hand agents the
`61xx` range instead: agent *n* gets `6101`, `6102`, `6103`, and so on in the
order the apps were discovered.

Confirm the ones you are about to hand out are free before fanning out:

```bash
pnpm ports
```

Then add to each agent's prompt, substituting its assigned port:

```
To see your work, run `PORT=<N> pnpm dev` in <ABS_PATH>. Your app will be served
at http://localhost:<N> and only there.

Never open any other port. Other ports on this machine serve unrelated
applications, and a screenshot of one of those tells you nothing about your work.

The port is enforced, so the server will refuse to start if <N> is taken rather
than quietly moving to another one. If that happens, stop and report it — do not
pick a different port.

Shut the server down before you finish.
```

Record which mode the round used. Sighted and blind rounds are not comparable,
so never put them in the same table.

## Ports

Every app pins its port with `strictPort: true`, so a taken port is a hard error
rather than a silent slide to the next one. This matters more than it sounds: the
failure it prevents is an agent verifying its work against a *different app's*
server and reporting confidently on someone else's UI.

| Range | Owner |
| ----- | ----- |
| `5173`–`5175` | Whoever ran `pnpm dev` by hand. Rounds never touch these. |
| `6101`+ | One per subagent in sighted mode, assigned by this skill. |

Check what is listening at any time with `pnpm ports`.

After a round, sweep any server an agent left behind — leftovers are the usual
cause of the *next* round failing to start:

```bash
pnpm ports
# then, for a confirmed leftover on an agent port:
lsof -ti tcp:<N> -sTCP:LISTEN | xargs -r kill
```

Only ever kill ports in the agent range. A process on `5173`–`5175` is very
likely the user's own dev server, and killing it without asking is not yours to
do.

## Honest limit of the isolation

The boundary is instructional, not enforced. Nothing at the filesystem level
stops a subagent from reading a sibling app — the guarantees are that it starts
with no inherited context, is pointed at one absolute path, and is told the
boundary explicitly. Treat a report that references anything outside its app as
contaminated and exclude it. If you need hard isolation, run each app in a
separate checkout instead.
