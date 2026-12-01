"use strict";

const fs = require("node:fs");
const path = require("node:path");
const Ajv = require("ajv");
const YAML = require("yaml");

const ruleSchema = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "schemas", "agent-rule.schema.json"), "utf8")
);
const skillSchema = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "schemas", "agent-skill.schema.json"), "utf8")
);

const ajv = new Ajv({ allErrors: true, strict: false });
const validateRuleSchema = ajv.compile(ruleSchema);
const validateSkillSchema = ajv.compile(skillSchema);

const MAX_ROOT_AGENTS_LINES = 150;
const MAX_SCOPED_RULE_BYTES = 24000;
const MAX_SKILL_LINES = 500;
const DEFAULT_README_MAX_LINES = 300;
const DEFAULT_README_MAX_TABLE_ROWS = 25;
const DEFAULT_BULLET_MAX_WORDS = 85;
const DEFAULT_BULLET_MAX_SENTENCES = 0;
const DEFAULT_BULLET_MAX_PARAGRAPHS = 1;
const DEFAULT_LIST_MAX_DEPTH = 3;

const MAINTAINER_H2_HEADINGS = new Set([
  "architecture overview",
  "internal architecture",
  "architecture and layout",
  "architecture and modular layout",
  "repository layout",
  "repository structure",
  "directory layout",
  "directory structure",
  "codebase layout",
  "codebase structure",
  "development and testing",
  "development setup",
  "developer workflow",
  "developer workflows"
]);

const DIR_TREE_RE = /[├└]──/;
const SNAKE_EM_RE = /\b[A-Za-z0-9]+_[^_\n`]*[\s,;:/][^_\n`]*_[A-Za-z0-9]+\b/;

function normalizeSlashPath(filePath) {
  return String(filePath || "").replace(/\\/g, "/");
}

function isVerbatimOriginalLine(line, prefixes) {
  const trimmed = String(line || "").trim().replace(/^[*-]\s+/, "");
  const activePrefixes = Array.isArray(prefixes) && prefixes.length > 0
    ? prefixes
    : ["**Original**:", "**Original:**"];
  return activePrefixes.some((p) => trimmed.startsWith(p));
}

function isStrictTableDoc(normPath) {
  const base = path.posix.basename(normPath);
  return (
    base === "README.md" ||
    base === "CONTRIBUTING.md" ||
    normPath.includes("/docs/") ||
    normPath.startsWith("docs/")
  );
}

function isQuotedYamlScalar(rawVal) {
  const s = String(rawVal || "").trim();
  return (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  );
}

function extractInlinePlainText(inlineTok) {
  if (!inlineTok) return "";
  if (!Array.isArray(inlineTok.children) || inlineTok.children.length === 0) {
    return String(inlineTok.content || "");
  }
  return inlineTok.children
    .filter((c) => c.type === "text" || c.type === "code_inline")
    .map((c) => c.content)
    .join("");
}

const twNoHr = {
  names: ["tw-no-hr"],
  description: "Disallow horizontal rule section dividers in Markdown body",
  tags: ["typography", "hr"],
  parser: "markdownit",
  function: function twNoHrRule(params, onError) {
    for (const token of params.parsers.markdownit.tokens) {
      if (token.type === "hr") {
        onError({
          lineNumber: token.lineNumber,
          detail: "Do not use horizontal rule dividers ('---'); rely on headings for section hierarchy."
        });
      }
    }
  }
};

const twNoStackedFormatting = {
  names: ["tw-no-stacked-formatting"],
  description: "Disallow combining bold, italics, inline code, or links on the same span",
  tags: ["typography", "emphasis"],
  parser: "markdownit",
  function: function twNoStackedFormattingRule(params, onError) {
    const prefixes = params.config && params.config.verbatim_quote_prefixes;
    for (const token of params.parsers.markdownit.tokens) {
      if (token.type !== "inline" || !Array.isArray(token.children)) {
        continue;
      }
      const stack = [];
      let reportedLine = -1;
      for (const child of token.children) {
        const lineNum = child.lineNumber || token.lineNumber;
        if (isVerbatimOriginalLine(params.lines[lineNum - 1], prefixes)) {
          continue;
        }
        if (child.type === "strong_open") {
          if (stack.length > 0 && reportedLine !== lineNum) {
            reportedLine = lineNum;
            onError({
              lineNumber: lineNum,
              detail: `Do not stack bold inside ${stack[stack.length - 1]} formatting (one format per span).`,
              context: child.line
            });
          }
          stack.push("bold");
        } else if (child.type === "strong_close") {
          const idx = stack.lastIndexOf("bold");
          if (idx >= 0) stack.splice(idx, 1);
        } else if (child.type === "em_open") {
          if (stack.length > 0 && reportedLine !== lineNum) {
            reportedLine = lineNum;
            onError({
              lineNumber: lineNum,
              detail: `Do not stack italics inside ${stack[stack.length - 1]} formatting (one format per span).`,
              context: child.line
            });
          }
          stack.push("italic");
        } else if (child.type === "em_close") {
          const idx = stack.lastIndexOf("italic");
          if (idx >= 0) stack.splice(idx, 1);
        } else if (child.type === "link_open") {
          if (stack.length > 0 && reportedLine !== lineNum) {
            reportedLine = lineNum;
            onError({
              lineNumber: lineNum,
              detail: `Do not wrap a hyperlink inside ${stack[stack.length - 1]} formatting (one format per span).`,
              context: child.line
            });
          }
          stack.push("link");
        } else if (child.type === "link_close") {
          const idx = stack.lastIndexOf("link");
          if (idx >= 0) stack.splice(idx, 1);
        } else if (child.type === "code_inline") {
          // Allow [`code`](url) clickable code references, while forbidding
          // bold or italic inline code.
          const forbiddenOuter = stack.find((k) => k === "bold" || k === "italic");
          if (forbiddenOuter && reportedLine !== lineNum) {
            reportedLine = lineNum;
            onError({
              lineNumber: lineNum,
              detail: `Do not nest inline code inside ${forbiddenOuter} formatting (one format per span).`,
              context: child.content
            });
          }
        }
      }
    }
  }
};

const twTableHygiene = {
  names: ["tw-table-hygiene"],
  description: "Enforce multi-column tables and unbolded first-column cells in user and contributor docs",
  tags: ["tables", "typography"],
  parser: "markdownit",
  function: function twTableHygieneRule(params, onError) {
    const normPath = normalizeSlashPath(params.name);
    const allowBoldFirstCol = Boolean(params.config && params.config.allow_bold_first_col);
    const checkBoldFirstCol = !allowBoldFirstCol && isStrictTableDoc(normPath);

    const tokens = params.parsers.markdownit.tokens;
    let inThead = false;
    let inTbody = false;
    let thCount = 0;
    let tableLine = 1;
    let colIdx = -1;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === "table_open") {
        tableLine = tok.lineNumber;
        thCount = 0;
      } else if (tok.type === "thead_open") {
        inThead = true;
      } else if (tok.type === "thead_close") {
        inThead = false;
        if (thCount > 0 && thCount < 2) {
          onError({
            lineNumber: tableLine,
            detail: "Do not use single-column tables; use a list instead (tables require 2+ columns)."
          });
        }
      } else if (tok.type === "th_open" && inThead) {
        thCount++;
      } else if (tok.type === "tbody_open") {
        inTbody = true;
      } else if (tok.type === "tbody_close") {
        inTbody = false;
      } else if (tok.type === "tr_open" && inTbody) {
        colIdx = -1;
      } else if (tok.type === "td_open" && inTbody) {
        colIdx++;
        if (colIdx === 0 && checkBoldFirstCol) {
          const inlineTok = tokens[i + 1];
          if (inlineTok && inlineTok.type === "inline" && Array.isArray(inlineTok.children)) {
            const kids = inlineTok.children.filter(
              (c) => !(c.type === "text" && c.content.trim() === "")
            );
            if (
              kids.length >= 3 &&
              kids[0].type === "strong_open" &&
              kids[kids.length - 1].type === "strong_close"
            ) {
              // Ensure strong_open at index 0 closes at the end rather than
              // closing and reopening mid-cell.
              let depth = 0;
              let closesAtEnd = true;
              for (let k = 0; k < kids.length; k++) {
                if (kids[k].type === "strong_open") depth++;
                else if (kids[k].type === "strong_close") {
                  depth--;
                  if (depth === 0 && k < kids.length - 1) {
                    closesAtEnd = false;
                    break;
                  }
                }
              }
              if (closesAtEnd) {
                onError({
                  lineNumber: inlineTok.lineNumber || tok.lineNumber,
                  detail: "Do not bold first-column table cells; use plain text or inline code spans.",
                  context: inlineTok.content
                });
              }
            }
          }
        }
      }
    }
  }
};

const twRunInHeadingColon = {
  names: ["tw-run-in-heading-colon"],
  description: "Require a colon rather than a dash after bold run-in list headings",
  tags: ["lists", "typography"],
  parser: "markdownit",
  function: function twRunInHeadingColonRule(params, onError) {
    const tokens = params.parsers.markdownit.tokens;
    let awaitingFirstInline = false;
    for (const tok of tokens) {
      if (tok.type === "list_item_open") {
        awaitingFirstInline = true;
        continue;
      }
      if (tok.type === "list_item_close") {
        awaitingFirstInline = false;
        continue;
      }
      if (!awaitingFirstInline || tok.type !== "inline" || !Array.isArray(tok.children)) {
        continue;
      }
      awaitingFirstInline = false;
      const kids = tok.children.filter(
        (c) => !(c.type === "text" && c.content === "")
      );
      if (kids.length >= 3 && kids[0].type === "strong_open") {
        let closeIdx = -1;
        for (let k = 1; k < kids.length; k++) {
          if (kids[k].type === "strong_close") {
            closeIdx = k;
            break;
          }
        }
        if (closeIdx > 0 && closeIdx + 1 < kids.length && kids[closeIdx + 1].type === "text") {
          const afterText = kids[closeIdx + 1].content;
          if (/^\s*(?:[-–—])\s+/.test(afterText)) {
            onError({
              lineNumber: tok.lineNumber,
              detail: "Follow bold run-in list headings with a colon (':'), never a dash.",
              context: tok.line
            });
          }
        }
      }
    }
  }
};

const twHeadingContent = {
  names: ["tw-heading-content"],
  description: "Disallow empty headings with no body content before the next same-or-higher heading",
  tags: ["headings", "structure"],
  parser: "markdownit",
  function: function twHeadingContentRule(params, onError) {
    const requireSubheadingIntro = Boolean(params.config && params.config.require_subheading_intro);
    const tokens = params.parsers.markdownit.tokens;
    let pending = null;

    for (const tok of tokens) {
      if (tok.type === "heading_open") {
        const level = Number.parseInt(tok.tag.slice(1), 10);
        if (pending) {
          const isEmptySiblingOrHigher = level <= pending.level;
          const isEmptyParent = requireSubheadingIntro && (pending.level === 2 || pending.level === 3);
          if (isEmptySiblingOrHigher || isEmptyParent) {
            onError({
              lineNumber: pending.lineNumber,
              detail: `Heading '${pending.tag}' is immediately followed by '${tok.tag}' with no content.`
            });
          }
        }
        pending = { level, tag: tok.tag, lineNumber: tok.lineNumber, insideHeading: true };
      } else if (tok.type === "heading_close") {
        if (pending) pending.insideHeading = false;
      } else if (pending && !pending.insideHeading) {
        pending = null;
      }
    }
  }
};

const twNoMidwordUnderscoreEm = {
  names: ["tw-no-midword-underscore-em"],
  description: "Catch unbackticked snake_case identifiers across tokens",
  tags: ["code", "typography"],
  parser: "markdownit",
  function: function twNoMidwordUnderscoreEmRule(params, onError) {
    const prefixes = params.config && params.config.verbatim_quote_prefixes;
    for (const tok of params.parsers.markdownit.tokens) {
      if (tok.type !== "inline" || !Array.isArray(tok.children)) continue;
      for (const child of tok.children) {
        if (child.type !== "text") continue;
        const lineNum = child.lineNumber || tok.lineNumber;
        if (isVerbatimOriginalLine(params.lines[lineNum - 1], prefixes)) continue;
        const m = SNAKE_EM_RE.exec(child.content);
        if (m) {
          onError({
            lineNumber: lineNum,
            detail: `Wrap snake_case identifiers in backticks ('${m[0]}').`,
            context: m[0]
          });
        }
      }
    }
  }
};

const twFencedSyntax = {
  names: ["tw-fenced-syntax"],
  description: "Validate JSON and YAML syntax inside fenced code blocks",
  tags: ["code", "syntax"],
  parser: "markdownit",
  function: function twFencedSyntaxRule(params, onError) {
    for (const tok of params.parsers.markdownit.tokens) {
      if (tok.type !== "fence") continue;
      const info = String(tok.info || "").trim().split(/\s+/)[0].toLowerCase();
      if (info === "json") {
        try {
          JSON.parse(tok.content);
        } catch (err) {
          onError({
            lineNumber: tok.lineNumber,
            detail: `Invalid JSON in fenced code block: ${err.message}`
          });
        }
      } else if (info === "yaml" || info === "yml") {
        const docs = YAML.parseAllDocuments(tok.content);
        for (const doc of docs) {
          if (doc.errors && doc.errors.length > 0) {
            onError({
              lineNumber: tok.lineNumber,
              detail: `Invalid YAML in fenced code block: ${doc.errors[0].message.split("\n")[0]}`
            });
            break;
          }
        }
      }
    }
  }
};

const twAgentFrontmatter = {
  names: ["tw-agent-frontmatter"],
  description: "Enforce AGENTS.md and .agents budgets, frontmatter JSON Schemas, and agentskills.io constraints",
  tags: ["agents", "frontmatter"],
  parser: "markdownit",
  function: function twAgentFrontmatterRule(params, onError) {
    const normPath = normalizeSlashPath(params.name);
    const base = path.posix.basename(normPath);
    const fmLines = Array.isArray(params.frontMatterLines) ? params.frontMatterLines : [];
    const allLines = fmLines.length + params.lines.length;
    const rawContent = [...fmLines, ...params.lines].join("\n");
    const rawBytes = Buffer.byteLength(rawContent, "utf8");

    const isRootAgents =
      base === "AGENTS.md" &&
      !normPath.includes("/.agents/") &&
      !normPath.includes("/fixtures/");
    const isFixtureAgents = base === "AGENTS.md" && normPath.includes("/fixtures/");

    if (isRootAgents || isFixtureAgents) {
      const nonEmptyLines = rawContent.replace(/\r?\n$/, "") === ""
        ? 0
        : rawContent.replace(/\r?\n$/, "").split("\n").length;
      if (nonEmptyLines > MAX_ROOT_AGENTS_LINES) {
        onError({
          lineNumber: 1,
          detail:
            `Root AGENTS.md exceeds ${MAX_ROOT_AGENTS_LINES}-line budget (${nonEmptyLines} lines); ` +
            "move deep specs to docs/ or .agents/rules/."
        });
      }
      if (rawBytes > MAX_SCOPED_RULE_BYTES) {
        onError({
          lineNumber: 1,
          detail: `Root AGENTS.md exceeds ${MAX_SCOPED_RULE_BYTES}-byte budget (${rawBytes} bytes).`
        });
      }
    }

    const isScopedRule = /(?:^|\/)\.agents\/rules\/[^/]+\.md$/.test(normPath);
    const isSkillDoc = /(?:^|\/)skills\/[^/]+\/SKILL\.md$/.test(normPath);

    if (!isScopedRule && !isSkillDoc) {
      return;
    }

    if (isScopedRule && rawBytes > MAX_SCOPED_RULE_BYTES) {
      onError({
        lineNumber: 1,
        detail: `Scoped rule exceeds ${MAX_SCOPED_RULE_BYTES}-byte truncation budget (${rawBytes} bytes).`
      });
    }

    if (isSkillDoc && allLines >= MAX_SKILL_LINES) {
      onError({
        lineNumber: 1,
        detail:
          `SKILL.md exceeds ${MAX_SKILL_LINES}-line agentskills.io budget (${allLines} lines); ` +
          "move detail into references/."
      });
    }

    if (fmLines.length < 2) {
      onError({
        lineNumber: 1,
        detail: "Missing YAML frontmatter block at line 1."
      });
      return;
    }

    if (isScopedRule) {
      for (let idx = 0; idx < fmLines.length; idx++) {
        const fmLine = fmLines[idx];
        const m = /^\s*globs?\s*:\s*(.+)$/.exec(fmLine);
        if (m && m[1].includes("*") && !isQuotedYamlScalar(m[1])) {
          onError({
            lineNumber: idx + 1,
            detail: "Frontmatter 'globs' containing '*' must be quoted in YAML."
          });
        }
      }
    }

    const closeIdx = fmLines.findIndex((ln, idx) => idx > 0 && ln.trim() === "---");
    const yamlBody = (closeIdx > 0 ? fmLines.slice(1, closeIdx) : fmLines.slice(1)).join("\n");
    let parsed;
    try {
      parsed = YAML.parse(yamlBody);
    } catch (err) {
      onError({
        lineNumber: 1,
        detail: `Malformed YAML frontmatter: ${err.message.split("\n")[0]}`
      });
      return;
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      onError({
        lineNumber: 1,
        detail: "YAML frontmatter must decode to a key-value mapping."
      });
      return;
    }

    if (isScopedRule) {
      if (!validateRuleSchema(parsed)) {
        const msg = ajv.errorsText(validateRuleSchema.errors, { dataVar: "frontmatter" });
        onError({
          lineNumber: 1,
          detail: `Invalid scoped rule frontmatter: ${msg}`
        });
      }
    }

    if (isSkillDoc) {
      if (!validateSkillSchema(parsed)) {
        const msg = ajv.errorsText(validateSkillSchema.errors, { dataVar: "frontmatter" });
        onError({
          lineNumber: 1,
          detail: `Invalid SKILL.md frontmatter: ${msg}`
        });
      } else {
        const parentDir = path.posix.basename(path.posix.dirname(normPath));
        if (parsed.name !== parentDir) {
          onError({
            lineNumber: 1,
            detail: `SKILL.md frontmatter name '${parsed.name}' must match parent directory '${parentDir}'.`
          });
        }
      }

      // Enforce 1-level-deep references/ links per agentskills.io progressive
      // disclosure rules.
      for (const tok of params.parsers.markdownit.tokens) {
        if (tok.type !== "inline" || !Array.isArray(tok.children)) continue;
        for (const child of tok.children) {
          if (child.type !== "link_open") continue;
          const hrefAttr = Array.isArray(child.attrs)
            ? child.attrs.find((a) => a[0] === "href")
            : null;
          const href = hrefAttr ? String(hrefAttr[1] || "").split("#")[0] : "";
          const cleanHref = href.replace(/^\.\//, "");
          if (cleanHref.startsWith("references/")) {
            const relInsideRefs = cleanHref.slice("references/".length);
            if (relInsideRefs.includes("/")) {
              onError({
                lineNumber: child.lineNumber || tok.lineNumber,
                detail: `Keep skill reference files one level deep ('references/<file>.md', found '${href}').`
              });
            }
          }
        }
      }
    }
  }
};

const twReadmeOnramp = {
  names: ["tw-readme-onramp"],
  description: "Enforce beginner-friendly README.md on-ramp budgets and audience boundaries",
  tags: ["readme", "diataxis", "structure"],
  parser: "markdownit",
  function: function twReadmeOnrampRule(params, onError) {
    const normPath = normalizeSlashPath(params.name);
    const base = path.posix.basename(normPath);
    if (
      base !== "README.md" ||
      /(?:^|\/)(?:\.agents\/)?skills\/[^/]+\/README\.md$/.test(normPath)
    ) {
      return;
    }

    const cfg = params.config && typeof params.config === "object" ? params.config : {};
    const maxLines =
      cfg.max_lines !== undefined ? Number(cfg.max_lines) : DEFAULT_README_MAX_LINES;
    const maxTableRows =
      cfg.max_table_rows !== undefined
        ? Number(cfg.max_table_rows)
        : DEFAULT_README_MAX_TABLE_ROWS;
    const forbidDirTree =
      cfg.forbid_directory_tree !== undefined ? Boolean(cfg.forbid_directory_tree) : true;
    const forbidMaintainerSections =
      cfg.forbid_maintainer_sections !== undefined
        ? Boolean(cfg.forbid_maintainer_sections)
        : true;

    const fmLines = Array.isArray(params.frontMatterLines) ? params.frontMatterLines : [];
    const rawContent = [...fmLines, ...params.lines].join("\n");
    const trimmedContent = rawContent.replace(/\r?\n$/, "");
    const lineCount = trimmedContent === "" ? 0 : trimmedContent.split("\n").length;

    if (Number.isFinite(maxLines) && maxLines > 0 && lineCount > maxLines) {
      onError({
        lineNumber: 1,
        detail:
          `README.md exceeds ${maxLines}-line on-ramp budget (${lineCount} lines); ` +
          "split workflow guides into docs/, lookup tables into docs/reference.md, " +
          "and internals into CONTRIBUTING.md or docs/*-architecture.md."
      });
    }

    const tokens = params.parsers.markdownit.tokens;
    let inTbody = false;
    let tableLine = 1;
    let tbodyRows = 0;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === "table_open") {
        tableLine = tok.lineNumber;
        tbodyRows = 0;
      } else if (tok.type === "tbody_open") {
        inTbody = true;
        tbodyRows = 0;
      } else if (tok.type === "tr_open" && inTbody) {
        tbodyRows++;
      } else if (tok.type === "tbody_close") {
        inTbody = false;
        if (Number.isFinite(maxTableRows) && maxTableRows > 0 && tbodyRows > maxTableRows) {
          onError({
            lineNumber: tableLine,
            detail:
              `README.md table has ${tbodyRows} data rows (limit ${maxTableRows}); ` +
              "move exhaustive reference tables to docs/reference.md or a dedicated guide."
          });
        }
      } else if (forbidDirTree && tok.type === "fence") {
        if (DIR_TREE_RE.test(String(tok.content || ""))) {
          onError({
            lineNumber: tok.lineNumber,
            detail:
              "Do not place repository directory trees in README.md; " +
              "move codebase layout diagrams to CONTRIBUTING.md or docs/*-architecture.md."
          });
        }
      } else if (forbidMaintainerSections && tok.type === "heading_open" && tok.tag === "h2") {
        const inlineTok = tokens[i + 1];
        const rawHeading = extractInlinePlainText(inlineTok);
        const normalized = rawHeading
          .replace(/^\d+(?:\.\d+)*\.?\s+/, "")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();
        if (MAINTAINER_H2_HEADINGS.has(normalized)) {
          onError({
            lineNumber: tok.lineNumber,
            detail:
              `Avoid maintainer-oriented section '${rawHeading.trim()}' in README.md; ` +
              "move architecture and contributor details to CONTRIBUTING.md or docs/*-architecture.md."
          });
        }
      }
    }
  }
};

const twAtomicBullets = {
  names: ["tw-atomic-bullets"],
  description: "Enforce atomic leaf list items and bounded list nesting depth",
  tags: ["lists", "scannability", "structure"],
  parser: "markdownit",
  function: function twAtomicBulletsRule(params, onError) {
    const cfg = params.config && typeof params.config === "object" ? params.config : {};
    const maxWords =
      cfg.max_words !== undefined ? Number(cfg.max_words) : DEFAULT_BULLET_MAX_WORDS;
    const maxSentences =
      cfg.max_sentences !== undefined ? Number(cfg.max_sentences) : DEFAULT_BULLET_MAX_SENTENCES;
    const maxParagraphs =
      cfg.max_paragraphs !== undefined
        ? Number(cfg.max_paragraphs)
        : DEFAULT_BULLET_MAX_PARAGRAPHS;
    const maxDepth =
      cfg.max_depth !== undefined ? Number(cfg.max_depth) : DEFAULT_LIST_MAX_DEPTH;
    const prefixes = Array.isArray(cfg.verbatim_quote_prefixes)
      ? cfg.verbatim_quote_prefixes
      : ["**Original**:", "**Original:**"];

    const tokens = params.parsers.markdownit.tokens;
    const itemStack = [];
    let listDepth = 0;
    let nonListBlockDepth = 0;

    for (const tok of tokens) {
      if (tok.type === "bullet_list_open" || tok.type === "ordered_list_open") {
        if (itemStack.length > 0 && nonListBlockDepth === 0) {
          itemStack[itemStack.length - 1].hasSublist = true;
        }
        listDepth++;
        if (Number.isFinite(maxDepth) && maxDepth > 0 && listDepth > maxDepth) {
          onError({
            lineNumber: tok.lineNumber,
            detail:
              `List nesting depth ${listDepth} exceeds limit ${maxDepth}; ` +
              "flatten deep hierarchies into subheadings or multi-column tables."
          });
        }
      } else if (tok.type === "bullet_list_close" || tok.type === "ordered_list_close") {
        listDepth = Math.max(0, listDepth - 1);
      } else if (tok.type === "list_item_open") {
        itemStack.push({
          lineNumber: tok.lineNumber,
          hasSublist: false,
          hasBlockChild: false,
          paraCount: 0,
          chunks: [],
          exempt: isVerbatimOriginalLine(params.lines[tok.lineNumber - 1], prefixes)
        });
      } else if (
        tok.type === "blockquote_open" ||
        tok.type === "table_open"
      ) {
        if (itemStack.length > 0) {
          itemStack[itemStack.length - 1].hasBlockChild = true;
        }
        nonListBlockDepth++;
      } else if (
        tok.type === "blockquote_close" ||
        tok.type === "table_close"
      ) {
        nonListBlockDepth = Math.max(0, nonListBlockDepth - 1);
      } else if (tok.type === "fence" || tok.type === "code_block") {
        if (itemStack.length > 0) {
          itemStack[itemStack.length - 1].hasBlockChild = true;
        }
      } else if (tok.type === "paragraph_open") {
        if (itemStack.length > 0 && nonListBlockDepth === 0 && !itemStack[itemStack.length - 1].hasSublist) {
          itemStack[itemStack.length - 1].paraCount++;
        }
      } else if (tok.type === "inline" && itemStack.length > 0 && nonListBlockDepth === 0) {
        const cur = itemStack[itemStack.length - 1];
        if (!cur.hasSublist && Array.isArray(tok.children)) {
          const piece = tok.children
            .map((c) => {
              if (c.type === "code_inline") return "CODE";
              if (c.type === "softbreak" || c.type === "hardbreak") return " ";
              if (c.type === "text") return c.content;
              return "";
            })
            .join("");
          cur.chunks.push(piece);
        }
      } else if (tok.type === "list_item_close" && itemStack.length > 0) {
        const item = itemStack.pop();
        if (item.exempt || item.hasSublist) {
          continue;
        }
        if (
          !item.hasBlockChild &&
          Number.isFinite(maxParagraphs) &&
          maxParagraphs > 0 &&
          item.paraCount > maxParagraphs
        ) {
          onError({
            lineNumber: item.lineNumber,
            detail:
              `Leaf bullet spans ${item.paraCount} prose paragraphs (limit ${maxParagraphs}); ` +
              "use one atomic bullet per item or a category stem with indented sub-bullets."
          });
          continue;
        }

        const text = item.chunks
          .join(" ")
          .replace(/^\s*\[[ xX]\]\s+/, "")
          .replace(/\s+/g, " ")
          .trim();
        if (!text) continue;

        const wordCount = text.split(/\s+/).filter(Boolean).length;
        if (Number.isFinite(maxWords) && maxWords > 0 && wordCount > maxWords) {
          onError({
            lineNumber: item.lineNumber,
            detail:
              `Leaf bullet has ${wordCount} words (limit ${maxWords}); ` +
              "split multi-item bullets into a category stem ('- **Group**:') with one sub-bullet per item."
          });
          continue;
        }

        if (Number.isFinite(maxSentences) && maxSentences > 0) {
          const sentCount = text.split(/[.!?]+\s+(?=[A-Z`"*(])/).filter(Boolean).length;
          if (sentCount > maxSentences) {
            onError({
              lineNumber: item.lineNumber,
              detail:
                `Leaf bullet has ${sentCount} sentences (limit ${maxSentences}); ` +
                "keep each leaf bullet atomic or split items into indented sub-bullets."
            });
          }
        }
      }
    }
  }
};

module.exports = [
  twNoHr,
  twNoStackedFormatting,
  twTableHygiene,
  twRunInHeadingColon,
  twHeadingContent,
  twNoMidwordUnderscoreEm,
  twFencedSyntax,
  twAgentFrontmatter,
  twReadmeOnramp,
  twAtomicBullets
];
