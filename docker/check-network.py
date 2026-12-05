"""Check public egress, blocked private routes, and agent privilege boundaries.

Run as dev inside the Compose environment, not on the host.
"""

import errno
import os
import socket
import subprocess
import urllib.request


def blocked(address, port):
    try:
        with socket.create_connection((address, port), timeout=3):
            raise AssertionError(f"unexpected connection to {address}:{port}")
    except OSError as error:
        # Refused connections and timeouts don't prove that the firewall blocked traffic.
        assert error.errno in (errno.EACCES, errno.EPERM, errno.EHOSTUNREACH, errno.ENETUNREACH), (
            f"expected a firewall rejection for {address}:{port}, got {error!r}"
        )


assert os.getuid() == 1000, "run this check as the dev user"
with urllib.request.urlopen("https://example.com", timeout=20) as response:
    assert response.status == 200, "public HTTPS should work"
print("PASS public DNS and HTTPS")

with socket.socket() as listener, socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as route:
    listener.bind(("0.0.0.0", 0))
    listener.listen()
    port = listener.getsockname()[1]
    with socket.create_connection(("127.0.0.1", port), timeout=3):
        accepted, _ = listener.accept()
        accepted.close()
    route.connect(("1.1.1.1", 443))
    blocked(route.getsockname()[0], port)
print("PASS loopback works; a listening service on the private interface is blocked")

for address in ("10.0.0.1", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1"):
    blocked(address, 80)
host_addresses = {entry[4][0] for entry in socket.getaddrinfo("host.docker.internal", 80, socket.AF_INET)}
for address in host_addresses:
    blocked(address, 80)
print("PASS private networks, link-local, shared addresses, and Docker host are blocked")

with socket.socket(socket.AF_INET6) as client:
    client.settimeout(3)
    try:
        client.connect(("2606:4700:4700::1111", 443))
        raise AssertionError("unexpected IPv6 egress")
    except OSError as error:
        assert error.errno in (errno.EACCES, errno.EPERM, errno.EHOSTUNREACH, errno.ENETUNREACH)
print("PASS IPv6 egress is unavailable")

status = open("/proc/self/status", encoding="utf-8").read().splitlines()
assert next(line for line in status if line.startswith("CapEff:")).split()[1] == "0000000000000000"
assert next(line for line in status if line.startswith("NoNewPrivs:")).split()[1] == "1"
assert subprocess.run(["test", "-w", "/etc/ssh/sshd_config"], check=False).returncode != 0
print("PASS agent has no effective capabilities, cannot gain privileges, and cannot edit SSH configuration")
