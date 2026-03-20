#!/bin/bash
# fix-claude-rtl.sh — Fix Claude Code RTL (Hebrew/Arabic) in VS Code
# Run after every Claude Code extension update, or let .bashrc auto-run it.
#
# Problem:  The extension uses a two-layer input system:
#           - messageInput_ (contenteditable div, transparent text, caret only)
#           - mentionMirror_ (absolute overlay, visible text)
#           Both layers + message display need RTL direction for Hebrew/Arabic.
#
# Solution: 1) Replace any global LTR-forcing rule with unicode-bidi:plaintext.
#           2) Append targeted RTL rules for BOTH input layers, message display,
#              and the messages container. Code blocks and file paths stay LTR.
#
# The script is idempotent — safe to run repeatedly. Skips if already patched.
# Pass --quiet to suppress output (for .bashrc auto-run).

QUIET=false
[ "$1" = "--quiet" ] && QUIET=true

log() { $QUIET || echo "$@"; }

EXT_DIR="$HOME/.vscode/extensions"
CSS_PATTERN="anthropic.claude-code-*/webview/index.css"
MARKER="RTL Patch v2 for Hebrew"
OLD_MARKER="RTL Patch for Hebrew"

RTL_RULES='
/* === RTL Patch v2 for Hebrew/Arabic (fix-claude-rtl.sh) === */

/* --- Input area: both layers must have identical RTL properties --- */
/* Layer 1: actual contenteditable (invisible text, visible caret) */
[class*="messageInput_"]{direction:rtl;text-align:right;unicode-bidi:plaintext}
/* Layer 2: mention mirror overlay (visible text) */
[class*="mentionMirror_"]{direction:rtl;text-align:right;unicode-bidi:plaintext}
/* Input container: ensure flex layout respects RTL */
[class*="messageInputContainer_"]{direction:rtl}
[class*="inputContainer_"]{direction:rtl}
/* Input wrapper */
[class*="inputWrapper_"]{direction:rtl}
/* Selection label (file context chip) — reposition for RTL */
[class*="selectionLabel_"]{right:auto;left:14px;text-align:left;direction:ltr;unicode-bidi:isolate}

/* --- Message display area --- */
[class*="messagesContainer_"]{direction:rtl}
[class*="message_"],[class*="Message"],[class*="content_"],[class*="text_"],[class*="Text_"]{unicode-bidi:plaintext}
[class*="message_"] p,[class*="message_"] li,[class*="message_"] td,[class*="message_"] th,[class*="message_"] blockquote,[class*="message_"] summary{unicode-bidi:plaintext}

/* --- LTR overrides: code, paths, tool names stay left-to-right --- */
[class*="message_"] pre,[class*="message_"] code,[class*="directoryPath"],[class*="filePath"],[class*="toolName"]{direction:ltr!important;unicode-bidi:isolate;text-align:left}
/* Tool call blocks, file diffs, and technical UI elements */
[class*="toolCall_"],[class*="toolResult_"],[class*="diff_"],[class*="Diff_"]{direction:ltr!important;unicode-bidi:isolate}
/* Buttons and action bars stay LTR */
[class*="actions_"],[class*="buttonGroup_"],[class*="toolbar_"]{direction:ltr;unicode-bidi:isolate}
/* Mic button and attached files stay in correct position */
[class*="micButtonWrapper_"]{right:auto;left:0}
[class*="attachedFilesContainer_"]{direction:ltr}

/* === End RTL Patch v2 === */
'

found=0
patched=0

for css in $EXT_DIR/$CSS_PATTERN; do
  [ -f "$css" ] || continue
  found=1

  needs_patch=false

  # Check 1: Global rule still forces LTR?
  if grep -q '\*{direction:ltr;unicode-bidi:normal}' "$css" 2>/dev/null; then
    sed -i 's/\*{direction:ltr;unicode-bidi:normal}/*{unicode-bidi:plaintext}/g' "$css"
    log "[OK] Fixed global direction rule: $css"
    needs_patch=true
  fi

  # Check 2: Old bidi-override still present? (older extension versions)
  if grep -q 'unicode-bidi:bidi-override' "$css" 2>/dev/null; then
    sed -i 's/unicode-bidi:bidi-override/unicode-bidi:plaintext/g' "$css"
    log "[OK] Fixed bidi-override: $css"
    needs_patch=true
  fi

  # Check 3: Remove old v1 RTL patch if present (replaced by v2)
  if grep -q "$OLD_MARKER" "$css" 2>/dev/null && ! grep -q "$MARKER" "$css" 2>/dev/null; then
    # Remove old patch block
    sed -i '/\/\* === RTL Patch for Hebrew\/Arabic/,/\/\* === End RTL Patch ===/d' "$css"
    log "[OK] Removed old v1 RTL patch: $css"
    needs_patch=true
  fi

  # Check 4: RTL v2 rules appended?
  if ! grep -q "$MARKER" "$css" 2>/dev/null; then
    printf '%s' "$RTL_RULES" >> "$css"
    log "[OK] Appended RTL v2 rules: $css"
    needs_patch=true
  fi

  if $needs_patch; then
    patched=$((patched + 1))
  else
    log "[SKIP] Already patched: $css"
  fi
done

if [ "$found" -eq 0 ]; then
  log "[WARN] No Claude Code extension CSS found in $EXT_DIR"
  exit 1
fi

if [ "$patched" -gt 0 ]; then
  log ""
  log "Patched $patched file(s). Reload VS Code (Ctrl+Shift+P -> Reload Window)."
fi

exit 0
