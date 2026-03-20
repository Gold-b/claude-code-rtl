// Claude Code RTL — VS Code Extension
// Patches Claude Code's webview CSS to support RTL languages (Hebrew, Arabic, Persian, etc.)

const vscode = require("vscode");
const fs = require("fs");
const path = require("path");

const PATCH_MARKER = "/* === Claude-Code-RTL Extension Patch";
const PATCH_END_MARKER = "/* === End Claude-Code-RTL Patch === */";
const EXT_ID = "anthropic.claude-code";

/**
 * Build the RTL CSS rules.
 * @param {"rtl"|"auto"} inputDirection
 * @returns {string}
 */
function buildRtlRules(inputDirection) {
  const dir = inputDirection === "auto" ? "initial" : "rtl";
  const align = inputDirection === "auto" ? "initial" : "right";

  return `
${PATCH_MARKER} (v${getVersion()}) === */

/* --- Input area: both layers must have identical RTL properties --- */
/* Layer 1: actual contenteditable (invisible text, visible caret) */
[class*="messageInput_"]{direction:${dir};text-align:${align};unicode-bidi:plaintext}
/* Layer 2: mention mirror overlay (visible text the user actually sees) */
[class*="mentionMirror_"]{direction:${dir};text-align:${align};unicode-bidi:plaintext}
/* Input container hierarchy */
[class*="messageInputContainer_"]{direction:${dir}}
[class*="inputContainer_"]{direction:${dir}}
[class*="inputWrapper_"]{direction:${dir}}
/* Selection label (file context chip) — reposition for RTL */
[class*="selectionLabel_"]{right:auto;left:14px;text-align:left;direction:ltr;unicode-bidi:isolate}

/* --- Message display area --- */
[class*="messagesContainer_"]{direction:rtl}
[class*="message_"],[class*="Message"],[class*="content_"],[class*="text_"],[class*="Text_"]{unicode-bidi:plaintext}
[class*="message_"] p,[class*="message_"] li,[class*="message_"] td,[class*="message_"] th,[class*="message_"] blockquote,[class*="message_"] summary{unicode-bidi:plaintext}

/* --- LTR overrides: code, paths, and technical UI stay left-to-right --- */
[class*="message_"] pre,[class*="message_"] code,[class*="directoryPath"],[class*="filePath"],[class*="toolName"]{direction:ltr!important;unicode-bidi:isolate;text-align:left}
[class*="toolCall_"],[class*="toolResult_"],[class*="diff_"],[class*="Diff_"]{direction:ltr!important;unicode-bidi:isolate}
[class*="actions_"],[class*="buttonGroup_"],[class*="toolbar_"]{direction:ltr;unicode-bidi:isolate}
[class*="micButtonWrapper_"]{right:auto;left:0}
[class*="attachedFilesContainer_"]{direction:ltr}

${PATCH_END_MARKER}
`;
}

/** @returns {string} */
function getVersion() {
  try {
    const pkg = require("./package.json");
    return pkg.version || "1.0.0";
  } catch {
    return "1.0.0";
  }
}

/**
 * Find all Claude Code extension CSS files.
 * @returns {string[]}
 */
function findCssFiles() {
  const extDir = path.join(
    process.env.HOME || process.env.USERPROFILE || "",
    ".vscode",
    "extensions"
  );

  if (!fs.existsSync(extDir)) return [];

  const results = [];
  try {
    for (const entry of fs.readdirSync(extDir)) {
      if (!entry.startsWith("anthropic.claude-code-")) continue;
      const cssPath = path.join(extDir, entry, "webview", "index.css");
      if (fs.existsSync(cssPath)) results.push(cssPath);
    }
  } catch {
    // Permission errors — silently skip
  }
  return results;
}

/**
 * Apply the RTL patch to a single CSS file.
 * @param {string} cssPath
 * @param {string} rules
 * @returns {"applied"|"updated"|"skipped"|"error"}
 */
function patchFile(cssPath, rules) {
  try {
    let css = fs.readFileSync(cssPath, "utf8");

    // Fix global LTR-forcing rules if present
    const globalLtr = "*{direction:ltr;unicode-bidi:normal}";
    if (css.includes(globalLtr)) {
      css = css.replace(
        /\*\{direction:ltr;unicode-bidi:normal\}/g,
        "*{unicode-bidi:plaintext}"
      );
    }

    // Fix bidi-override (older extension versions)
    if (css.includes("unicode-bidi:bidi-override")) {
      css = css.replace(/unicode-bidi:bidi-override/g, "unicode-bidi:plaintext");
    }

    // Check if our patch already exists
    if (css.includes(PATCH_MARKER)) {
      // Remove existing patch to re-apply with current settings
      const startIdx = css.indexOf(PATCH_MARKER) - 1; // include leading newline
      const endIdx = css.indexOf(PATCH_END_MARKER) + PATCH_END_MARKER.length;
      if (startIdx >= 0 && endIdx > startIdx) {
        css = css.substring(0, startIdx) + css.substring(endIdx);
      }
      css += rules;
      fs.writeFileSync(cssPath, css, "utf8");
      return "updated";
    }

    // Also remove the standalone fix-claude-rtl.sh patch if present
    const oldMarker = "/* === RTL Patch for Hebrew/Arabic";
    const oldEnd = "/* === End RTL Patch === */";
    const oldV2Marker = "/* === RTL Patch v2 for Hebrew/Arabic";
    const oldV2End = "/* === End RTL Patch v2 === */";
    for (const [start, end] of [
      [oldMarker, oldEnd],
      [oldV2Marker, oldV2End],
    ]) {
      if (css.includes(start)) {
        const s = css.indexOf(start) - 1;
        const e = css.indexOf(end) + end.length;
        if (s >= 0 && e > s) {
          css = css.substring(0, s) + css.substring(e);
        }
      }
    }

    // Append new patch
    css += rules;
    fs.writeFileSync(cssPath, css, "utf8");
    return "applied";
  } catch (err) {
    console.error(`[claude-code-rtl] Failed to patch ${cssPath}:`, err.message);
    return "error";
  }
}

/**
 * Remove the RTL patch from a CSS file.
 * @param {string} cssPath
 * @returns {boolean}
 */
function unpatchFile(cssPath) {
  try {
    let css = fs.readFileSync(cssPath, "utf8");
    if (!css.includes(PATCH_MARKER)) return false;

    const startIdx = css.indexOf(PATCH_MARKER) - 1;
    const endIdx = css.indexOf(PATCH_END_MARKER) + PATCH_END_MARKER.length;
    if (startIdx >= 0 && endIdx > startIdx) {
      css = css.substring(0, startIdx) + css.substring(endIdx);
      fs.writeFileSync(cssPath, css, "utf8");
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Apply RTL patch to all found Claude Code CSS files.
 * @param {boolean} showInfo - Show info messages to user
 */
function applyPatch(showInfo) {
  const config = vscode.workspace.getConfiguration("claudeCodeRtl");
  const inputDirection = config.get("inputDirection", "rtl");
  const rules = buildRtlRules(inputDirection);
  const cssFiles = findCssFiles();

  if (cssFiles.length === 0) {
    if (showInfo) {
      vscode.window.showWarningMessage(
        "Claude Code RTL: Claude Code extension not found. Install it first."
      );
    }
    return;
  }

  let applied = 0;
  let updated = 0;
  let errors = 0;

  for (const cssPath of cssFiles) {
    const result = patchFile(cssPath, rules);
    if (result === "applied") applied++;
    else if (result === "updated") updated++;
    else if (result === "error") errors++;
  }

  if (showInfo || applied > 0) {
    const parts = [];
    if (applied > 0) parts.push(`${applied} patched`);
    if (updated > 0) parts.push(`${updated} updated`);
    if (errors > 0) parts.push(`${errors} failed`);

    if (applied > 0) {
      vscode.window
        .showInformationMessage(
          `Claude Code RTL: ${parts.join(", ")}. Reload window to apply.`,
          "Reload Window"
        )
        .then((choice) => {
          if (choice === "Reload Window") {
            vscode.commands.executeCommand("workbench.action.reloadWindow");
          }
        });
    } else if (showInfo && updated > 0) {
      vscode.window
        .showInformationMessage(
          `Claude Code RTL: Settings updated. Reload window to apply.`,
          "Reload Window"
        )
        .then((choice) => {
          if (choice === "Reload Window") {
            vscode.commands.executeCommand("workbench.action.reloadWindow");
          }
        });
    } else if (showInfo && applied === 0 && updated === 0 && errors === 0) {
      vscode.window.showInformationMessage(
        "Claude Code RTL: Already up to date."
      );
    }
  }
}

/**
 * Remove RTL patch from all Claude Code CSS files.
 */
function removePatch() {
  const cssFiles = findCssFiles();
  let removed = 0;

  for (const cssPath of cssFiles) {
    if (unpatchFile(cssPath)) removed++;
  }

  if (removed > 0) {
    vscode.window
      .showInformationMessage(
        `Claude Code RTL: Removed patch from ${removed} file(s). Reload window to apply.`,
        "Reload Window"
      )
      .then((choice) => {
        if (choice === "Reload Window") {
          vscode.commands.executeCommand("workbench.action.reloadWindow");
        }
      });
  } else {
    vscode.window.showInformationMessage(
      "Claude Code RTL: No patch found to remove."
    );
  }
}

/**
 * Watch for Claude Code extension installs/updates.
 * @param {vscode.ExtensionContext} context
 */
function watchExtensionChanges(context) {
  // Re-check on extension changes (VS Code fires this when extensions update)
  const disposable = vscode.extensions.onDidChange(() => {
    const config = vscode.workspace.getConfiguration("claudeCodeRtl");
    if (config.get("autoApply", true)) {
      // Small delay to let the extension finish installing
      setTimeout(() => applyPatch(false), 3000);
    }
  });
  context.subscriptions.push(disposable);

  // Also watch for config changes
  const configDisposable = vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration("claudeCodeRtl")) {
      applyPatch(false);
    }
  });
  context.subscriptions.push(configDisposable);
}

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand("claude-code-rtl.apply", () =>
      applyPatch(true)
    )
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("claude-code-rtl.remove", () =>
      removePatch()
    )
  );

  // Auto-apply on startup
  const config = vscode.workspace.getConfiguration("claudeCodeRtl");
  if (config.get("autoApply", true)) {
    applyPatch(false);
  }

  // Watch for future changes
  watchExtensionChanges(context);

  console.log("[claude-code-rtl] Extension activated");
}

function deactivate() {}

module.exports = { activate, deactivate };
