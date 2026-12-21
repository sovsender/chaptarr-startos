# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

- Chaptarr's API is `/api/v1`, not Radarr's `/api/v3`; copy code from Start9's Radarr package with that in mind.
- Keep the `chaptarr` download category: NZBGet rejects a category it has not defined, and `instructions.md` tells users to add exactly that one.
