# qw-glass-kit

Liquid Glass / macOS-window GUI kit for plain HTML sites. Source in `src/`, demo in `demo/`, checks in `tools/`.

- Follow the `glass-kit` skill (`.claude/skills/glass-kit/SKILL.md`) for every UI change.
- After a change: `npm run check` (also runs automatically after edits) and `npm run check:contrast` (needs Chrome; set `CHROME=` if it isn't found).
- Animations live in `src/motion.*`; read the skill's `motion.md` before touching them.
- Keep it dependency-free at runtime: no frameworks, no build step.
