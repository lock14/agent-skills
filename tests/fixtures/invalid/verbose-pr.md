## Summary

Documentation across several modules drifted from the live command parser over multiple releases because contributors added new flags and changed default output paths without running an automated verification step to catch stale guidance before changes merged into the main branch. This update touches guides, references, templates, schemas, fixtures, scripts, policies, and manifests across the repository.

## Verification

- [x] Ran `make check` across all fixtures.
