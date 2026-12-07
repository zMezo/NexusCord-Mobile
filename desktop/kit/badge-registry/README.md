# NexusCord community badges

A free, independent registry for community-created profile artwork, not official Discord badges or upstream donor benefits. This first release uses an administrator-managed static registry, not an automated upload site. It is designed for a small community.

## Set up once (registry owner)

1. Create a public GitHub repository (e.g. `nexuscord-badges`). Keep your account credentials private. You do not need a bot, token, paid host or GitHub Pages.
2. Upload the supplied empty `badges.json` to the repository's `main` branch.
3. Copy its Raw URL, e.g. `https://raw.githubusercontent.com/YOUR_GITHUB_NAME/nexuscord-badges/main/badges.json` (replace the example with the actual URL).
4. Share the real URL with all NexusCord users. They enable **NexusSharedBadges** under Plugins, open its settings, enter that URL, and restart Discord. A configured build can instead replace `DEFAULT_REGISTRY` in `kit/plugins/nexusSharedBadges/index.ts` before the installer is compiled. The plugin still needs to be enabled.

## Add or change an approved badge

A user sends the administrator their Discord user ID, image and desired label. Verify ownership of the ID through your community before accepting. Only approve appropriate original or licensed artwork, not official/staff impersonation, scams or abusive images. The registry has no self-service authentication; GitHub write access is the trust boundary. Do not give community members write access.

In the extracted source kit, open CMD in `kit/badge-registry` and run:

```
node manage.mjs add YOUR_DISCORD_USER_ID "My badge" "C:\path\badge.gif"
node manage.mjs list
```

The CLI writes the local `badges.json`; publish that updated file to your GitHub repo. If editing from multiple devices, first download the latest registry. To update a badge, repeat `add` with the same name. Remove one with `node manage.mjs remove USER_ID "My badge"`, or remove all of a user's badges with `node manage.mjs remove USER_ID`. Replace IDs and paths with actual values. Up to three badges per user, 128 × 128 pixels and 48 KiB per image, 40 characters per label, and 4 MiB for the whole registry. Use small artwork (e.g. 32×32). Animated GIF/WebP images use the renderer's existing image support, not a custom animation loop.

## Visibility and privacy

Only clients that enable this plugin and configure the same registry see the badges. A fetch starts roughly eight seconds after the plugin is enabled, and refreshes every 15 minutes. Reopen a profile after refresh. The registry contains public user IDs, labels and embedded images; no Discord login token, account email, messages or per-profile lookup requests are sent by the plugin. GitHub receives the usual network request metadata. Registry data is public, and deleted entries may remain in Git history; tell participants before publishing. The plugin uses HTTPS on raw.githubusercontent.com only, validates the response size and basic raster image headers, rejects external image links/SVG, and does not request broader Discord CSP permissions. Image header checks are not a substitute for manual artwork review.

No registry is currently hosted by this package. The build is a source-build installer, and badge rendering has not been tested in a live Windows Discord session.
