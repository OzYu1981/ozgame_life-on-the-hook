"""Start the portrait game and its shared leaderboard: python server.py"""

import argparse
import json
import re
import sqlite3
import time
import unicodedata
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

ROOT = Path(__file__).resolve().parent


def player_id(raw):
    if not isinstance(raw, str):
        raise ValueError()
    name = unicodedata.normalize("NFKC", raw).strip()
    if len(name) > 16 or any(not ch.isprintable() for ch in name):
        raise ValueError()
    return name


class GameHandler(BaseHTTPRequestHandler):
    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def rankings(self, name, score=None, owner=None):
        db = sqlite3.connect(self.server.db_path, timeout=5)
        try:
            with db:
                if score is not None:
                    db.execute("BEGIN IMMEDIATE")
                    old = db.execute("SELECT owner, floor FROM players WHERE id=?", (name.casefold(),)).fetchone()
                    if old and old[0] != owner:
                        self.send_json(409, {})
                        return
                    if not old or score > old[1]:
                        db.execute("INSERT OR REPLACE INTO players VALUES (?, ?, ?, ?, ?)",
                                   (name.casefold(), name, owner, score, time.time_ns()))
                else:
                    db.execute("BEGIN")
                ranking = """WITH ranked AS
                    (SELECT id, name, floor, ROW_NUMBER() OVER
                    (ORDER BY floor DESC, reached, id) AS rank FROM players) """
                db.row_factory = sqlite3.Row
                top = db.execute(ranking + "SELECT name,floor,rank FROM ranked ORDER BY rank LIMIT 10")
                result = {"top": [dict(row) for row in top]}
                mine = db.execute(ranking + "SELECT name,floor,rank FROM ranked WHERE id=?", (name.casefold(),)).fetchone()
                result["mine"] = dict(mine) if mine else None
        finally:
            db.close()
        self.send_json(200, result)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/api/ranking":
            try:
                self.rankings(player_id(parse_qs(url.query).get("id", [""])[0]))
            except ValueError:
                self.send_json(400, {})
            return
        resource = unquote(url.path).lstrip("/") or "index.html"
        path = (ROOT / resource).resolve()
        allowed = path == ROOT / "index.html" or any(path.is_relative_to(ROOT / folder) for folder in ("assets", "app", "docs"))
        if not allowed or not path.is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        body = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", guess_type(path)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if urlsplit(self.path).path != "/api/ranking":
            self.send_json(404, {})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {})
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 2048:
                raise ValueError()
            body = json.loads(self.rfile.read(size))
            name, score, owner = player_id(body["id"]), body["score"], body["owner"]
            if not name or type(score) is not int or not 0 <= score <= 2147483647:
                raise ValueError()
            if not isinstance(owner, str) or not re.fullmatch("[a-f0-9]{48}", owner):
                raise ValueError()
        except (KeyError, TypeError, ValueError):
            self.send_json(400, {})
            return
        self.rankings(name, score, owner)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8778)
    parser.add_argument("--database", type=Path, default=ROOT / ".local" / "ranking.sqlite3")
    args = parser.parse_args()
    args.database.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(args.database) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS players
            (id TEXT PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL,
             floor INTEGER NOT NULL, reached INTEGER NOT NULL)""")
    with ThreadingHTTPServer((args.bind, args.port), GameHandler) as server:
        server.db_path = args.database
        server.serve_forever()
