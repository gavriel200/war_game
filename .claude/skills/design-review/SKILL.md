---
name: design-review
description: Go over the user's new Design Lab picks and notes (design/choices.json), implement the requested changes, verify them visually, then archive the handled notes and mark those categories "Needs your review". Use when the user says they updated the lab / design choices / models, asks to "check the lab", or invokes /design-review.
---

# Design review: lab feedback → implementation → clean slate

The user picks and comments on visual options in the Design Lab (`/lab.html`).
Their picks and notes live in `design/choices.json`. Current notes are always
**new, unhandled requests**; handled ones are archived in each category's
`history`. Follow these steps in order. Rules from `CLAUDE.md` apply
(options first, git workflow, checks from PowerShell).

## 1. See what's new

```
npm run design -- pending     # new notes, changed picks/status since the last commit
npm run design -- list        # overview: status, pick, notes?, history count
```

If there's nothing pending, say so and stop. Otherwise summarize the requests
for the user in a short table (category · pick · request · what you'll do).

## 2. Record the picks (own commit, on master)

```
git switch master
git add design/choices.json
git commit -m "chore(design): record lab picks (<short summary>)"
git switch -c design/<short-name>
```

## 3. Implement, category by category

First read `docs/art/LAB_LESSONS.md`: every note the user has ever written, as rules. Each
change and each new option must pass it (the element, room, real growth across levels, no reused
props, no clipping, working people, no flags or numbers…).

Decide per request (see `docs/DESIGN_WORKFLOW.md`):

- **Approved pick + small tweak** ("taller trunk", "more texture", a bug like
  a flipped axe): change the chosen variant (or the shared renderer) directly.
- **Approved pick + bigger change or "give me options"**: add refined
  variants as the next `round` next to the pick; don't change their pick.
- **No pick / "none of these"**: a fresh round of ~5–6 distinct options.
- **New notes on something "final"**: treat as a change request (the lab
  reopens the category automatically).

Keep catalog ids stable, add tests to `render/catalog/catalog.test.ts` when
adding variants, and keep `npm run check` green.

## 4. Verify visually

Screenshot the lab category and the game with headless Edge (see earlier
sessions: `msedge --headless=new --screenshot ...`), using the dev URL options
(`?spin=0`, `?pose=…`, `#<category>` for the lab; `?cam=x,z,zoom`,
`?select=…`, `?skip=…`, `?nav=1` for the game). Look at the result and fix
what's off before moving on. Say honestly what you could and couldn't verify
(animation is best judged live).

## 5. Clean the slate: archive what you handled

If a note teaches something new (not already a rule in `docs/art/LAB_LESSONS.md`), add it there
with its category before archiving.

For **every category whose notes you acted on**:

```
npm run design -- resolve <category> "<one-line summary of what changed>"
```

This archives the notes into `history`, clears the boxes, sets status
`review` and shows the summary as "Updated by Claude" in the lab. Use
`--keep-status` only when archiving notes that need no re-review (e.g. stale
notes already handled earlier on a pick the user approved). Never archive
notes you didn't handle; leave them pending and tell the user why.

The lab picks this up automatically (it reloads on focus and refuses to save
over a newer file).

## 6. Commit, merge, report

```
npm run check            # PowerShell, must pass
git add -A && git commit -m "design(<area>): <what changed>"   # body: the why + feedback addressed
git switch master && git merge --no-ff design/<short-name> && git branch -d design/<short-name>
```

Then tell the user, per category: what you changed, what's marked "Needs
your review", which new options await a pick, and anything you couldn't do.
