# Bootstrap handoff

This file tells the agent setting up the Ferret repository what to do. Read
[AGENTS.md](AGENTS.md) and [docs/brief.md](docs/brief.md) first. Delete this file once the
bootstrap is complete, and keep anything that remains useful in AGENTS.md or the repository's
docs.

Ask the lead for anything this file doesn't settle, such as the itch.io project or the name of
the itch API key secret.

## 1. Development container

The container setup is already in the repository: `Dockerfile`, `compose.yaml`, `.env.example`
and `docker/`, with instructions in [docker/README.md](docker/README.md). The lead builds it and
moves the repository into it.

If the web stack needs system packages, add them to `Dockerfile`; the `dev` user can't install
them. Keep `docker/README.md` accurate when the setup changes.

## 2. Web project

Ferret is a browser game that will be published on itch.io as an HTML5 game.

- Choose the tooling that lets agents and the lead iterate fastest: mainstream web technology
  that agents know well, a short build, and a dev server with hot reload that the lead opens in
  a browser on the Mac through a forwarded port (see docker/README.md).
- The built game must work as an itch.io HTML5 upload: `index.html` at the root and relative
  asset paths.
- Set up only enough to show that the toolchain works in the browser. Game work starts with the
  lead.

## 3. Deployment

Pushing a version tag (for example `v0.1.0`) builds the game and uploads it to the itch.io
project with butler from a GitHub Actions workflow. Start from this example, which pins butler
and verifies its checksum. Replace the placeholders in angle brackets.

```yaml
name: release

on:
  push:
    tags:
      - "v[0-9]+.[0-9]+.[0-9]+*"
  workflow_dispatch:
    inputs:
      version:
        description: "Version, in the form v1.2.3"
        required: true
        type: string

env:
  # The itch.io project, in the form `user-name/project-name`.
  ITCH_TARGET: <itch-user>/<itch-project>

permissions:
  contents: read

jobs:
  release-web:
    runs-on: ubuntu-latest
    env:
      VERSION: ${{ inputs.version || github.ref_name }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Build
        run: |
          <install the toolchain and dependencies>
          <build the game into BUILD_DIR>

      - name: Install verified Butler
        # Update the version and archive SHA-256 together from the official broth download.
        # The hash pins reviewed bytes; do not fetch the expected checksum at runtime.
        env:
          BUTLER_VERSION: 15.32.0
          BUTLER_SHA256: 2335971394ef6596f95ded0833e85ee28755e13761716ef4c91d6b11f69162f5
        run: |
          curl --fail --show-error --location --retry 3 \
            --output butler.zip \
            "https://broth.itch.zone/butler/linux-amd64/$BUTLER_VERSION/archive/default"
          printf '%s  %s\n' "$BUTLER_SHA256" butler.zip | sha256sum --check --strict
          unzip butler.zip
          chmod +x butler
          ./butler -V

      - name: Upload to itch.io
        env:
          BUTLER_API_KEY: ${{ secrets.<ITCH_API_KEY_SECRET> }}
        run: |
          ./butler push \
            --fix-permissions \
            --userversion="$VERSION" \
            <BUILD_DIR> \
            "$ITCH_TARGET:<channel>"
```

After the first upload, the lead marks it as playable in the browser on the itch.io project
page.

## 4. Finish

- Add the commands for starting the dev server, building and releasing to AGENTS.md, and link
  docker/README.md from it.
- Make sure both Claude Code and Codex load AGENTS.md. Claude Code reads `CLAUDE.md`; a
  `CLAUDE.md` containing only `@AGENTS.md` imports it.
- Delete this file.
