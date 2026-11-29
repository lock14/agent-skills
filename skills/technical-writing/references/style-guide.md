# Technical writing principles and typography guide

Engineer technical documentation for cognitive efficiency, scannability, and long-term accuracy. These five principles
synthesize the Google Developer Documentation Style Guide, Matthew Butterick's *Practical Typography*, Diátaxis, and
Barbara Minto's *Pyramid Principle*.

## Principle I: intent-driven architecture (Diátaxis and macro-to-micro flow)

Separate documentation by reader intent rather than mixing tutorials, lookup tables, and design rationale in one
narrative stream:

- **Quick start (Tutorial)**: The shortest command sequence to reach a working state. Omit edge cases, alternative
  flags, and design history.
- **Task guides (How-to)**: Goal-oriented recipes written in the imperative mood for readers who know the basics.
- **Lookup tables (Reference)**: Austere, factual tables and schemas mirroring the codebase without narrative filler.
- **Architecture (Explanation)**: System topology, design rationale, and trade-offs ("why"), ordered from macro mental
  model down to concrete toolchains:
  - **Tier 1 (mental model and topology)**: System purpose, spatial or component boundaries, and data ownership.
  - **Tier 2 (structural layers)**: Conceptual decoupling, precedence hierarchies, and behavioral contracts.
  - **Tier 3 (runtime mechanics)**: Execution lifecycles, concurrency, state transitions, and failure recovery.
  - **Tier 4 (toolchains and integrations)**: Concrete binaries, plugin bindings, schemas, and OS integrations.

## Principle II: dual representation rule (prose and lookup tables)

- Interactive keybindings, CLI flags, subcommands, and environment variables must never exist exclusively inside
  paragraph prose.
- Represent each surface in two places:
  - **Conceptually**: Within its workflow or structural section, explaining when to use it, why it exists, and how
    options interact.
  - **Tabularly**: Within a dedicated reference table using sentence-case column headers for fast scanning.
- Reserve Markdown tables strictly for genuine two-dimensional data (items sharing three or more attributes, or
  structured key-value schemas). Never create single-column tables.

## Principle III: the non-accretion rule (holistic maintenance)

- When introducing or changing features, never append an isolated bullet or trailing note to the end of a section.
- Re-read the surrounding section as a whole, weave the update into its proper tier or reference table, and prune
  superseded statements so the document reads like a single cohesive draft.

## Principle IV: high information density and zero fluff

- **Zero marketing or conversational filler**: Omit hype terms (`seamlessly`, `effortlessly`, `blazing fast`) and
  preambles (`Note that...`, `It is worth mentioning...`, `In this section we...`).
- **Concrete semantic payload**: State exact technical nouns, CLI flags, file paths, exit codes, and deterministic
  present-tense runtime behaviors rather than vague future-tense promises (`will`).
- **Inverted Pyramid (BLUF)**: Lead every section, summary, or change description with one or two concise sentences
  stating the high-level problem or takeaway, then reveal supporting specifics in layers below.
- **One idea per sentence**: Limit each sentence to a single primary thought (targeting roughly 15 to 25 words) rather
  than chaining multiple clauses and nested sub-lists with commas or `and`.
- **Convert embedded lists to bullets**: Extract inline inventories of three or more multi-word items into a scannable
  vertical bulleted list introduced by a short lead-in sentence. State the category in the lead sentence and place the
  specific items strictly in the bullets (progressive disclosure without redundancy).
- **User readability versus internal mechanics**: Keep user-facing guides scannable; avoid chaining long lists of
  internal variable names, AST S-expressions, or hex codes in `README.md` prose when they belong in `CONTRIBUTING.md`,
  `AGENTS.md`, or `docs/`.
- **Zero aspirational documentation**: Document only behavior verified against the current codebase.

## Principle V: typography and formatting restraint

- **One format per span**: Never combine bold, italics, code font, or hyperlinks on the same text (clickable code
  references such as `` [`embed.go`](embed.go) `` are allowed, whereas bolded code, italic code, bolded links, italic
  links, and bold-italics are forbidden).
- **Strict role separation**:
  - **Code font**: Use backticks strictly for literal code, CLI commands, flags, file paths, configuration keys, and
    keyboard shortcuts. Keep sentence punctuation outside backticks, and always backtick `snake_case` identifiers.
  - **Bold**: Use `**...**` strictly for UI labels and run-in headings at the start of list items followed by a colon
    (`:`). Never follow a run-in heading with a dash, never bold mid-sentence clauses, and never bold first-column
    table cells in user or contributor documentation.
  - **Italics**: Use `*...*` or `_..._` strictly when defining a term on first use or citing standalone work titles.
- **Headings**: Use sentence case for all titles, headings, and table column headers (capitalizing only the first word
  and proper nouns), omit trailing punctuation, surround every heading with blank lines, and never leave a heading
  empty before a sibling heading.
- **No horizontal section dividers**: Never place `---` thematic breaks between sections; headings provide hierarchy.
- **No decorative symbols, abbreviations, or prose connectors**:
  - Omit decorative emojis and GitHub shortcodes.
  - Write "for example" or "such as", "that is", "and more", and "versus" instead of `e.g.`, `i.e.`, `etc.`, or `vs.`.
  - Write plain verbs ("maps to", "resolves to", "takes precedence over") instead of ASCII or LaTeX arrows.
  - Write "or" and "and" instead of slashes (`/`), ampersands (`&`), or plus signs (`+`) in prose.
- **Clean punctuation and lists**:
  - Keep parentheses short, never nest them, avoid optional plurals such as `file(s)`, and omit italic parenthetical
    asides (`*(Note: ...)*`); state important details as normal sentences or `> [!IMPORTANT]` hazard callouts.
  - Use unspaced em-dashes (`—`) sparingly for clause breaks and "to" for numeric ranges in prose.
  - Use numbered lists strictly for sequential steps and bulleted lists for unordered sets, maintaining parallel
    grammatical structure.
  - Wrap text according to its rendering medium: wrap tracked repository Markdown files and fenced code blocks at 120
    columns (where CommonMark collapses single newlines into spaces), wrap VCS commit bodies at 72 columns, and leave
    prose paragraphs and list items unwrapped in web change-request and issue descriptions (where web Markdown renderers
    convert single newlines into forced `<br>` breaks).
  - Tag every opening fenced code block with a language identifier and ensure embedded `json` and `yaml` blocks parse.

```markdown
# Bad (stacked formatting, prose slash, Latin abbreviation, arrow, and dash separator)
- **`--config`** - Reads JSON/YAML settings (e.g. `~/.app/config.json`) -> overrides defaults.

# Good (single format per span, colon separator, plain English verbs and conjunctions)
- **Configuration path** (`--config`): Reads JSON or YAML settings (such as `$HOME/.config/app/config.json`) and
  overrides built-in defaults.
```
