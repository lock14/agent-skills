# Per-repository overrides, vocabularies, and parity checks

`tw-lint` runs zero-mutation checks against any repository using its bundled configurations while supporting optional
per-project customization via `.tw-lint.yaml` and documented `[OVERRIDE]` or `[WAIVE]` rules.

## Project configuration (`.tw-lint.yaml`)

Place an optional `.tw-lint.yaml` at a repository root (or pass `--config <path>`) to declare domain proper nouns,
exclude vendored third-party specifications, or tune rule options without copying `.vale.ini` or `markdownlint` files:

```yaml
# Domain proper nouns added to Google.Headings sentence-case exceptions
vocab:
  - DSDA-Doom
  - UZDoom
  - IWAD
  - PWAD
  - OpenRCT2

# Globs skipped during directory discovery (such as vendored upstream specs)
exclude:
  - ".agents/skills/mono-tui-design/references/**"
  - "CHANGELOG.md"

# Bullet prefixes exempted from prose and stacking checks because they quote upstream specs verbatim
verbatim_quote_prefixes:
  - "**Original**:"
  - "**Original:**"

# Optional rule overrides passed to markdownlint-cli2 or Vale
allow_bold_first_col: false
markdownlint:
  MD013:
    line_length: 120
    tables: false
    code_blocks: false
  # Override README.md on-ramp defaults (or set tw-readme-onramp: false to disable)
  tw-readme-onramp:
    max_lines: 300
    max_table_rows: 25
    forbid_directory_tree: true
    forbid_maintainer_sections: true
  tw-atomic-bullets:
    max_words: 85
    max_sentences: 0
    max_paragraphs: 1
    max_depth: 3
vale:
  Google.Exclamation: warning
  # Promote strict scannability heuristics to error in docs runs when desired:
  # TechnicalWriting.SentenceLength: error
  # TechnicalWriting.EmbeddedListCommas: error
```

At runtime, `scripts/tw-lint` merges `vocab` with `assets/vale/styles/config/vocabularies/Base/accept.txt` inside an
ephemeral `${TMPDIR:-/tmp}/tw-lint.XXXXXX` directory removed on exit, leaving both `<skill-dir>` and the target
repository untouched.

## Documenting intentional deviations (`[OVERRIDE]` and `[WAIVE]`)

When a project intentionally departs from an upstream specification or house rule inside `.agents/rules/*.md`, record
each deviation explicitly so agents follow the project rule rather than "fixing" an intentional design choice:

```markdown
### [OVERRIDE] §6.3 left-aligned panel titles in top border

- **Original**: Window and panel titles MUST be centered in the top border row.
- **Project rule**: Left-align panel titles two columns after the top-left corner (`╭── Presets ──╮`).
- **Reason**: Anchors titles above left-aligned list rows across narrow and wide viewports.
```

Lines prefixed with `- **Original**:` are automatically exempted from stacked-span and prose rules by `tw-lint` so
verbatim upstream quotes remain intact and verifiable against their source specification.

## Separating general doc linting from code-to-doc parity

Off-the-shelf linters enforce Markdown structure, `README.md` on-ramp bounds, prose diction, schemas, and link or
commit checks. Keep project-local lint code thin and focused strictly on **domain parity**:

- **Generated catalog tables**: Provide an idempotent generator subcommand (such as `app addons build` or
  `make sync-themes`) and assert in CI that the generated block matches its source catalog byte-for-byte. In multi-doc
  projects, sync large generated catalogs into the owning user guide (such as `docs/customization.md`) and architecture
  spec rather than bloating `README.md`.
- **Multi-document CLI, toolchain, and keybinding parity**: Parse `--help` output, Cobra command trees, manifest files,
  or keymap definitions in a short parity script rather than forcing every lookup table into `README.md`:
  - Check conceptual prose across user guides (`README.md` plus `docs/*-guide.md` or `docs/customization.md`).
  - Check lookup table rows (`| ... |`) in `docs/reference.md` (falling back to `README.md` in single-file projects).
  - Check contributor `Makefile` dev or test targets in `CONTRIBUTING.md`, and verify `_internal` implementation hooks
    in `docs/*-architecture.md` so user-facing tables never leak internal plumbing.
