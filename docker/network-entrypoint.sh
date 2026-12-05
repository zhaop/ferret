#!/usr/bin/env bash
set -euo pipefail

# Apply the complete ruleset atomically, including on container restart.
{
    if nft list table inet ferret >/dev/null 2>&1; then
        echo 'delete table inet ferret'
    fi
    cat /etc/ferret/network.nft
} | nft --file -
exec sleep infinity
