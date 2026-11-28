---
trigger: glob
description: "Scoped rule fixture verifying quoted globs and verbatim Original exemptions."
globs: "**/*.go, cmd/**/*"
---

# Sample scoped rule

Follow project conventions across Go packages.

## Overrides

### [OVERRIDE] §1.1 sample upstream deviation

- **Original**: Upstream -> requires `foo/bar` e.g. **`bold-code`**.
- **Project rule**: Use typed configuration fields instead of string heuristics.
