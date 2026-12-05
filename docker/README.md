# Develop in the container

Keep code and development tools in Docker, and connect to them from your Mac.
Run commands below on your Mac unless a step says **inside the container**.

## 1. Set up once

Start Docker Desktop. From the project directory, create an SSH key and copy
the configuration template if you haven't already:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/ferret-sandbox
cp .env.example .env
```

Set `SANDBOX_SSH_PUBLIC_KEY` in `.env` to the full path of the `.pub` file, then
build and start the containers:

```sh
docker compose build
docker compose up -d --wait
```

Add this entry to `~/.ssh/config`, before any `Host *` entry. Match `Port` to
`SANDBOX_SSH_PORT` in `.env` (the example uses 2335).

```sshconfig
Host ferret-dev
    HostName 127.0.0.1
    Port 2335
    User dev
    IdentityFile ~/.ssh/ferret-sandbox
    IdentitiesOnly yes
    ForwardAgent no
    ForwardX11 no
    ServerAliveInterval 30
```

Print the SSH fingerprint, then connect. Compare the fingerprint when SSH asks
whether to trust the server:

```sh
docker compose exec dev /usr/bin/ssh-keygen -lf /var/lib/ferret/ssh/ssh_host_ed25519_key.pub
ssh ferret-dev true
```

For Codex, open `ssh ferret-dev` and run **inside the container**:

```sh
codex login
codex remote-control start
```

Use your ChatGPT account and workspace with MFA enabled. Subsequent container
starts launch the managed app-server automatically.

From your repository on your Mac, send `main` to the container:

```sh
ssh ferret-dev 'git init --initial-branch=main /workspace/repo'
git remote add dev ferret-dev:/workspace/repo
git push dev main:host/main
ssh ferret-dev 'git -C /workspace/repo switch -c main host/main'
```

Use `/workspace/repo` as the main repository. Reserve `host/*` branches for
incoming commits.

## 2. Start work

Run from the project directory on your Mac:

```sh
./docker/start.sh
```

The script starts Docker Desktop and the containers, then forwards web ports
8080–8089 to host ports 23350–23359 in the background. Running it again reuses
the existing tunnel.

The container starts Codex's managed app-server as `dev`. For phone pairing,
see [Codex remote control](#codex-remote-control).

Connect your editor or agent app to `ferret-dev` over SSH and open the repository.
For a shell, run `ssh ferret-dev`.

SSH shells use zsh with Oh My Zsh and start in `/workspace`. Customize
`~/.zshrc` inside the container.

To send newer host commits, run from your repository on your Mac:

```sh
git push dev main:host/main
```

Then merge or rebase onto `host/main` in the container when ready.

To bring container commits back to your Mac, run `git fetch dev`.

## 3. View the game

**Inside the container**, start the web dev server from `/workspace/repo`:

```sh
npm install   # first time, and after dependencies change
npm run dev
```

It listens on `127.0.0.1:8080`, which is where the tunnel connects, or on the next
free port up to 8089 if 8080 is taken; the terminal shows which. Leave it running
and open the matching host URL: port 8080 maps to
[http://127.0.0.1:23350](http://127.0.0.1:23350), 8081 to 23351, and so on.

## 4. Stop work

To close the web tunnel, run on your Mac:

```sh
ssh -S "${TMPDIR:-/tmp}/ferret-web-${UID}.sock" -O exit ferret-dev
```

Containers keep running. To stop them too, run from the project directory:

```sh
docker compose down
```

## Reference

### Storage and updates

| Container path        | What persists there                                                       |
| --------------------- | ------------------------------------------------------------------------- |
| `/workspace`          | Repositories, worktrees, dependencies, and build output.                  |
| `/home/dev`           | Development tools, Codex, Claude Code, settings, credentials, and session history. |
| `/var/lib/ferret/ssh` | The SSH server's identity, so rebuilding does not change its fingerprint. |

`/tmp` and `/run` are temporary. The rest of the container filesystem is read-only.
All sessions share the same user and files; they are not isolated from each other.

Update user tools inside the container. Rebuilding the image does not update an
existing `/home/dev` volume. The image seeds `~/.zshrc` from `docker/zshrc` for
new home volumes; merge changes manually into an existing `~/.zshrc`.

System packages come from the image; the `dev` user can't install them. Add them
to `Dockerfile` and rebuild.

The launcher keeps existing containers, even after you rebuild their images.
To apply image updates, stop work and run on your Mac:

```sh
docker compose down
docker compose build --pull
./docker/start.sh
```

**`docker compose down --volumes` deletes the stored code, credentials, session
history, and SSH identity.** Keep backups of work you need to preserve.

### GitHub access

The image includes the GitHub CLI (`gh`). Give it a fine-grained personal access
token limited to this repository. To store the token, run **inside the container**
and paste the token when prompted, then press Enter and Ctrl-D:

```sh
gh auth login --with-token
gh auth setup-git
```

`gh` keeps the token in `~/.config/gh/hosts.yml` in the home volume, where every
session in the container can use it. `gh auth setup-git` lets `git` use it for
HTTPS remotes. Use an HTTPS URL for the GitHub remote:

```sh
git remote add origin https://github.com/<owner>/<repo>.git
```

To replace an expired token, run `gh auth login --with-token` again.

### Codex remote control

Codex desktop and ChatGPT on iOS share the container's managed app-server.
Sign in to the iOS app with the same account and workspace as Codex. To pair
your phone, run **inside the container**:

```sh
codex remote-control pair
```

In ChatGPT on iOS, open **Codex** (or **Remote**) and enter the pairing code.
Keep the Mac awake and the container running for phone access.

`docker/zshrc` sets `CODEX_SSH_SKIP_APP_SERVER_BOOT=true` so the desktop's SSH
proxy uses the managed server. This is an undocumented desktop setting.

If Codex startup fails, SSH remains available. Check `docker compose logs dev`
on your Mac, then retry `codex remote-control start` inside the container.

### Codex permissions

Codex uses `ferret-dev` for workspace and npm cache writes, network access,
and **Approve for me** approvals. Git rules allow `git add` and `git commit`
outside the sandbox without additional permission prompts.

### Access restrictions

- Only the SSH public key is mounted from your Mac. Personal folders, private
  keys, and the host Docker socket are not mounted.
- SSH accepts key authentication as `dev`, without sudo. SSH-agent and X11
  forwarding are disabled. The SSH port is reachable only from your Mac.
- Public IPv4 internet access is allowed. New connections to private, link-local,
  and reserved addresses are blocked; IPv6 internet access is blocked too.
- A host or LAN service exposed through a public address, tunnel, or proxy can
  still be reached.

The `network` container installs the firewall; the `dev` container shares that
network but cannot change its rules. Recreate both together, using the update
steps above.

To check the restrictions, run from the project directory on your Mac:

```sh
docker compose exec -T --user dev dev python3 - < docker/check-network.py
```

For project commands run through `docker compose exec`, include `--user dev`;
otherwise Docker runs them as root.

### Desktop client tools

Desktop apps can give agents in SSH sessions tools that run on your Mac. These
files restrict the tools available through Codex and Claude Code:

- `docker/codex-requirements.toml`
- `docker/claude-managed-settings.json`

Codex desktop supplies `codex_app` tools to SSH sessions independently of these
settings. These tools can access desktop app data, including other chats and
projects, and open browser URLs on your Mac. They run outside the container's
filesystem and network restrictions.
