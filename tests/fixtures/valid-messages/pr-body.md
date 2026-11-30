## Summary

Prior link checks skipped heading fragments, allowing stale intra-file and cross-file anchor links to merge undetected across repository documentation. This change enables offline fragment resolution in `lychee` so renamed headings fail continuous integration before merge.

- **Offline anchor validation**:
  - `scripts/tw-lint`: Pass `--include-fragments=anchor-only` so intra-file and cross-file Markdown anchors resolve against local files without network access.
  - `tests/run_tests.sh`: Add broken-anchor negative fixture assertions.

## Verification

- [x] Ran `make check` across all valid and invalid repository fixtures, confirming unwrapped change-request paragraphs pass `tw-lint pr` cleanly.
