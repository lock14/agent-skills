## Summary

Explain the limitation or gap in the existing skills or tooling and why you chose this design.

## Design and architecture checklist

- [ ] **Skill layout**: Skills follow `agentskills.io` under `skills/<name>/SKILL.md` with `< 500` lines, 1-level
  `references/`, and zero in-skill `README.md` files.
- [ ] **Off-the-shelf verification**: Checks delegate to standard linters (`vale`, `markdownlint-cli2`, `lychee`,
  `committed`, and schema validators) rather than custom parsers.
- [ ] **Portability and zero mutation**: Scripts resolve paths via `BASH_SOURCE[0]`, use `${TMPDIR:-/tmp}` for runtime
  files, and introduce zero personal user paths.
- [ ] **Strict line length**: Tracked Markdown prose, code snippets, and scripts comply with the 120-column limit.

## Verification

- [ ] Ran `make lint` and confirmed `shellcheck`, `actionlint`, and `tw-lint docs .` pass with zero warnings or errors.
- [ ] Ran `make test` and confirmed `bin/skills` lifecycle, governance, and fixture assertions pass.
- [ ] Ran `make check` end-to-end.
- [ ] Synchronized affected surfaces across `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `SECURITY.md`, `llms.txt`, and
  `skills/*/SKILL.md`.
