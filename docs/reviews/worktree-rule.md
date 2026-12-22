# Worktree rule

Asked by Seif on 2026-12-22. Branch `claude/worktree-rule`, from `origin/full-stack` 7f15083. Two lines in `AGENTS.md` section 6: every task that changes files starts in its own worktree, and merged worktrees are cleaned up after asking. Docs only, no tests run.

Reviewer prompt: check `git diff origin/full-stack...origin/claude/worktree-rule` for conflicts with the rest of `AGENTS.md`.
