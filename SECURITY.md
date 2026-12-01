# Security policy

This policy defines supported branches and private vulnerability disclosure procedures for `agent-skills`.

## Supported versions

Maintainers provide security updates for the following versions of `agent-skills`:

| Version | Supported |
| :--- | :--- |
| `main` branch | Yes |
| Older snapshots | No |

## Reporting a vulnerability

If you discover a security vulnerability in `agent-skills`, such as command injection in helper scripts, unsafe symlink
or backup handling in `bin/skills`, or dependency vulnerabilities, report it privately using these steps:

1. Never report security vulnerabilities through public GitHub issues or pull requests.
2. Submit a report via
   [GitHub Private Vulnerability Reporting](https://github.com/lock14/agent-skills/security/advisories/new) on this
   repository.
3. If private vulnerability reporting is unavailable, contact the maintainer directly through GitHub profile channels.

### What to include in your report

Include the following details to help triage and resolve the issue quickly:

- A clear description of the vulnerability and the affected skill, script, or workflow file.
- Numbered steps or a minimal command sequence to reproduce the issue.
- An impact assessment covering risks such as arbitrary command execution, unintended file overwrite, or path traversal.
- Any suggested fixes or mitigations.

### Response timeline

- Maintainers acknowledge vulnerability reports within 48 hours.
- Maintainers provide a triage status update and estimated fix timeline within 7 days.
- Once maintainers verify a fix, they publish a patch commit and coordinated security advisory.
