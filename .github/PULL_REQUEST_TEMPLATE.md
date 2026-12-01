## Summary

Explain the limitation or gap in the existing skills or tooling and why you chose this design.

## Design and architecture checklist

- [ ] **Skill layout**: Keep `SKILL.md` under 500 lines with 1-level `references/` and zero in-skill `README.md` files.
- [ ] **Off-the-shelf verification**: Delegate checks to `vale`, `markdownlint-cli2`, `lychee`, `committed`, and `ajv`.
- [ ] **Portability and zero mutation**: Resolve paths via `BASH_SOURCE[0]` and stage temp files in `${TMPDIR:-/tmp}`.
- [ ] **Strict line length**: Tracked Markdown prose, code snippets, and scripts comply with the 120-column limit.

## Verification

- [ ] Ran `make lint` and confirmed `shellcheck`, `actionlint`, and `tw-lint docs .` pass with zero warnings or errors.
- [ ] Ran `make test` and confirmed `bin/skills` lifecycle, governance, and fixture assertions pass.
- [ ] Ran `make check` end-to-end.
- [ ] Synchronized `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `SECURITY.md`, `llms.txt`, and `skills/*/SKILL.md`.
