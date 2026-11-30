# Contributing to sample project

This guide explains the repository layout and internal architecture for contributors.

## Architecture overview

The CLI reads configuration files and validates them against local schemas before writing output.

```text
sample/
├── bin/
│   └── sample
└── lib/
    └── validator.js
```
