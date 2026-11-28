## Summary

Prior link checks skipped heading fragments, allowing stale anchor links to merge undetected. This change enables
offline fragment resolution in `lychee`.

## Verification

- [x] Ran `make check` across valid and invalid fixtures.
