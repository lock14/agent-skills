# Repository guidelines for agent skills

This monorepo packages reusable, cross-project Agent Skills under `skills/<skill-name>/` alongside the `bin/skills`
installer. Verification relies on off-the-shelf deterministic tools (`vale`, `markdownlint-cli2`, `lychee`,
`committed`, `shellcheck`, and `actionlint`).

## Commands and workflow

- **Setup**: Run `make setup` to provision `mise` binaries, install `npm` AST packages, and hydrate offline assets
  across `skills/*/`.
- **Verify before completion**: Run `make check`, which executes `make lint` and `make test`, after every change. Every
  `SKILL.md`, reference file, governance file, and workflow in this repository must pass
  `./skills/technical-writing/scripts/tw-lint docs .`, `shellcheck`, and `actionlint` with zero warnings or errors.
- **Synchronize surfaces**: Update all coupled surfaces in the same change whenever skills, CLI flags, lint rules, or
  layouts change. Keep `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `SECURITY.md`, `llms.txt`, and `skills/*/SKILL.md`
  aligned. Bind untrusted `${{ github.event.* }}` values through `env:` variables in `.github/workflows/*.yml`.
- **Skill distribution**: Use `./bin/skills list`, `./bin/skills show <name>`, `./bin/skills install [agent]`, and
  `./bin/skills uninstall [agent]`. Pass `--skill <name>`, `--all`, `--force`, or `--link` across these targets:
  - Agent targets: `agents`, `antigravity`, `claude`, `codex`, `cursor`, and `gemini` (or explicit `--dir <path>`).

## Skill architecture and invariants

- **Strict skill directory layout**: House every skill in `skills/<skill-name>/` conforming to `agentskills.io` with
  `SKILL.md` under 500 lines, a lowercase `kebab-case` `name` matching the directory name, and a third-person "what and
  when" `description`, plus optional `scripts/`, 1-level-deep `references/`, and `assets/`. Never place a `README.md`
  inside `skills/<skill-name>/`, and update the catalog table in root `README.md` whenever adding a skill.
- **Off-the-shelf libraries over custom parsers**: Delegate prose scoping to `vale` via Goldmark AST, Markdown tokens
  to `markdownlint-cli2` via `markdown-it`, and schema checks to `yaml` and `ajv`. Delegate link and `#anchor` checks
  to `lychee` and commit checks to `committed`, never hand-rolled regular-expression Markdown parsers.
- **Working-directory-independent, zero-mutation scripts**: Scripts under `skills/*/scripts/` must resolve their own
  `assets/` via `BASH_SOURCE[0]` rather than `$PWD`, and must write any merged configs or temporary artifacts strictly
  inside an ephemeral `${TMPDIR:-/tmp}` directory cleaned up via `trap`.
- **Test parity and path hygiene**: Every added skill, executable helper, custom Vale rule, or `markdownlint` AST rule
  must include passing and failing assertions in `tests/run_tests.sh`. Never commit personal user paths such as
  `/home/<user>`, `/Users/<user>`, or `C:\Users\<user>` outside negative test fixtures.
