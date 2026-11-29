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

# Bullet prefixes exempted from prose/stacking checks because they quote upstream specs verbatim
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

Off-the-shelf linters (`markdownlint-cli2`, `vale`, `lychee`, `committed`) deterministically enforce 100% of general
Markdown structure, typography, prose diction, snippet syntax, frontmatter schemas, links, anchors, and commit
formatting. Keep project-local lint code thin and focused strictly on **domain parity**:

- **Generated catalog tables**: Provide an idempotent generator subcommand (such as `app addons build`) and assert in
  CI that the generated `README.md` table matches `catalog/*.json` byte-for-byte.
- **CLI flag and keybinding dual representation**: Parse `--help` output, Cobra command trees, or keymap definitions in
  a short unit test asserting every public flag and shortcut appears in both `README.md` prose and a `README.md` table
  row (`| ... |`).
