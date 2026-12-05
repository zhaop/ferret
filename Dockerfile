# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS node

FROM ubuntu:24.04 AS network
RUN apt-get update && apt-get install -y --no-install-recommends nftables \
    && rm -rf /var/lib/apt/lists/*
COPY docker/network.nft /etc/ferret/network.nft
COPY --chmod=755 docker/network-entrypoint.sh /usr/local/bin/network-entrypoint
ENTRYPOINT ["network-entrypoint"]

FROM ubuntu:24.04 AS dev
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash bubblewrap build-essential ca-certificates curl file fonts-dejavu-core git less nano \
    openssh-server procps python3 python3-venv ripgrep rsync screen shellcheck tini tmux unzip vim zsh \
    && install -d -m 755 /etc/apt/keyrings \
    && curl --fail --silent --show-error --location \
        https://cli.github.com/packages/githubcli-archive-keyring.gpg \
        -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && chmod 644 /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
        > /etc/apt/sources.list.d/github-cli.list \
    && apt-get update && apt-get install -y --no-install-recommends gh \
    && rm -rf /var/lib/apt/lists/* \
    && userdel -r ubuntu \
    && groupadd --gid 1000 dev \
    && useradd --uid 1000 --gid dev --create-home --shell /usr/bin/zsh dev \
    && usermod --password '*' dev \
    && install -d -o dev -g dev /workspace
COPY --from=node /usr/local/ /usr/local/
# System libraries for Playwright's Chromium. The browser itself is downloaded into the home
# volume by `npx playwright install chromium`. Keep the version in sync with package.json.
ARG PLAYWRIGHT_VERSION=1.65.1
RUN npx --yes "playwright@${PLAYWRIGHT_VERSION}" install-deps chromium \
    && rm -rf /var/lib/apt/lists/* /root/.npm
# Client tools are installed into /home/dev. Docker copies them into an empty home volume
# on first start; afterwards the home volume owns them and they update in place.
# Keep the env vars in sync with docker/profile.sh and docker/sshd_config.
ENV NPM_CONFIG_PREFIX=/home/dev/.local
ENV PATH=/home/dev/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
USER dev
ARG CODEX_VERSION=latest
ARG CLAUDE_VERSION=stable
RUN npm install --global "@openai/codex@${CODEX_VERSION}" \
    && curl --fail --silent --show-error --location https://claude.ai/install.sh -o /tmp/install-claude.sh \
    && bash /tmp/install-claude.sh "${CLAUDE_VERSION}" \
    && rm /tmp/install-claude.sh
RUN git clone --depth=1 https://github.com/ohmyzsh/ohmyzsh.git /home/dev/.oh-my-zsh
COPY --chown=dev:dev docker/zshrc /home/dev/.zshrc
USER root

COPY docker/sshd_config /etc/ssh/sshd_config
COPY docker/profile.sh /etc/profile.d/ferret.sh
COPY docker/claude-managed-settings.json /etc/claude-code/managed-settings.json
COPY --chmod=644 docker/codex-config.toml /etc/codex/config.toml
COPY --chmod=644 docker/codex-git.rules /etc/codex/rules/git.rules
COPY --chmod=644 docker/codex-requirements.toml /etc/codex/requirements.toml
COPY --chmod=755 docker/dev-entrypoint.sh /usr/local/bin/dev-entrypoint

WORKDIR /workspace
EXPOSE 22
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/dev-entrypoint"]
