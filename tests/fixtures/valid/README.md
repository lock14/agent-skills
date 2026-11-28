# Sample project documentation

Sample CLI manages local configuration files across Linux and macOS.

## Quick start

```bash
sample init --dry-run
```

```json
{
  "port": 8080,
  "read-only": true
}
```

```yaml
mode: strict
retries: 2
```

See [repository guidelines](AGENTS.md) and [configuration flags](#configuration-flags) for reference details.

## Configuration flags

Pass `--dry-run` to preview changes without writing to disk, or `--port` to bind an alternate port:

- **Dry run** (`--dry-run`): Prints planned filesystem operations to standard output without mutating files.
- **Listen port** (`--port`): Overrides the default TCP port (`8080`) for I/O and CI/CD health checks.

| Flag | Default | Behavior |
| :--- | :--- | :--- |
| `--dry-run` | `false` | Preview operations without modifying files |
| `--port` | `8080` | Bind the local HTTP health endpoint |
