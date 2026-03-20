# Claude Code RTL for VS Code 🔄

Adds **right-to-left (RTL)** text support for **Hebrew, Arabic, Persian, Urdu** and other RTL languages in [Claude Code](https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code)'s **VS Code** extension.

## The Problem

Claude Code's webview renders all text left-to-right (LTR). When typing or reading Hebrew, Arabic, or Persian text, the content appears misaligned, overflows, or becomes invisible — only revealed when selecting with the mouse.

**Root cause:** Claude Code uses a two-layer input system:
- An invisible `contenteditable` div (handles typing and caret)
- A visible overlay mirror (displays the formatted text)

Both layers need RTL direction properties, but only the invisible layer was receiving text — causing the visible text to render in the wrong direction.

## The Fix

This extension automatically patches Claude Code's CSS to:

| Area | What's Fixed |
|------|-------------|
| **Input field** | Both the invisible input layer AND the visible mirror overlay get `direction: rtl` |
| **Message display** | Chat messages use `unicode-bidi: plaintext` for automatic direction detection |
| **Code blocks** | `pre`, `code`, file paths, diffs, and tool calls remain LTR |
| **UI elements** | Buttons, toolbars, and action bars remain LTR |

## Installation

### Option 1: Download VSIX from GitHub (recommended)

1. Go to [**Releases**](https://github.com/Gold-b/claude-code-rtl/releases/latest)
2. Download **`claude-code-rtl-1.0.0.vsix`**
3. In VS Code: `Ctrl+Shift+P` → type **"Install from VSIX"** → select the downloaded file
4. Click **Reload Window** when prompted

Or install directly from the terminal:
```bash
code --install-extension claude-code-rtl-1.0.0.vsix
```

### Option 2: One-line install via CLI

```bash
# Download + install in one step
curl -fsSL https://github.com/Gold-b/claude-code-rtl/releases/latest/download/claude-code-rtl-1.0.0.vsix -o /tmp/claude-code-rtl.vsix && code --install-extension /tmp/claude-code-rtl.vsix
```

### Option 3: Standalone script (no extension)

If you prefer not to install an extension, use the bash script directly:
```bash
# Download and run once (re-run after Claude Code updates)
curl -fsSL https://raw.githubusercontent.com/Gold-b/claude-code-rtl/main/fix-claude-rtl.sh | bash
```

Auto-run on every shell session (add to `~/.bashrc`):
```bash
echo '[ -f "$HOME/fix-claude-rtl.sh" ] && bash "$HOME/fix-claude-rtl.sh" --quiet &' >> ~/.bashrc
curl -fsSL https://raw.githubusercontent.com/Gold-b/claude-code-rtl/main/fix-claude-rtl.sh -o ~/fix-claude-rtl.sh
```

## Usage

**Zero configuration needed** — just install and it works.

The extension automatically patches Claude Code's CSS on startup and after every Claude Code update. No action required.

### Commands

| Command | Description |
|---------|-------------|
| `Claude Code RTL: Apply RTL Patch` | Manually apply/reapply the patch |
| `Claude Code RTL: Remove RTL Patch` | Remove the patch and revert to default LTR |

### Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `claudeCodeRtl.autoApply` | `true` | Automatically apply patch on startup and after updates |
| `claudeCodeRtl.inputDirection` | `rtl` | Input area direction: `rtl` (always RTL) or `auto` (detect from content) |

## Screenshots

### Before (broken RTL)
Hebrew text overflows and hides on the right side of the input field:

![Before — broken RTL input](images/before.png)

### After (fixed RTL)
Text displays correctly right-to-left:

![After — fixed RTL input](images/after.png)

## Supported Languages

Any language written right-to-left:
- 🇮🇱 **Hebrew** (עברית)
- 🇸🇦 **Arabic** (العربية)
- 🇮🇷 **Persian/Farsi** (فارسی)
- 🇵🇰 **Urdu** (اردو)
- Other RTL scripts (Syriac, Thaana, etc.)

## How It Works

The extension modifies Claude Code's webview CSS file (`~/.vscode/extensions/anthropic.claude-code-*/webview/index.css`) to add RTL-aware CSS rules. Key techniques:

1. **`unicode-bidi: plaintext`** — Lets the browser's native Unicode BiDi algorithm detect text direction from content
2. **`direction: rtl`** — Sets default direction for input and message areas
3. **`unicode-bidi: isolate`** — Isolates LTR content (code, paths) from RTL context
4. **Two-layer sync** — Ensures both the invisible input div and the visible mirror overlay have matching RTL properties

The patch is:
- **Idempotent** — safe to apply multiple times
- **Non-destructive** — can be cleanly removed
- **Auto-updating** — reapplies after Claude Code updates
- **Backward-compatible** — handles multiple Claude Code versions

## Compatibility

- **VS Code:** 1.85.0+
- **Claude Code Extension:** All versions (tested with 2.1.76 – 2.1.79)
- **OS:** Windows, macOS, Linux

> **Note:** This extension is for Claude Code's **VS Code extension** only. Claude Code in the terminal relies on your terminal emulator's RTL support, and the browser-based claude.ai already handles RTL natively.

## Contributing

Issues and pull requests welcome at [GitHub](https://github.com/Gold-b/claude-code-rtl).

## License

[MIT](LICENSE)

## Credits

Created by [Gold-B](https://github.com/Gold-b) — born from the need to use Claude Code in Hebrew.
