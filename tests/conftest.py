"""The default suite may use loopback. External network traffic is a test failure."""
import ipaddress
import socket

import pytest


@pytest.fixture(autouse=True)
def loopback_only(monkeypatch):
    original = socket.socket.connect
    resolve = socket.getaddrinfo

    def check(host):
        if host in (None, "", "localhost", b"localhost"):
            return
        if isinstance(host, bytes):
            host = host.decode()
        try:
            if ipaddress.ip_address(host).is_loopback:
                return
        except ValueError:
            pass
        raise AssertionError(f"Unexpected external network destination {host!r}")

    def local_connect(sock, address):
        if isinstance(address, tuple):
            check(address[0])
        return original(sock, address)

    def local_resolve(host, *args, **kwargs):
        check(host)
        return resolve(host, *args, **kwargs)

    monkeypatch.setattr(socket.socket, "connect", local_connect)
    monkeypatch.setattr(socket, "getaddrinfo", local_resolve)
