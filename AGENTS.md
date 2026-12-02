<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

## Frontend layout guidelines

- Mobile responsiveness is required for every frontend change, not a later task. Use a compact shared mobile header and bottom navigation for protected pages, with the sidebar on desktop. Avoid duplicate mobile page headers.
- Never put an avatar, flexible identity text, and a wide action button in one unbounded wrapping row on mobile. Stack identity and actions explicitly; switch to columns only when sufficient width exists. Test empty profiles and long names as well as populated profiles. Compilation is not visual verification.
- Reserve space for fixed navigation and device safe areas; ensure dialogs, save buttons and map controls are not obscured. Keep tap targets at least 44px and forms single-column on narrow screens. Check widths of 320, 390 and 768 CSS pixels as well as desktop when preview access permits.

- Keep all screens comfortably sized at 100% browser zoom, including laptops with Windows display scaling. Use CSS viewport dimensions, not screenshot pixel dimensions, to judge layout.
- Use Tailwind and compact, consistent spacing: approximately 64px headers, 24–32px page padding, 20–24px card padding, and 20–24px section gaps. Prefer 30px page titles and 20–24px section headings.
- Keep body text readable (normally 16px), form controls around 44–48px tall, and respect user font settings. Never fix oversized layouts with CSS zoom, transform scaling, reduced root font size, or clipped content.
- Decorative profile banners should be around 112–128px tall and avatars around 80px. Do not copy large reference-image proportions blindly.
- Check mobile and laptop layouts (including 1366x768 and 1536x864 CSS viewports where possible). Allow natural scrolling for forms; keep the desktop map within its viewport with independently scrollable panels.
- Apply shared layout changes consistently across Profile, Edit Profile, Explore, Settings, Sign In, and Sign Up. Keep functions small, names straightforward, and abstractions limited to actual reuse.
