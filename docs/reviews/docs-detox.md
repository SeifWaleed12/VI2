# Docs and instruction cleanup

Asked by Seif on 2026-12-22 ("make the full detox") after an analysis of the md files.

- Branch `claude/docs-detox`, from `origin/full-stack` 68ce441.
- Docs only. No application code, config or dependency changed.

## What changed

- `AGENTS.md` cut from 453 lines to under 100; section numbers 4.1 and 4.2 kept because reviews cite them. Review flow now: one Claude reviewer session, all others authors.
- App `AGENTS.md` files cut to their specific rules; the Next.js generated block is unchanged.
- `CLAUDE.md` now imports with `@AGENTS.md`; same file added in both apps.
- `docs/WORKBOARD.md` holds open work and decisions only. The previous file is copied to `docs/archive/WORKBOARD-history.md`.
- `CATEGORY-LOCALES-DEPLOYMENT.md` became `DEPLOYMENT.md`, with the workboard checklist on top, including backup rows 17-20 from the unmerged `claude/backup-checklist`.
- `API-REFERENCE.md` deleted (stale; route files are the list). Four old snapshots moved to `docs/archive/`.
- Stale lines fixed in CATALOG-CONTRACT, INTEGRATIONS, TESTING, MVP-SCOPE. SECURITY rewritten around Vi2 specifics. Starter README replaced.

## Checks

Backticked paths in the edited docs checked for existence; no code or config reads these files. `npm run check` not run (docs only). The README setup steps were not run.

## Not verified

- Which old workboard rows were finished was judged from merged branches and files present, not by retesting. Leftover follow-ups buried in history may be missing (for example the two homepage-critique follow-ups F1/F2).
- `claude/empty-image` and `claude/redis-dev` are not merged by ancestry; their features appear present, not confirmed.
- ARCHITECTURE, DATA-OWNERSHIP, design and drafts were left as they were.

## Outside git

In the `vi2` project memory folder: removed the "Claude writes, GPT reviews" and "Ponytail while coding" notes (the plugin already loads Ponytail) and added a review-workflow note.

## Prompt for the reviewer

Review `claude/docs-detox` against `origin/full-stack` (docs only). Check that no rule, owner decision, open task or deploy step was lost: compare the new `AGENTS.md` files and `docs/WORKBOARD.md` with the old ones. Write findings to `docs/reviews/docs-detox-review-1.md`.
