"use strict";

const path = require("node:path");

const extraRuleConfig = process.env.TW_LINT_MD_OVERRIDES
  ? JSON.parse(process.env.TW_LINT_MD_OVERRIDES)
  : {};

const allowBoldFirstCol = process.env.TW_LINT_ALLOW_BOLD_FIRST_COL === "1";
const verbatimQuotePrefixes = process.env.TW_LINT_VERBATIM_PREFIXES
  ? JSON.parse(process.env.TW_LINT_VERBATIM_PREFIXES)
  : ["**Original**:", "**Original:**"];

module.exports = {
  customRules: [
    path.join(__dirname, "rules", "ast-typography-and-blocks.cjs")
  ],
  config: Object.assign(
    {
      default: false,
      MD001: true,
      MD003: { style: "atx" },
      MD004: false,
      MD009: { br_spaces: 0, strict: true },
      MD010: { code_blocks: false },
      MD011: true,
      MD012: { maximum: 1 },
      MD013: {
        line_length: 120,
        tables: false,
        headings: false,
        code_blocks: true,
        strict: false
      },
      MD018: true,
      MD019: true,
      MD022: true,
      MD023: true,
      MD024: { siblings_only: true },
      MD026: { punctuation: ".,;:!?" },
      MD031: { list_items: false },
      MD032: true,
      MD037: true,
      MD038: false,
      MD039: true,
      MD040: true,
      MD042: true,
      MD045: true,
      MD046: { style: "fenced" },
      MD048: { style: "backtick" },
      MD056: true,
      MD058: true,
      "tw-no-hr": true,
      "tw-no-stacked-formatting": {
        verbatim_quote_prefixes: verbatimQuotePrefixes
      },
      "tw-table-hygiene": {
        allow_bold_first_col: allowBoldFirstCol
      },
      "tw-run-in-heading-colon": true,
      "tw-heading-content": {
        require_subheading_intro: false
      },
      "tw-no-midword-underscore-em": {
        verbatim_quote_prefixes: verbatimQuotePrefixes
      },
      "tw-fenced-syntax": true,
      "tw-agent-frontmatter": true,
      "tw-readme-onramp": {
        max_lines: 300,
        max_table_rows: 25,
        forbid_directory_tree: true,
        forbid_maintainer_sections: true
      },
      "tw-atomic-bullets": {
        max_words: 85,
        max_sentences: 0,
        max_paragraphs: 1,
        max_depth: 3,
        verbatim_quote_prefixes: verbatimQuotePrefixes
      }
    },
    extraRuleConfig
  )
};
