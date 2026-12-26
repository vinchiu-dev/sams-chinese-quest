#!/usr/bin/env node
/**
 * validate-design-tokens.mjs
 * Zero-dependency design token validator for Sam's Learning Quest.
 *
 * Fails (exit code 1) if any scanned .css file or <style> block in .html files:
 *  1. Uses hard-coded numeric spacing (padding/margin/gap), border-radius,
 *     font-size, or component dimensions outside design-tokens.css var(--...) tokens.
 *  2. References an undefined var(--token) not declared in design-tokens.css.
 *
 * Usage:
 *   node validate-design-tokens.mjs [fileOrDir ...] [--tokens path/to/design-tokens.css]
 */

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const targets = [];
let tokensPath = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--tokens" && args[i + 1]) {
    tokensPath = args[++i];
  } else if (!args[i].startsWith("--")) {
    targets.push(args[i]);
  }
}

if (targets.length === 0) targets.push(".");

const baseDir = fs.existsSync(targets[0]) && fs.statSync(targets[0]).isDirectory()
  ? path.resolve(targets[0])
  : process.cwd();
const resolvedTokensPath = path.resolve(tokensPath || path.join(baseDir, "design-tokens.css"));

if (!fs.existsSync(resolvedTokensPath)) {
  console.error(`ERROR: Token file not found at ${resolvedTokensPath}`);
  process.exit(1);
}

// 1. Parse all defined CSS custom properties from design-tokens.css
const tokensCss = fs.readFileSync(resolvedTokensPath, "utf8");
const definedTokens = new Set();
for (const m of tokensCss.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
  definedTokens.add(m[1]);
}

const TOKEN_REQUIRED_PROPS = new Set([
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "padding-inline", "padding-inline-start", "padding-inline-end",
  "padding-block", "padding-block-start", "padding-block-end",
  "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "margin-inline", "margin-inline-start", "margin-inline-end",
  "margin-block", "margin-block-start", "margin-block-end",
  "gap", "row-gap", "column-gap",
  "border-radius", "border-top-left-radius", "border-top-right-radius",
  "border-bottom-left-radius", "border-bottom-right-radius",
  "font-size",
  "width", "height", "min-width", "min-height", "max-width", "max-height",
]);

const ALLOWED_KEYWORDS = new Set([
  "0", "auto", "none", "inherit", "initial", "unset", "revert",
  "fit-content", "max-content", "min-content", "normal", "transparent",
]);

const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", ".next"]);

function collectFilesFromTarget(targetPath, out = []) {
  const full = path.resolve(targetPath);
  if (!fs.existsSync(full)) {
    console.error(`ERROR: Target not found: ${targetPath}`);
    process.exit(1);
  }
  const stat = fs.statSync(full);
  if (stat.isFile()) {
    if (full !== resolvedTokensPath && /\.(css|html?)$/i.test(full)) out.push(full);
    return out;
  }
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const child = path.join(full, entry.name);
    if (entry.isDirectory()) {
      collectFilesFromTarget(child, out);
    } else if (/\.(css|html?)$/i.test(entry.name) && path.resolve(child) !== resolvedTokensPath) {
      out.push(child);
    }
  }
  return out;
}

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

function isValueAllowed(prop, rawValue) {
  const val = rawValue.replace(/!important/gi, "").trim();
  if (!val) return true;

  const withoutVars = val
    .replace(/var\([^)]*\)/g, " ")
    .replace(/env\([^)]*\)/g, " ");

  const rawLengths = [...withoutVars.matchAll(/(?<![a-zA-Z0-9_-])-?\d*\.?\d+(?:px|rem|em|pt)\b/gi)].map((m) => m[0].toLowerCase());
  if (rawLengths.length === 0) return true;

  const disallowed = rawLengths.filter((len) => {
    const num = parseFloat(len);
    if (num === 0) return false;
    if (len === "1px" && (prop === "width" || prop === "height" || prop === "min-width" || prop === "min-height")) return false;
    return true;
  });

  if (disallowed.length === 0) return true;
  if (ALLOWED_KEYWORDS.has(val.toLowerCase())) return true;
  return false;
}

function scanCssBlock(filePath, cssText, startLineOffset) {
  const violations = [];
  const clean = stripComments(cssText);

  const localTokens = new Set();
  for (const m of clean.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    localTokens.add(m[1]);
  }

  const lines = clean.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const lineNum = startLineOffset + i;
    const line = lines[i];

    for (const vm of line.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
      const tokenName = vm[1];
      if (!definedTokens.has(tokenName) && !localTokens.has(tokenName)) {
        violations.push({
          file: filePath,
          line: lineNum,
          prop: "var()",
          value: tokenName,
          reason: `Undefined CSS token ${tokenName} (not in design-tokens.css)`,
        });
      }
    }

    const parts = line.split(";");
    for (const part of parts) {
      const decl = part.includes("{") ? part.slice(part.lastIndexOf("{") + 1) : part;
      const colonIdx = decl.indexOf(":");
      if (colonIdx === -1) continue;

      const prop = decl.slice(0, colonIdx).trim().toLowerCase();
      const val = decl.slice(colonIdx + 1).replace(/}.*$/, "").trim();
      if (!prop || !val || prop.startsWith("--") || prop.startsWith("@")) continue;

      if (TOKEN_REQUIRED_PROPS.has(prop) && !isValueAllowed(prop, val)) {
        violations.push({
          file: filePath,
          line: lineNum,
          prop,
          value: val,
          reason: `Hard-coded value for "${prop}" outside design-tokens.css tokens`,
        });
      }
    }
  }

  return violations;
}

const files = [];
for (const t of targets) collectFilesFromTarget(t, files);

const allViolations = [];
for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  const rel = path.relative(baseDir, file);
  if (/\.css$/i.test(file)) {
    allViolations.push(...scanCssBlock(rel, content, 1));
  } else {
    const styleRegex = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
    let m;
    while ((m = styleRegex.exec(content)) !== null) {
      const before = content.slice(0, m.index);
      const startLine = before.split("\n").length;
      allViolations.push(...scanCssBlock(rel, m[1], startLine));
    }
  }
}

console.log(`Design Token Validator — tokens loaded: ${definedTokens.size} | files scanned: ${files.length}`);
if (allViolations.length === 0) {
  console.log("PASS: 0 design token violations found.");
  process.exit(0);
} else {
  console.error(`FAIL: ${allViolations.length} design token violation(s) found:\n`);
  for (const v of allViolations) {
    console.error(`  ${v.file}:${v.line}  [${v.prop}: ${v.value}] — ${v.reason}`);
  }
  process.exit(1);
}
