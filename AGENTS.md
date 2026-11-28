# Repository guidelines for agent skills

This monorepo packages reusable, cross-project Agent Skills under `skills/<skill-name>/` along with deterministic
verification tooling (`vale`, `markdownlint-cli2`, `lychee`, `committed`, `shellcheck`, and `actionlint`) and the
`bin/skills` installer.

## Commands and workflow

- **Setup**: Run `make setup` to provision `mise` binaries, install `npm` AST packages, and hydrate offline assets
  across `skills/*/`.
- **Verify before completion**: Run `make check`, which executes `make lint` and `make test`, after every change. Every
  `SKILL.md`, reference file, governance file, and workflow in this repository must pass
  `./skills/technical-writing/scripts/tw-lint docs .`, `shellcheck`, and `actionlint` with zero warnings or errors.
- **Synchronize surfaces**: Whenever skills, CLI flags, lint rules, or layouts change, update `README.md`,
  `CONTRIBUTING.md`, `AGENTS.md`, `SECURITY.md`, and `llms.txt` in the same change. Bind untrusted
  `${{ github.event.* }}` values through `env:` variables in `.github/workflows/*.yml`.
- **Skill distribution**: Use `./bin/skills list`, `./bin/skills show <name>`, and
  `./bin/skills install [agent] [--skill <name> | --all]` across `agents`, `antigravity`, `claude`, `codex`, `cursor`,
  `gemini`, or `--dir <path>` targets to deploy self-contained skill directories.

## Skill architecture and invariants

- **Strict skill directory layout**: House every skill in `skills/<skill-name>/` conforming to `agentskills.io` with
  `SKILL.md` under 500 lines, a lowercase `kebab-case` `name` matching the directory name, and a third-person "what and
  when" `description`, plus optional `scripts/`, 1-level-deep `references/`, and `assets/`. Never place a `README.md`
  inside `skills/<skill-name>/`, and update the catalog table in root `README.md` whenever adding a skill.
- **Off-the-shelf libraries over custom parsers**: Delegate prose scoping to `vale` via its Goldmark AST, Markdown
  structure and token nesting to `markdownlint-cli2` via `markdown-it` tokens, YAML and JSON Schema validation to
  `yaml` and `ajv`, link and `#anchor` checks to `lychee`, and commit checks to `committed`. Never hand-roll
  regular-expression Markdown parsers.
- **Working-directory-independent, zero-mutation scripts**: Scripts under `skills/*/scripts/` must resolve their own
  `assets/` via `BASH_SOURCE[0]` rather than `$PWD`, and must write any merged configs or temporary artifacts strictly
  inside an ephemeral `${TMPDIR:-/tmp}` directory cleaned up via `trap`.
- **Test parity and path hygiene**: Every added skill, executable helper, custom Vale rule, or `markdownlint` AST rule
  must include passing and failing assertions in `tests/run_tests.sh`. Never commit personal user paths such as
  `/home/<user>`, `/Users/<user>`, or `C:\Users\<user>` outside negative test fixtures.
