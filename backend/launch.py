"""Start the built SunSeat UI and API together on an available loopback port."""
import socket
import webbrowser

import uvicorn


def reserve(ports=(8020, 18012, 0)):
    for port in ports:
        sock = socket.socket()
        try:
            sock.bind(("127.0.0.1", port))
        except OSError as error:
            sock.close()
            if not port:
                raise
            print(f"Skipping port {port} ({error})", flush=True)
        else:
            return sock


class LocalServer(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets=sockets)
        if self.started:
            port = sockets[0].getsockname()[1]
            url = f"http://127.0.0.1:{port}/"
            print(f"SunSeat is ready at {url}  Press Ctrl+C to stop.", flush=True)
            try:
                webbrowser.open(url)
            except (webbrowser.Error, OSError):
                print("Open the address above in your browser.")


if __name__ == "__main__":
    with reserve() as listener:
        config = uvicorn.Config("local:site", port=listener.getsockname()[1])
        LocalServer(config).run(sockets=[listener])
