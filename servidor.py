"""Servidor local de Arena de Cartas (LAB 4).

Igual que `python -m http.server`, pero:
- le indica al navegador que no guarde copias viejas de los archivos;
- en /ip responde la dirección de esta PC en la red de tu casa, para que el
  juego arme el código QR que se escanea con el celular.
"""
import http.server
import json
import socket
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


def ip_local():
    """Dirección de la PC en el wifi de la casa (no manda datos a internet)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class SinCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}

    def do_GET(self):
        if self.path.split("?")[0] == "/ip":
            body = json.dumps({"ip": ip_local(), "port": PORT}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, *args):
        pass


class Servidor(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with Servidor(("", PORT), SinCache) as httpd:
        print(f"Arena de Cartas en http://localhost:{PORT}/")
        print(f"Desde el celular (mismo wifi): http://{ip_local()}:{PORT}/")
        print("Cerrá esta ventana para detener el juego.")
        httpd.serve_forever()
