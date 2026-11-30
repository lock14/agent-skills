# Agent skills collection

Reusable, cross-project AI coding agent skills under `skills/<name>/` conforming to the `agentskills.io` standard for
Antigravity, Claude Code, Codex, Cursor, and Gemini CLI across Linux, macOS, and Windows Subsystem for Linux. Each
skill pairs progressive-disclosure instructions with off-the-shelf deterministic linters rather than custom parsers.

## Quick start

```bash
# Provision mise tools and hydrate offline skill assets
make setup

# List available skills in this repository
./bin/skills list

# Install all skills or a specific skill into Antigravity or ~/.agents/skills
./bin/skills install antigravity
./bin/skills install agents --skill technical-writing

# Or install via the ecosystem npx skills CLI once published to GitHub
npx skills add lock14/agent-skills
```

## Included skills

| Skill | Entrypoint and references | Deterministic tooling |
| :--- | :--- | :--- |
| `technical-writing` | [SKILL.md](skills/technical-writing/SKILL.md), [style-guide.md](skills/technical-writing/references/style-guide.md), [surfaces.md](skills/technical-writing/references/surfaces.md), [overrides-and-sync.md](skills/technical-writing/references/overrides-and-sync.md) | `scripts/tw-lint` (`markdownlint-cli2`, `vale`, `lychee`, `committed`) |

## Managing skills across AI coding agents (`bin/skills`)

`bin/skills` discovers every `skills/<skill-name>/SKILL.md` directory in this repository and hydrates offline assets
before deployment. Run `list` to inspect available skills, `show` to print a `SKILL.md` file to `stdout`, `install` to
deploy `--all` skills by default or a `--skill` subset into a global agent directory or explicit `--dir` path, and
`uninstall` to remove installed skills and backups. Pass `--force` to overwrite an existing installation while keeping
up to three `.bak.<timestamp>` backups, or pass `--link` to create symbolic links during local skill authoring:

```bash
# Inspect available skills or print a specific SKILL.md to stdout
./bin/skills list
./bin/skills show technical-writing

# Install, symlink, or uninstall skills for Antigravity or Claude Code
./bin/skills install antigravity --force
./bin/skills install claude --skill technical-writing --link
./bin/skills uninstall claude --skill technical-writing

# Vendor selected skills into a project workspace
./bin/skills install --dir /path/to/repo/.agents/skills --skill technical-writing --force
```

### `bin/skills` subcommands and flags

| Subcommand or flag | Target or behavior |
| :--- | :--- |
| `list` | Lists all skills in `skills/*/` alongside their frontmatter descriptions |
| `show <skill-name>` | Prints `skills/<skill-name>/SKILL.md` to `stdout` |
| `install [agent]` | Installs skills to `agents` (`$HOME/.agents/skills`), `antigravity` (`$HOME/.gemini/config/skills`), `claude`, `codex`, `cursor`, or `gemini` |
| `uninstall [agent]` | Removes installed skills and `.bak.*` backups from the selected agent target |
| `--skill <name[,name...]>` | Scopes `install` or `uninstall` to specific skills; repeatable |
| `--all` | Operates on every skill in `skills/*/`; default when `--skill` is omitted |
| `--dir <path>` | Installs to or uninstalls from an explicit `<path>/<skill-name>` root |
| `--force` | Replaces existing skill directories after creating up to three `.bak.<timestamp>` backups |
| `--link` | Installs each skill as a symbolic link to `skills/<skill-name>` for live local edits |
| `-h`, `--help` | Prints command usage and exits |

## Deterministic technical writing verification (`tw-lint`)

`skills/technical-writing/scripts/tw-lint` resolves its bundled `assets/` directory via `BASH_SOURCE[0]`, merges
optional per-project `.tw-lint.yaml` settings inside `${TMPDIR:-/tmp}`, and validates documentation, pull requests, and
commits without mutating target repositories. Run `setup` once to initialize local caches and `doctor` to verify binary
readiness; run `docs` with optional `--config`, `--vocab`, `--exclude`, or `--strict` flags to lint repository
documentation; and run `commit` or `pr` with `--file`, `--stdin`, `--title`, or `--body-file` before creating commits
or pull requests:

```bash
# Initialize offline style caches and verify required binaries
./skills/technical-writing/scripts/tw-lint setup
./skills/technical-writing/scripts/tw-lint doctor

# Lint Markdown docs, llms.txt, and .github YAML files with custom vocabulary and exclusions
./skills/technical-writing/scripts/tw-lint docs /path/to/repo \
  --config /path/to/repo/.tw-lint.yaml \
  --vocab /path/to/vocab.txt \
  --exclude ".agents/skills/vendor-spec/references/**"

# Include suggestion-level and warning-level Vale prose heuristics
./skills/technical-writing/scripts/tw-lint docs --strict .

# Validate Git commit messages and pull request descriptions from files or stdin
./skills/technical-writing/scripts/tw-lint commit --file commit-msg.txt
./skills/technical-writing/scripts/tw-lint commit --stdin < commit-msg.txt
./skills/technical-writing/scripts/tw-lint pr --title "Add anchor check to linter" --body-file pr.md
```

### `tw-lint` subcommands and flags

| Subcommand or flag | Target surface | Deterministic verification behavior |
| :--- | :--- | :--- |
| `docs [paths...]` | `*.md`, `llms.txt`, `.github/*.yml` | Runs path and emoji hygiene, `markdownlint-cli2` AST and schema rules, `vale`, and `lychee` |
| `docs --config <path>` | `.tw-lint.yaml` | Loads explicit project vocabulary, exclusions, and rule overrides |
| `docs --vocab <path>` | Heading proper nouns | Appends newline-delimited proper nouns to heading capitalization exceptions |
| `docs --exclude <glob>` | Directory discovery | Skips matching relative or absolute paths; repeatable |
| `docs --strict` | `*.md` prose | Lowers Vale `MinAlertLevel` from `error` to `suggestion` |
| `commit [rev \| --file \| --stdin]` | Git commit messages | Enforces Chris Beams 50/72 imperative rules via `committed` plus path and emoji hygiene |
| `pr [--title] [--body-file \| --stdin]` | Change request and PR titles and bodies | Checks imperative title up to 72 characters, `## Summary` and `## Verification`, unwrapped prose (`MD013` off), atomic leaf bullets (`tw-atomic-bullets`), and scannable sentence limits |
| `setup [--force]` | Toolchain and caches | Installs `markdownlint-cli2`, `yaml`, and `ajv` and syncs the Vale `Google` style package |
| `doctor` | Environment readiness | Verifies `node`, `vale`, `lychee`, `committed`, `markdownlint-cli2`, and cached `Google` styles |
| `-h`, `--help` | CLI usage | Prints subcommand and flag help text |

### Enforced `technical-writing` rule categories

| Category | Off-the-shelf engine | Enforced invariants |
| :--- | :--- | :--- |
| Markdown structure and width | `markdownlint-cli2` | 120-column line limit on tracked docs (`MD013` disabled for `pr` web reflow), blank lines around blocks, tagged code fences (`MD040`), `#`-prefixed headings |
| AST typography, lists, and tables | `markdownlint-cli2` + `markdown-it` | Zero `---` dividers, one format per span, atomic leaf bullets and bounded list depth (`tw-atomic-bullets`), unbolded first-column table cells, 2+ table columns, `:` after bold run-in headings, backticked `snake_case` |
| Embedded snippets and schemas | `markdownlint-cli2` + `yaml` + `ajv` | Valid `json` and `yaml` code blocks, `AGENTS.md` (`<= 150` lines) and `.agents/rules/` (`<= 24 KB`) budgets, `agentskills.io` `SKILL.md` frontmatter, 1-level `references/` links |
| README on-ramp boundaries | `markdownlint-cli2` + `markdown-it` | Configurable `tw-readme-onramp` defaults on `README.md`: `<= 300` lines, `<= 25` rows per table, zero directory trees (`├──` or `└──`), and zero maintainer-only headings (`Architecture overview`, `Repository layout`, `Development and testing`) |
| Prose diction and headings | `vale` (`Google` + `TechnicalWriting`) | Sentence-case headings, zero Latin abbreviations, `file(s)`, prose slashes, arrows, emojis, asides, buzzwords, or personal paths; sentence-length (`>35` words) and comma-list (`>5` commas) heuristics (`--strict` suggestion, `pr` error) |
| Offline links and anchors | `lychee` | Every relative file link and intra-file or cross-file GitHub `#anchor` slug resolves on disk |
| Commit and PR hygiene | `committed` | Imperative, capitalized, unpunctuated subject targeting 50 characters (hard cap 72) and 72-column body |

## Per-project configuration (`.tw-lint.yaml`)

Add an optional `.tw-lint.yaml` file at a target repository root to declare domain proper nouns, skip vendored
third-party specifications, or tune rule severities without copying `.vale.ini` or `markdownlint` configs; see
[overrides-and-sync.md](skills/technical-writing/references/overrides-and-sync.md) for examples.

| Key | Type | Behavior |
| :--- | :--- | :--- |
| `vocab` | `string[]` | Appends domain proper nouns to heading sentence-case exceptions |
| `exclude` | `string[]` | Skips matching relative or absolute file globs during directory discovery |
| `verbatim_quote_prefixes` | `string[]` | Exempts verbatim specification quote lines from stacked-span and prose rules |
| `allow_bold_first_col` | `boolean` | Permits bold first-column table cells when `true` |
| `markdownlint` | `object` | Merges rule-level overrides into `.markdownlint-cli2.cjs` |
| `vale` | `object` | Appends rule severity overrides (`error`, `warning`, `suggestion`, `NO`) to `.vale.ini` |

## Troubleshooting

- **Missing CLI binary errors**: Run `./skills/technical-writing/scripts/tw-lint setup` (or `mise install` in this
  repository) to provision `vale`, `lychee`, `committed`, `node`, and local `npm` AST packages, then verify paths with
  `./skills/technical-writing/scripts/tw-lint doctor`.
- **Existing skill directory skipped during install**: `bin/skills install` preserves existing skill directories by
  default; pass `--force` to replace an existing installation and retain a `.bak.<timestamp>` backup.

## Contributing, security, and license

See [CONTRIBUTING.md](CONTRIBUTING.md) for skill authoring workflows and developer `Makefile` targets,
[SECURITY.md](SECURITY.md) for private vulnerability reporting, and [LICENSE](LICENSE) for Apache License 2.0 terms.
