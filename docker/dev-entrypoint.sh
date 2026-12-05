#!/bin/bash
set -euo pipefail
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin

install -d -m 755 /run/sshd /run/authorized_keys
install -d -m 1777 /tmp/.X11-unix
install -d -m 1777 /run/screen
install -m 644 /run/authorized_keys.pub /run/authorized_keys/dev
install -d -o dev -g dev /workspace /home/dev
install -d -m 700 /var/lib/ferret/ssh
if [[ ! -f /var/lib/ferret/ssh/ssh_host_ed25519_key ]]; then
    ssh-keygen -q -t ed25519 -N '' -f /var/lib/ferret/ssh/ssh_host_ed25519_key
fi
/usr/sbin/sshd -t

# Remote control startup must not delay or prevent SSH access.
(
    if ! runuser -u dev -- /bin/bash -ec \
        '. /etc/profile.d/ferret.sh; exec codex remote-control start'; then
        echo 'Codex remote control did not start. Sign in as dev and run: codex remote-control start' >&2
    fi
) &

exec /usr/sbin/sshd -D -e
