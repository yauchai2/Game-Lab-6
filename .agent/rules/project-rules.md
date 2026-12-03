# Game-Lab-6 Workspace Rules (Antigravity)

1. **Context First**: Always read `AGENTS.md` and `README.md` at the repo root before planning or editing.
2. **Written Chinese for In-Game UI**: All in-game Chinese text (HTML, `js/data.js`, `js/codex.js`, canvas labels, tooltips, modals) MUST be written in formal written Chinese (書面語).
3. **Diegetic Minimalism**: Preserve the v4.0 Diegetic Storybook Minimalist aesthetic. Prefer animations, color-bleed seams, juice-level fills, facial expressions, and icon chips over text walls. Never re-introduce `#inspector-bar`, `#synergy-summary`, `#tutorial-bubble`, or directional recoil arrows (`recoilIdx`).
4. **Zero-Build Vanilla Stack**: Keep the prototype zero-build (HTML5 Canvas 2D + CSS3 + ES6 JS + Web Audio API) with no external npm build pipeline unless explicitly requested.
5. **Mandatory Syntax Check**: After editing any file under `js/`, run:
   `for f in js/*.js; do /opt/homebrew/bin/node --check "$f" || exit 1; done`
6. **Save Compatibility**: Preserve backward compatibility for `localStorage` key `slime_grid_proto_v4`.
7. **Zero Reference Game Names**: Never include external reference game names anywhere in game UI, descriptions, codex, or code.
