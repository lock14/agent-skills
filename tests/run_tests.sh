#!/usr/bin/env bash
# End-to-end test suite for the skills monorepo, bin/skills, and tw-lint.

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS_CLI="$REPO_DIR/bin/skills"
TW_LINT="$REPO_DIR/skills/technical-writing/scripts/tw-lint"
FIXTURES="$REPO_DIR/tests/fixtures"

pass_count=0
fail_count=0

pass() {
  pass_count=$((pass_count + 1))
  echo "  PASS: $1"
}

fail() {
  fail_count=$((fail_count + 1))
  echo "  FAIL: $1" >&2
}

expect_pass() {
  local desc="$1"
  shift
  local out
  if out="$("$@" 2>&1)"; then
    pass "$desc"
  else
    fail "$desc (unexpected non-zero exit)"
    echo "$out" >&2
  fi
}

expect_pass_contains() {
  local desc="$1"
  local pattern="$2"
  shift 2
  local out=""
  if ! out="$("$@" 2>&1)"; then
    fail "$desc (unexpected non-zero exit)"
    echo "$out" >&2
    return
  fi
  if grep -Fq "$pattern" <<< "$out"; then
    pass "$desc"
  else
    fail "$desc (missing expected pattern '$pattern')"
    echo "    actual output: $out" >&2
  fi
}

expect_fail_contains() {
  local desc="$1"
  local pattern="$2"
  shift 2
  local out=""
  local rc=0
  out="$("$@" 2>&1)" || rc=$?
  if [ "$rc" -eq 0 ]; then
    fail "$desc (expected failure, got exit 0)"
    return
  fi
  if grep -Fq "$pattern" <<< "$out"; then
    pass "$desc"
  else
    fail "$desc (missing expected pattern '$pattern')"
    echo "    actual output: $out" >&2
  fi
}

echo "=== 1. Monorepo skill discovery and PWD-independent validation ==="
ext_tmp="$(mktemp -d "${TMPDIR:-/tmp}/skills-test.XXXXXX")"
trap 'rm -rf "$ext_tmp"' EXIT

for skill_dir in "$REPO_DIR"/skills/*; do
  [ -d "$skill_dir" ] || continue
  skill_name="$(basename "$skill_dir")"
  expect_pass "skill '$skill_name' passes tw-lint" "$TW_LINT" docs "$skill_dir"
done

expect_pass "tw-lint doctor succeeds" "$TW_LINT" doctor
self_lint_out="$(cd "$ext_tmp" && "$TW_LINT" docs "$REPO_DIR" 2>&1)"
if grep -Fq "[WARN]" <<< "$self_lint_out"; then
  fail "self-lint emitted unexpected warning"
  echo "$self_lint_out" >&2
else
  pass "self-lint from external working directory passes with zero warnings"
fi
expect_pass "valid fixture directory passes docs lint" "$TW_LINT" docs "$FIXTURES/valid"
expect_pass "valid commit message passes commit lint" "$TW_LINT" commit --file "$FIXTURES/valid-messages/commit.txt"
expect_pass "valid unwrapped PR title and body pass pr lint" \
  "$TW_LINT" pr --title "Enable offline fragment resolution in lychee" --body-file "$FIXTURES/valid-messages/pr-body.md"

echo "=== 2. Multi-skill CLI (bin/skills) lifecycle ==="
list_out="$("$SKILLS_CLI" list)"
if grep -Fq "technical-writing" <<< "$list_out"; then
  pass "skills list discovers technical-writing"
else
  fail "skills list missing technical-writing"
fi

show_out="$("$SKILLS_CLI" show technical-writing)"
if grep -Fq "name: technical-writing" <<< "$show_out"; then
  pass "skills show technical-writing prints SKILL.md"
else
  fail "skills show output missing frontmatter"
fi

expect_fail_contains "skills show rejects unknown skill" "unknown skill" \
  "$SKILLS_CLI" show nonexistent-skill

install_root="$ext_tmp/all-skills"
expect_pass "skills install --dir (default --all)" "$SKILLS_CLI" install --dir "$install_root"
expect_pass "installed technical-writing bundle runs tw-lint independently" \
  "$install_root/technical-writing/scripts/tw-lint" docs "$FIXTURES/valid"
expect_pass "skills install --skill with --force creates backup" \
  "$SKILLS_CLI" install --dir "$install_root" --skill technical-writing --force
if compgen -G "$install_root/technical-writing.bak.*" >/dev/null; then
  pass "skills install --force created timestamped backup"
else
  fail "skills install --force did not create backup"
fi
expect_pass "skills uninstall --skill cleans skill and backups" \
  "$SKILLS_CLI" uninstall --dir "$install_root" --skill technical-writing
if [ ! -e "$install_root/technical-writing" ] && ! compgen -G "$install_root/technical-writing.bak.*" >/dev/null; then
  pass "skills uninstall removed target and backups"
else
  fail "skills uninstall left artifacts behind"
fi

link_root="$ext_tmp/link-skills"
expect_pass "skills install --link" "$SKILLS_CLI" install --dir "$link_root" --link
if [ -L "$link_root/technical-writing" ]; then
  pass "skills install --link created symbolic link"
else
  fail "skills install --link did not create symlink"
fi
expect_pass "skills uninstall --all symlink" "$SKILLS_CLI" uninstall --dir "$link_root" --all

echo "=== 3. Negative rule assertions (technical-writing) ==="
expect_fail_contains "forbid horizontal rule divider" "tw-no-hr" \
  "$TW_LINT" docs "$FIXTURES/invalid/hr-divider.md"
expect_fail_contains "forbid stacked bold+code and bold+link" "tw-no-stacked-formatting" \
  "$TW_LINT" docs "$FIXTURES/invalid/stacked-spans.md"
expect_fail_contains "forbid bold first-column table cell" "tw-table-hygiene" \
  "$TW_LINT" docs "$FIXTURES/invalid/table-bold/README.md"
expect_fail_contains "forbid single-column table" "tw-table-hygiene" \
  "$TW_LINT" docs "$FIXTURES/invalid/single-col-table.md"
expect_fail_contains "forbid dash after bold run-in list heading" "tw-run-in-heading-colon" \
  "$TW_LINT" docs "$FIXTURES/invalid/run-in-dash.md"
expect_fail_contains "forbid empty section heading" "tw-heading-content" \
  "$TW_LINT" docs "$FIXTURES/invalid/empty-heading.md"
expect_fail_contains "forbid unbackticked snake_case span" "tw-no-midword-underscore-em" \
  "$TW_LINT" docs "$FIXTURES/invalid/snake-unbackticked.md"
expect_fail_contains "forbid untagged code fence" "MD040" \
  "$TW_LINT" docs "$FIXTURES/invalid/untagged-fence.md"
expect_fail_contains "forbid >120-column line in tracked Markdown doc" "MD013" \
  "$TW_LINT" docs "$FIXTURES/invalid/long-line.md"
expect_fail_contains "forbid invalid JSON code fence" "Invalid JSON" \
  "$TW_LINT" docs "$FIXTURES/invalid/invalid-json-fence.md"
expect_fail_contains "forbid invalid YAML code fence" "Invalid YAML" \
  "$TW_LINT" docs "$FIXTURES/invalid/invalid-yaml-fence.md"
expect_fail_contains "forbid unquoted '*' in rule frontmatter globs" "must be quoted" \
  "$TW_LINT" docs "$FIXTURES/invalid/unquoted-glob"
expect_fail_contains "forbid SKILL.md name mismatch with directory" "must match parent directory" \
  "$TW_LINT" docs "$FIXTURES/invalid/bad-skill"
expect_fail_contains "forbid nested >1-level skill reference link" "one level deep" \
  "$TW_LINT" docs "$FIXTURES/invalid/deep-ref"
expect_fail_contains "forbid README.md inside skill directory" "tw-skill-layout" \
  "$TW_LINT" docs "$FIXTURES/invalid/skill-readme"
expect_fail_contains "forbid maintainer section heading in README.md" "Avoid maintainer-oriented section" \
  "$TW_LINT" docs "$FIXTURES/invalid/readme-onramp/README.md"
expect_fail_contains "forbid directory tree code block in README.md" "Do not place repository directory trees" \
  "$TW_LINT" docs "$FIXTURES/invalid/readme-onramp/README.md"
expect_fail_contains "forbid >25-row lookup table in README.md" "table has 26 data rows" \
  "$TW_LINT" docs "$FIXTURES/invalid/readme-onramp/README.md"
expect_fail_contains "forbid >300-line README.md by default" "exceeds 300-line on-ramp budget" \
  "$TW_LINT" docs "$FIXTURES/invalid/readme-too-long/README.md"
expect_fail_contains "forbid multi-paragraph leaf bullet" "tw-atomic-bullets" \
  "$TW_LINT" docs "$FIXTURES/invalid/stuffed-bullets.md"
expect_fail_contains "forbid >3-level list nesting depth in docs" "List nesting depth 4 exceeds limit 3" \
  "$TW_LINT" docs "$FIXTURES/invalid/stuffed-bullets.md"

onramp_cfg="$ext_tmp/onramp-override.yaml"
cat > "$onramp_cfg" <<'EOF'
markdownlint:
  tw-readme-onramp:
    max_lines: 350
EOF
expect_pass "tw-readme-onramp allows raising max_lines via .tw-lint.yaml" \
  "$TW_LINT" docs --config "$onramp_cfg" "$FIXTURES/invalid/readme-too-long/README.md"
expect_fail_contains \
  "tw-readme-onramp partial override preserves default table and tree checks" "table has 26 data rows" \
  "$TW_LINT" docs --config "$onramp_cfg" "$FIXTURES/invalid/readme-onramp/README.md"
expect_fail_contains "forbid Title Case heading" "TechnicalWriting.Headings" \
  "$TW_LINT" docs "$FIXTURES/invalid/title-case-heading.md"
expect_fail_contains "forbid buzzwords and preambles" "TechnicalWriting.FillerAndBuzzwords" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid prose slashes" "TechnicalWriting.ProseSlashes" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid prose arrows" "TechnicalWriting.ProseArrows" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid personal paths" "contains personal path" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid decorative emojis" "TechnicalWriting.DecorativeEmoji" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid Latin e.g." "Google.Latin" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid Latin etc." "TechnicalWriting.LatinAndConnectors" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid '+' connector inside Markdown table cell" "TechnicalWriting.LatinAndConnectors" \
  "$TW_LINT" docs "$FIXTURES/invalid/table-prose-connectors.md"
expect_fail_contains "forbid prose slash inside Markdown table cell" "TechnicalWriting.ProseSlashes" \
  "$TW_LINT" docs "$FIXTURES/invalid/table-prose-connectors.md"
expect_fail_contains "forbid optional plurals file(s)" "Google.OptionalPlurals" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid parenthetical Note aside" "TechnicalWriting.ItalicAsides" \
  "$TW_LINT" docs "$FIXTURES/invalid/prose-violations.md"
expect_fail_contains "forbid broken relative link and anchor" "Cannot find" \
  "$TW_LINT" docs "$FIXTURES/invalid/broken-links.md"
expect_fail_contains "forbid non-imperative punctuated commit with personal path" "tw-hygiene" \
  "$TW_LINT" commit --file "$FIXTURES/invalid/bad-commit.txt"
expect_fail_contains "forbid PR body missing Verification section" "tw-pr-structure" \
  "$TW_LINT" pr --title "Added bad title." --body-file "$FIXTURES/invalid/bad-pr.md"
expect_fail_contains "forbid >35-word run-on sentence in PR body" "TechnicalWriting.SentenceLength" \
  "$TW_LINT" pr --title "Tighten documentation verification" --body-file "$FIXTURES/invalid/verbose-pr.md"
expect_fail_contains "forbid >5-comma embedded list in PR body" "TechnicalWriting.EmbeddedListCommas" \
  "$TW_LINT" pr --title "Tighten documentation verification" --body-file "$FIXTURES/invalid/verbose-pr.md"
expect_fail_contains "forbid paragraph-stuffed multi-item bullet in PR body" "tw-atomic-bullets" \
  "$TW_LINT" pr --title "Verify complexity bounds and fix scaling bugs" --body-file "$FIXTURES/invalid/stuffed-pr.md"
expect_pass "default docs lint keeps SentenceLength and EmbeddedListCommas non-blocking" \
  "$TW_LINT" docs "$FIXTURES/invalid/dense-prose.md"
expect_pass_contains "strict docs lint reports SentenceLength suggestion" "TechnicalWriting.SentenceLength" \
  "$TW_LINT" docs --strict "$FIXTURES/invalid/dense-prose.md"
expect_pass_contains "strict docs lint reports EmbeddedListCommas suggestion" "TechnicalWriting.EmbeddedListCommas" \
  "$TW_LINT" docs --strict "$FIXTURES/invalid/dense-prose.md"

echo "=== 4. Repository governance and workflow parity ==="
for gov_file in \
  LICENSE \
  .gitattributes \
  CONTRIBUTING.md \
  SECURITY.md \
  llms.txt \
  .github/PULL_REQUEST_TEMPLATE.md \
  .github/dependabot.yml \
  .github/ISSUE_TEMPLATE/bug_report.yml \
  .github/ISSUE_TEMPLATE/feature_request.yml \
  .github/ISSUE_TEMPLATE/config.yml \
  .github/workflows/ci.yml \
  .github/workflows/security.yml; do
  if [ -f "$REPO_DIR/$gov_file" ]; then
    pass "governance file '$gov_file' exists"
  else
    fail "missing required governance file '$gov_file'"
  fi
done

if command -v actionlint >/dev/null 2>&1; then
  expect_pass "GitHub Actions workflows pass actionlint" \
    actionlint "$REPO_DIR/.github/workflows/ci.yml" "$REPO_DIR/.github/workflows/security.yml"
fi

echo ""
echo "Summary: $pass_count passed, $fail_count failed"
[ "$fail_count" -eq 0 ]
