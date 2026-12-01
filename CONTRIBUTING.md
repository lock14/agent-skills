# Contributing to agent-skills

This guide covers repository design principles, directory layout, skill authoring workflows, deterministic lint rule
development, testing requirements, and pull request conventions for `github.com/lock14/agent-skills`.

## Repository design principles

All contributions must uphold four core invariants:

- **Self-contained portable skills**: Every distributable skill lives inside `skills/<skill-name>/` conforming to
  `agentskills.io` with `SKILL.md` under 500 lines, a lowercase single-hyphen `kebab-case` `name` matching the
  directory name, and a third-person "what and when" `description`, plus optional `scripts/`, 1-level-deep conditional
  `references/`, and `assets/`. Never place a `README.md`, `Makefile`, or test fixture inside `skills/<skill-name>/`.
- **Off-the-shelf verification over custom parsers**: Delegate prose scoping to `vale` via its Goldmark AST, Markdown
  structure and token nesting to `markdownlint-cli2` via `markdown-it` tokens, and YAML or JSON Schema validation to
  `yaml` and `ajv`. Delegate offline link and `#anchor` checks to `lychee`, commit checks to `committed`, shell
  analysis to `shellcheck`, and workflow checks to `actionlint`, never regular-expression Markdown or YAML parsers.
- **Working-directory-independent, zero-mutation execution**: Executable helpers under `skills/*/scripts/` and `bin/`
  must resolve sibling `assets/` directories via `BASH_SOURCE[0]` rather than `$PWD`. Any merged configuration or
  runtime workspace must live inside an ephemeral `${TMPDIR:-/tmp}` directory cleaned up via `trap`, leaving both
  `<skill-dir>` and target repositories untouched.
- **Portability and backup safety**: Never commit personal user paths such as `/home/<user>`, `/Users/<user>`, or
  `C:\Users\<user>` outside negative test fixtures. Skill installations via `bin/skills install --force` must stage
  copies before replacement and retain at most `MAX_BACKUPS=3` timestamped `.bak.<timestamp>` backups per skill.

## Architecture and modular layout

```mermaid
flowchart TD
    subgraph Repo ["agent-skills repository root"]
        CLI["bin/skills\n(list, show, install, uninstall)"]
        Make["Makefile and .mise.toml\n(setup, lint, test, check)"]
        Tests["tests/run_tests.sh\n(valid and invalid fixtures)"]
        Gov[".github/ workflows and templates\n(CI, Security, Dependabot)"]
    end

    subgraph Skills ["skills/ distributable container"]
        TW["skills/technical-writing/\n(SKILL.md, scripts/tw-lint, references/, assets/)"]
        Next["skills/<future-skill>/\n(SKILL.md, scripts/, references/, assets/)"]
    end

    subgraph Targets ["Agent skill destinations"]
        AgentsDir["~/.agents/skills/<name>"]
        AGYDir["~/.gemini/config/skills/<name>"]
        ClaudeDir["~/.claude/skills/<name>"]
        NPX["npx skills add lock14/agent-skills"]
    end

    Make --> CLI
    Make --> Tests
    Tests --> TW
    CLI --> Skills
    Skills --> AgentsDir
    Skills --> AGYDir
    Skills --> ClaudeDir
    Skills --> NPX
```

```text
agent-skills/
├── .editorconfig                   # 120-column line limit, UTF-8, LF line endings
├── .gitattributes                  # LF normalization and archive export-ignore rules
├── .gitignore                      # Ignores node_modules, cached Vale packages, and *.bak.*
├── .mise.toml                      # Reproducible CLI toolchain (vale, lychee, committed, node, shellcheck, actionlint)
├── .tw-lint.yaml                   # Excludes tests/fixtures/** and promotes strict prose checks on this repo
├── .github/                        # CI and security workflows, Dependabot, and issue or PR templates
├── AGENTS.md                       # Concise (< 150 lines) agent constitution for this repository
├── CONTRIBUTING.md                 # Human contributor guide and how-to workflows
├── LICENSE                         # Apache License 2.0
├── Makefile                        # Developer task facade (list, setup, lint, test, check, install, uninstall)
├── README.md                       # User catalog, bin/skills reference, and tw-lint usage guide
├── SECURITY.md                     # Private vulnerability disclosure policy
├── llms.txt                        # LLM index of commands, flags, layout, and invariants
├── bin/
│   └── skills                      # Cross-agent skill discovery, stdout viewer, installer, and uninstaller
├── skills/                         # Pure container of self-contained Agent Skills
│   └── technical-writing/          # Technical writing skill and deterministic linter bundle
│       ├── SKILL.md                # Progressive-disclosure playbook (author, audit, and commit or PR modes)
│       ├── scripts/
│       │   └── tw-lint             # Read-only orchestrator wrapping markdownlint-cli2, vale, lychee, committed
│       ├── references/             # On-demand guides (style-guide.md, surfaces.md, overrides-and-sync.md)
│       └── assets/                 # Static configs, JSON Schemas, Vale YAML rules, and AST token rules
└── tests/
    ├── run_tests.sh                # Automated monorepo, installer, governance, and rule fixture test suite
    └── fixtures/                   # Positive (valid/) and negative (invalid/) verification fixtures
```

## Developer how-to guides

### Adding a new agent skill

1. Create `skills/<skill-name>/SKILL.md` using lowercase `kebab-case` for `<skill-name>`:
   ```yaml
   ---
   name: my-new-skill
   description: >-
     Perform X and verify Y using Z. Use when the user asks to configure, audit, or troubleshoot X.
   license: Apache-2.0
   compatibility: >-
     Works across Antigravity, Claude Code, Codex, Cursor, and Gemini CLI.
   metadata:
     author: lock14
     version: "0.1.0"
   ---
   ```
   - Keep `SKILL.md` concise (`< 500` lines, ideally `80` to `150` lines) and omit redundant "When to use" prose in the
     body because the YAML `description` handles activation.
   - Move detailed lookup tables or manuals into 1-level-deep files under `skills/<skill-name>/references/` with
     explicit conditional load triggers in `SKILL.md`.
   - Place deterministic validation or automation helpers in `skills/<skill-name>/scripts/` (resolving paths via
     `BASH_SOURCE[0]`) and static configs or schemas in `skills/<skill-name>/assets/`. If assets require one-time
     local hydration before installation, expose an idempotent `skills/<skill-name>/scripts/setup` executable.
2. Add the skill to the catalog table in `README.md` and document its entrypoint in `llms.txt`.
3. Add positive and negative test coverage in `tests/run_tests.sh`.
4. Verify discovery and run the full check pipeline:
   ```bash
   ./bin/skills list
   make check
   ```

### Adding or tuning a `technical-writing` lint rule

1. Choose the appropriate off-the-shelf layer rather than writing regular-expression Markdown parsers:
   - **Prose diction, capitalization, or banned phrases**: Add or edit a declarative YAML rule in
     `skills/technical-writing/assets/vale/styles/TechnicalWriting/*.yml`; Vale's Goldmark AST automatically skips
     inline `code` and fenced `pre` blocks.
   - **Markdown structure, token nesting, or frontmatter schemas**: Inspect pre-parsed `params.parsers.markdownit`
     tokens or `ajv` JSON Schemas in
     `skills/technical-writing/assets/markdownlint/rules/ast-typography-and-blocks.cjs`.
2. Add a compliant example to `tests/fixtures/valid/` and a targeted violation fixture to `tests/fixtures/invalid/`.
3. Assert the new rule in `tests/run_tests.sh` and run `make check`.

## Development setup and Makefile targets

### Prerequisites

- `mise` (`https://mise.run`) for provisioning pinned `vale`, `lychee`, `committed`, `node`, `shellcheck`, and
  `actionlint` binaries
- GNU Bash 4.0 or newer, GNU Make, and Git

### Developer Makefile targets

Run `make setup` once to hydrate toolchains and offline style caches, then run `make check` (`make lint` followed by
`make test`) before every commit. Pass `AGENT=<target>` (default `agents`) and optional `SKILL=<name>` to `make install`
or `make uninstall` when testing local agent deployments:

| Target | Command | Description |
| :--- | :--- | :--- |
| `make list` | `./bin/skills list` | Lists all skills in `skills/*/` with descriptions |
| `make setup` | `./skills/technical-writing/scripts/tw-lint setup` | Installs `mise` tools, `npm` AST packages, and Vale `Google` styles |
| `make lint` | `shellcheck`, `actionlint`, and `tw-lint docs .` | Runs shell, workflow, Markdown, prose, schema, and link checks |
| `make test` | `./tests/run_tests.sh` | Runs installer lifecycle, governance, and positive and negative rule suites |
| `make check` | `make lint` and `make test` | Runs the complete verification pipeline |
| `make install` | `./bin/skills install $(AGENT) [--skill \| --all] --force` | Installs all skills or `SKILL=<name>` into the `AGENT` target |
| `make uninstall` | `./bin/skills uninstall $(AGENT) [--skill \| --all]` | Removes installed skills and `.bak.*` backups from `AGENT` |
| `make help` | Target list | Prints available developer targets |

## Coding, workflow, and documentation standards

- **Shell scripts**: Start every script with `#!/usr/bin/env bash` and `set -euo pipefail`, avoid piping multi-kilobyte
  variables into early exiting consumers (`grep -q`), and pass `shellcheck` with zero warnings.
- **Node.js AST and schema helpers**: Use CommonJS (`"use strict"`), strict 120-column line limits, and pinned
  off-the-shelf packages (`markdownlint-cli2`, `yaml`, `ajv`).
- **GitHub Actions security**: Declare least-privilege `permissions:` (`contents: read` by default), bind untrusted
  `${{ github.event.* }}` values through `env:` variables rather than interpolating them inside `run:` scripts, and
  validate all workflows with `actionlint`.
- **Mandatory surface synchronization**: Update all coupled documentation surfaces in the same pull request whenever
  skills, CLI flags, lint rules, or layouts change. Keep `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `SECURITY.md`,
  `llms.txt`, and `skills/*/SKILL.md` synchronized.

## Pre-completion verification and pull request guidelines

Before opening or updating a pull request, verify that `make check` exits `0`:

```bash
make setup
make check
```

1. **Imperative commits**: Follow Chris Beams' 7 rules with an imperative, capitalized, unpunctuated subject of 50
   characters or fewer (hard cap 72). Separate the subject with a blank line from a 72-column body explaining why you
   made the change, and validate locally via `./skills/technical-writing/scripts/tw-lint commit HEAD`.
2. **Path hygiene**: Confirm `git diff` introduces zero personal user paths or untracked temporary files.
3. **Pull request template**: Complete `.github/PULL_REQUEST_TEMPLATE.md` covering `## Summary`, the design checklist,
   and `## Verification`, and update the PR body via `gh pr edit` if follow-up commits alter scope.
