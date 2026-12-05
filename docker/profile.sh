#!/bin/sh
# Login shells reset PATH through /etc/profile before sourcing this file.
# Keep the env vars in sync with Dockerfile and docker/sshd_config.
export NPM_CONFIG_PREFIX=/home/dev/.local
export PATH=/home/dev/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
