## Summary

Prior link checks skipped heading fragments, allowing stale intra-file and cross-file anchor links to merge undetected across repository documentation. This change enables offline fragment resolution in `lychee` so renamed headings fail continuous integration before merge.

- **Offline anchor validation**: Enabled `--include-fragments=anchor-only` in `scripts/tw-lint` so intra-file and cross-file Markdown anchors resolve deterministically against local files without requiring network access.

## Verification

- [x] Ran `make check` across all valid and invalid repository fixtures, confirming unwrapped change-request paragraphs pass `tw-lint pr` cleanly.
