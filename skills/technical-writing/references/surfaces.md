# Surface-specific contracts and checklists

Each repository text surface serves a distinct audience and structural contract. Never leak maintainer internals or
agent instructions into end-user documentation, and synchronize all affected surfaces in the same change.

## End-user documentation (`README.md` and `docs/`)

- **Audience**: First-time users, less-technical operators, and daily practitioners of the tool or library.
- **Single-file layout (small projects, roughly 100 to 200 lines)**:
  1. Two-to-three sentence opening summary stating what the software does and which platforms it targets.
  2. Minimal quick-start command block to reach a working state.
  3. Imperative task guides for core workflows.
  4. Multi-column reference tables for CLI subcommands, flags, configuration keys, environment variables, and
     keybindings (paired with conceptual prose per Dual Representation).
  5. Focused troubleshooting for common environment or setup errors.
- **Progressive Diátaxis layout (larger or multi-subsystem projects)**: Split strictly by reader intent when a single
  README would exceed roughly 200 to 250 lines:
  - **Landing page and tutorial** (`README.md`, roughly 100 to 180 lines): Open with a plain-English summary,
    one-command install (plus the three or four everyday flags), and a short "First 5 minutes" guided tour. Finish with
    a compact documentation map and practical troubleshooting, and omit exhaustive flag tables and internal jargon.
  - **Task guides** (`docs/<workflow>.md`, typically 1 to 3 files): Plain-English How-to guides for daily workflows
    (such as `docs/ide-guide.md` and `docs/customization.md`) without internal architecture mechanics or large lookup
    tables.
  - **Unified reference** (`docs/reference.md`): One searchable lookup sheet holding all user-facing multi-column
    tables (flags, subcommands, keybindings, shortcuts, and tools) so returning users locate any fact in one `Ctrl+F`.
  - **Architecture specs** (`docs/*-architecture.md`): Deep explanation docs hosting internal mechanics, protocols,
    syntax rules, and design trade-offs relocated out of user guides.
- **Boundaries**: Exclude repository directory trees, maintainer `Makefile` targets, hidden or `_internal` subcommands,
  compiler or parser internals, test harnesses, and AI agent rules from `README.md` and user How-to guides. Place
  contributor workflows and codebase maps in `CONTRIBUTING.md`. `tw-lint` enforces configurable `README.md` ceilings
  via `tw-readme-onramp` (`<= 300` lines, `<= 25` rows per table, zero directory trees, and zero maintainer-only `##`
  headings).

## Contributor guide (`CONTRIBUTING.md`)

- **Audience**: Human open source contributors and maintainers.
- **Structure**: Prerequisites, local build and verification `Makefile` targets table, modular package architecture
  map, step-by-step developer recipes, language code-style and testing conventions, and pull request checklist.

## Agent constitution (`AGENTS.md`, `.agents/rules/*.md`, and `SKILL.md`)

- **Root agent file** (`AGENTS.md`): Single always-on entrypoint at the repository root, capped at 150 lines and
  24,000 bytes. Do not create `.agents/AGENTS.md` copies or `CLAUDE.md` symlinks. Focus on build and verification
  commands, core architectural invariants, safety boundaries, and links to scoped domain files.
- **Scoped rules** (`.agents/rules/*.md`): Capped at 24,000 bytes per file with mandatory YAML frontmatter (`trigger`
  set to `always_on`, `model_decision`, `glob`, or `manual` plus a non-empty `description`). Quote `globs` whenever `*`
  wildcards appear.
- **Agent skills** (`skills/<name>/SKILL.md` and `.agents/skills/<name>/SKILL.md`):
  - Separate distributable end-user CLI operator skills (`skills/<name>/SKILL.md`) from contributor-only workflow
    skills (`.agents/skills/<name>/SKILL.md`).
  - Conform to the `agentskills.io` specification with directories limited to `SKILL.md`, `scripts/`, `references/`,
    and `assets/` (never place a `README.md` inside a skill directory). Keep `SKILL.md` under 500 lines with a
    lowercase single-hyphen `kebab-case` `name` (`<= 64` chars) matching its parent directory, a third-person "what and
    when" `description` (`<= 1024` chars), and 1-level-deep relative links into `references/`.

## LLM index (`llms.txt`)

- Keep `llms.txt` synchronized whenever CLI commands, flags, environment variables, packages, or invariants change:
  1. `# <project-name>` title followed by a `> ...` single-sentence blockquote summary.
  2. `## Overview` and `## Quick start`.
  3. `## CLI command tree` (or public API surface) and `## CLI flags and environment variables`.
  4. `## Architecture and modular packages` (or `## Architecture and modular layout`), `## Key design invariants`, and
     `## References`.

## Change request and pull request descriptions

- **Title**: Standalone imperative sentence (capitalized, no trailing period, 72 characters or fewer) without
  Conventional Commit prefixes (`feat:`, `fix:`) unless mandated by a target repository override.
- **Body**: Follow Google CL description discipline and the Inverted Pyramid (BLUF):
  - Include lean `## Summary` and `## Verification` sections using plain-text checkboxes (`- [x]`).
  - Open `## Summary` with one or two short sentences stating the high-level limitation ("why") without listing
    individual files or defects inline.
  - Present specific changes ("what") as atomic list items (`tw-atomic-bullets`): when a group spans multiple packages,
    files, or distinct behaviors, use a category stem (`- **Group**:`) with one indented sub-bullet per item.
  - Update the description whenever follow-up commits alter behavior (for example, via `gh pr edit` on GitHub).
- **Wrapping**: Do not hard-wrap prose paragraphs or list items inside web change-request descriptions. Keep each
  paragraph or bullet on one logical line so web Markdown renderers that turn single newlines into forced `<br>` breaks
  reflow cleanly across desktop and narrow viewports; wrap only fenced code blocks within 120 columns.

## Issue templates and bug reports

- **Bug reports**: Require OS and runtime environment, numbered reproduction steps, expected behavior, and actual
  terminal output or logs.
- **Feature requests**: State the concrete user or workflow problem before proposing CLI flags or configuration
  schemas.
- **Wrapping**: Wrap tracked template files (such as YAML issue forms using folded `>-` scalars) at 120 columns, and
  keep prose paragraphs and list items unwrapped in submitted web issue bodies so web renderers reflow naturally.

## Code and review comments

- **Doc comments**: Exported packages, types, functions, and modules state their contract, complexity or constraints,
  and error or panic behavior in complete sentences (starting with the symbol name in Go).
- **Package documentation over per-package READMEs**: In library repositories, document subpackages through native
  package or module doc comments rather than per-package `README.md` files that drift from compiled examples. Examples
  include Go `// Package` comments linked from root `README.md` to `pkg.go.dev`, Rust `//!` module docs, and Python
  module docstrings.
- **Line wrapping**: Wrap source-code doc comments and prose implementation comments at 80 columns so they render
  cleanly in CLI doc viewers (`go doc`, `rustdoc`, `pydoc`) and side-by-side change-request diffs.
- **Implementation comments**: Explain non-obvious constraints, invariants, or protocol quirks ("why"), never
  line-by-line restatements of syntax ("what").
- **Review comments**: Critique code on falsifiable engineering principles; prefix non-blocking polish with `Nit:`.

## Git commit messages (Chris Beams' 7 rules)

1. Separate the subject line from the body with a blank line.
2. Target 50 characters for the subject line (hard cap 72).
3. Capitalize the subject line.
4. Omit trailing punctuation on the subject line.
5. Use the imperative mood in the subject line (`Add`, `Fix`, `Refactor`, `Remove`, never `Added` or `Fixes`).
6. Wrap body lines at 72 columns.
7. Use the body to explain what problem existed and why you chose this change rather than restating how the diff reads.
