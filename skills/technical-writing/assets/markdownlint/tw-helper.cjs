"use strict";

const fs = require("node:fs");
const path = require("node:path");
const YAML = require("yaml");

const PERSONAL_PATH_RE =
  /(?<![A-Za-z0-9_.-])(\/home\/[a-z0-9_-]+|\/Users\/[a-z0-9_-]+|C:(?:\\+|\/)Users(?:\\+|\/)[a-z0-9_-]+)/i;
const EMOJI_RE = new RegExp(
  "([\\u{1F300}-\\u{1FAFF}\\u26A1\\u2705\\u2728\\u274C\\u{1F6AB}]|" +
    ":(?:white_check_mark|x|rocket|sparkles|warning|tada|fire|bulb|memo|hammer|wrench|bug|zap):)",
  "u"
);

function globToRegExp(glob) {
  const norm = String(glob || "").replace(/\\/g, "/").replace(/^\.\//, "");
  let re = "^";
  for (let i = 0; i < norm.length; i++) {
    if (norm.startsWith("**/", i)) {
      re += "(?:.*/)?";
      i += 2;
    } else if (norm.startsWith("**", i)) {
      re += ".*";
      i += 1;
    } else if (norm[i] === "*") {
      re += "[^/]*";
    } else if (norm[i] === "?") {
      re += "[^/]";
    } else if (".+^${}()|[]\\".includes(norm[i])) {
      re += "\\" + norm[i];
    } else {
      re += norm[i];
    }
  }
  re += "$";
  return new RegExp(re);
}

function cmdCheckRaw(label, textSource, isFile) {
  const text = isFile ? fs.readFileSync(textSource, "utf8") : textSource;
  const lines = text.split("\n");
  const errs = [];
  for (let i = 0; i < lines.length; i++) {
    const pm = PERSONAL_PATH_RE.exec(lines[i]);
    if (pm) {
      errs.push(`${label}:${i + 1}: [tw-hygiene] contains personal path "${pm[1]}"`);
    }
    const em = EMOJI_RE.exec(lines[i]);
    if (em) {
      errs.push(`${label}:${i + 1}: [tw-hygiene] contains decorative emoji or shortcode "${em[1]}"`);
    }
  }
  if (errs.length > 0) {
    process.stderr.write(errs.join("\n") + "\n");
    process.exit(1);
  }
}

function cmdDiscover(configFile, cliExcludesJson, targetsJson, outJson) {
  const cliExcludes = JSON.parse(cliExcludesJson);
  const targets = JSON.parse(targetsJson);

  let cfg = {};
  if (configFile && fs.existsSync(configFile)) {
    cfg = YAML.parse(fs.readFileSync(configFile, "utf8")) || {};
  }

  const defaultIgnoreDirs = new Set([
    ".git",
    "node_modules",
    "vendor",
    "__pycache__",
    "dist",
    "build",
    "target"
  ]);
  const excludePatterns = [
    ...(Array.isArray(cfg.exclude) ? cfg.exclude : []),
    ...cliExcludes
  ];
  const excludeRegexes = excludePatterns.map(globToRegExp);
  function isExcluded(relPath) {
    const clean = String(relPath || "").replace(/\\/g, "/").replace(/^\.\//, "");
    return excludeRegexes.some((r) => r.test(clean));
  }

  const mdFiles = [];
  const rawFiles = [];
  const structuralErrors = [];

  function walkDir(rootDir, curDir) {
    const entries = fs
      .readdirSync(curDir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (defaultIgnoreDirs.has(entry.name)) continue;
      const fullPath = path.join(curDir, entry.name);
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, "/");
      if (isExcluded(relPath) || isExcluded(fullPath)) continue;

      if (entry.isSymbolicLink()) {
        if (entry.name === "CLAUDE.md") {
          structuralErrors.push(
            `${fullPath}:1: [tw-surface] avoid CLAUDE.md symlinks; keep AGENTS.md as the single root entrypoint`
          );
        }
        continue;
      }
      if (entry.isDirectory()) {
        walkDir(rootDir, fullPath);
        continue;
      }
      if (!entry.isFile()) continue;

      if (relPath === ".agents/AGENTS.md") {
        structuralErrors.push(
          `${fullPath}:1: [tw-surface] avoid duplicate .agents/AGENTS.md; keep AGENTS.md at repository root`
        );
      }
      if (/^(?:\.agents\/)?skills\/[^/]+\/README\.md$/.test(relPath)) {
        structuralErrors.push(
          `${fullPath}:1: [tw-skill-layout] do not place README.md inside ` +
            "a skill directory (agentskills.io); use SKILL.md and references/"
        );
      }

      const lower = entry.name.toLowerCase();
      if (lower.endsWith(".md") || lower.endsWith(".markdown")) {
        mdFiles.push(path.resolve(fullPath));
      } else if (
        entry.name === "llms.txt" ||
        (relPath.startsWith(".github/") && (lower.endsWith(".yml") || lower.endsWith(".yaml")))
      ) {
        rawFiles.push(path.resolve(fullPath));
      }
    }
  }

  for (const t of targets) {
    if (!fs.existsSync(t)) {
      structuralErrors.push(`${t}:1: [tw-input] target path does not exist`);
      continue;
    }
    const lst = fs.lstatSync(t);
    if (lst.isSymbolicLink()) {
      if (path.basename(t) === "CLAUDE.md") {
        structuralErrors.push(
          `${t}:1: [tw-surface] avoid CLAUDE.md symlinks; keep AGENTS.md as the single root entrypoint`
        );
      }
      continue;
    }
    if (lst.isDirectory()) {
      walkDir(t, t);
    } else if (lst.isFile()) {
      const abs = path.resolve(t);
      const norm = abs.replace(/\\/g, "/");
      if (/\/skills\/[^/]+\/README\.md$/.test(norm)) {
        structuralErrors.push(
          `${abs}:1: [tw-skill-layout] do not place README.md inside ` +
            "a skill directory (agentskills.io); use SKILL.md and references/"
        );
      }
      if (/\/\.agents\/AGENTS\.md$/.test(norm)) {
        structuralErrors.push(
          `${abs}:1: [tw-surface] avoid duplicate .agents/AGENTS.md; keep AGENTS.md at repository root`
        );
      }
      const lower = path.basename(abs).toLowerCase();
      if (lower.endsWith(".md") || lower.endsWith(".markdown")) {
        mdFiles.push(abs);
      } else {
        rawFiles.push(abs);
      }
    }
  }

  const out = {
    mdFiles: Array.from(new Set(mdFiles)),
    rawFiles: Array.from(new Set(rawFiles)),
    structuralErrors,
    vocabWords: Array.isArray(cfg.vocab) ? cfg.vocab : [],
    allowBoldFirstCol: Boolean(cfg.allow_bold_first_col),
    verbatimQuotePrefixes: Array.isArray(cfg.verbatim_quote_prefixes)
      ? cfg.verbatim_quote_prefixes
      : ["**Original**:", "**Original:**"],
    markdownlintOverrides: cfg.markdownlint || {},
    valeOverrides: cfg.vale || {}
  };
  fs.writeFileSync(outJson, JSON.stringify(out, null, 2));
}

function cmdPrepareRun(
  discoveryJson,
  baseValeIni,
  valeAssetsDir,
  valeTmpDir,
  minLevel,
  extraVocabFile,
  outEnvJson
) {
  const d = JSON.parse(fs.readFileSync(discoveryJson, "utf8"));

  const mergedAcceptPath = path.join(valeTmpDir, "styles", "config", "vocabularies", "Merged", "accept.txt");
  const baseHeadingExcPath = path.join(
    valeAssetsDir,
    "styles",
    "config",
    "vocabularies",
    "Base",
    "heading_exceptions.txt"
  );

  // Copy TechnicalWriting YAML rules into the ephemeral directory and
  // synthesize Headings.yml with merged capitalization exceptions.
  const twSrcDir = path.join(valeAssetsDir, "styles", "TechnicalWriting");
  const twDstDir = path.join(valeTmpDir, "styles", "TechnicalWriting");
  fs.mkdirSync(twDstDir, { recursive: true });
  for (const fn of fs.readdirSync(twSrcDir)) {
    if (fn.endsWith(".yml")) {
      fs.copyFileSync(path.join(twSrcDir, fn), path.join(twDstDir, fn));
    }
  }

  const acceptWords = fs
    .readFileSync(mergedAcceptPath, "utf8")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("#"));
  const extraHeadingWords = fs.existsSync(baseHeadingExcPath)
    ? fs
        .readFileSync(baseHeadingExcPath, "utf8")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith("#"))
    : [];
  const cliVocabWords =
    extraVocabFile && fs.existsSync(extraVocabFile)
      ? fs
          .readFileSync(extraVocabFile, "utf8")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith("#"))
      : [];

  const allExceptions = Array.from(
    new Set([...acceptWords, ...extraHeadingWords, ...cliVocabWords, ...(d.vocabWords || [])])
  ).sort();

  const headingsDoc = {
    extends: "capitalization",
    message: "'%s' should use sentence-style capitalization.",
    link: "https://developers.google.com/style/capitalization#capitalization-in-titles-and-headings",
    level: "error",
    scope: "heading",
    match: "$sentence",
    exceptions: allExceptions
  };
  fs.writeFileSync(path.join(twDstDir, "Headings.yml"), YAML.stringify(headingsDoc));

  // Keep base tokens in accept.txt while routing per-project d.vocabWords
  // strictly into Headings.yml exceptions.
  let updatedIni = fs
    .readFileSync(baseValeIni, "utf8")
    .replace(/^StylesPath\s*=.*$/m, `StylesPath = ${path.join(valeTmpDir, "styles")}`)
    .replace(/^MinAlertLevel\s*=.*$/m, `MinAlertLevel = ${minLevel}`)
    .replace(/^Vocab\s*=.*$/m, "Vocab = Merged");

  const extraLines = [];
  for (const [ruleName, level] of Object.entries(d.valeOverrides || {})) {
    extraLines.push(`${ruleName} = ${level}`);
  }
  if (extraLines.length > 0) {
    updatedIni += "\n" + extraLines.join("\n") + "\n";
  }
  fs.writeFileSync(path.join(valeTmpDir, ".vale.ini"), updatedIni);

  const shadowRoot = path.join(valeTmpDir, "shadows");
  const shadowMap = {};
  const valeTargets = [];
  const prefixes = d.verbatimQuotePrefixes;

  for (let idx = 0; idx < d.mdFiles.length; idx++) {
    const f = d.mdFiles[idx];
    const raw = fs.readFileSync(f, "utf8");
    const lines = raw.split("\n");
    let changed = false;
    const scrubbed = lines.map((ln) => {
      const trimmed = ln.trim().replace(/^[*-]\s+/, "");
      if (prefixes.some((p) => trimmed.startsWith(p))) {
        changed = true;
        return "";
      }
      return ln;
    });
    if (changed) {
      const shadowFile = path.join(shadowRoot, `${idx}-${path.basename(f)}`);
      fs.mkdirSync(path.dirname(shadowFile), { recursive: true });
      fs.writeFileSync(shadowFile, scrubbed.join("\n"));
      shadowMap[shadowFile] = f;
      valeTargets.push(shadowFile);
    } else {
      valeTargets.push(f);
    }
  }

  fs.writeFileSync(
    outEnvJson,
    JSON.stringify({
      valeTargets,
      shadowMap,
      mdOverrides: JSON.stringify(d.markdownlintOverrides),
      allowBoldFirstCol: d.allowBoldFirstCol ? "1" : "0",
      verbatimPrefixes: JSON.stringify(d.verbatimQuotePrefixes)
    })
  );
}

function cmdRemapVale(runJson, valeOutput) {
  const { shadowMap } = JSON.parse(fs.readFileSync(runJson, "utf8"));
  let out = valeOutput;
  for (const [shadow, real] of Object.entries(shadowMap)) {
    out = out.split(shadow).join(real);
  }
  if (out) {
    process.stderr.write(out.endsWith("\n") ? out : out + "\n");
  }
}

const sub = process.argv[2];
if (sub === "json-array") {
  process.stdout.write(JSON.stringify(process.argv.slice(3)));
} else if (sub === "check-raw-text") {
  cmdCheckRaw(process.argv[3], process.argv[4], false);
} else if (sub === "check-raw-file") {
  cmdCheckRaw(process.argv[3], process.argv[4], true);
} else if (sub === "discover") {
  cmdDiscover(process.argv[3], process.argv[4], process.argv[5], process.argv[6]);
} else if (sub === "print-field") {
  const data = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  const val = data[process.argv[4]];
  if (Array.isArray(val)) {
    for (const item of val) console.log(item);
  } else if (typeof val === "string") {
    process.stdout.write(val);
  }
} else if (sub === "prepare-run") {
  cmdPrepareRun(
    process.argv[3],
    process.argv[4],
    process.argv[5],
    process.argv[6],
    process.argv[7],
    process.argv[8],
    process.argv[9]
  );
} else if (sub === "remap-vale") {
  cmdRemapVale(process.argv[3], process.argv[4]);
} else {
  process.stderr.write(`unknown tw-helper subcommand: ${sub}\n`);
  process.exit(2);
}
