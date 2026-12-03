import { DurableObject } from "cloudflare:workers";

export class Leaderboard extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec(`CREATE TABLE IF NOT EXISTS players (
      reached INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL, floor INTEGER NOT NULL, owner TEXT NOT NULL
    )`);
    this.db.exec("CREATE INDEX IF NOT EXISTS high_scores ON players(floor DESC, reached)");
  }

  standings(id) {
    const top = this.db.exec("SELECT name, floor FROM players ORDER BY floor DESC, reached LIMIT 10")
      .toArray().map((row, i) => ({ ...row, rank: i + 1 }));
    const mine = id ? this.db.exec(`SELECT p.name, p.floor,
      1 + (SELECT count(*) FROM players x WHERE x.floor > p.floor
        OR (x.floor = p.floor AND x.reached < p.reached)) AS rank
      FROM players p WHERE p.id = ?`, id).toArray()[0] : null;
    return { top, mine: mine ?? null };
  }

  submit(name, floor, owner) {
    const id = name.toLowerCase();
    return this.ctx.storage.transactionSync(() => {
      const old = this.db.exec("SELECT owner, floor FROM players WHERE id = ?", id).toArray()[0];
      if (old && old.owner !== owner) return null;
      if (!old || floor > old.floor) {
        this.db.exec("INSERT OR REPLACE INTO players(id,name,floor,owner) VALUES(?,?,?,?)", id, name, floor, owner);
      }
      return this.standings(id);
    });
  }
}

function playerName(raw) {
  if (typeof raw !== "string") return null;
  const name = raw.normalize("NFKC").trim();
  return [...name].length <= 16 && !/[\p{C}\p{Zl}\p{Zp}]/u.test(name) ? name : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = { "Cache-Control": "no-store", "Vary": "Origin" };
    const reply = (value, status = 200) => Response.json(value, { status, headers });
    if (url.pathname !== "/api/ranking") return reply({}, 404);
    const origin = request.headers.get("Origin");
    if (origin && origin !== env.GAME_ORIGIN && origin !== url.origin) return reply({}, 403);
    if (origin) headers["Access-Control-Allow-Origin"] = origin;
    if (request.method === "OPTIONS") {
      headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
      headers["Access-Control-Allow-Headers"] = "Content-Type";
      headers["Access-Control-Max-Age"] = "86400";
      return new Response(null, { status: 204, headers });
    }
    const board = env.BOARD.getByName("global");
    if (request.method === "GET") {
      const id = playerName(url.searchParams.get("id") ?? "");
      return id === null ? reply({}, 400) : reply(await board.standings(id.toLowerCase()));
    }
    if (request.method !== "POST") return reply({}, 405);
    if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return reply({}, 415);
    if (+request.headers.get("Content-Length") > 2048 || !request.body) return reply({}, 400);
    let data;
    try {
      const reader = request.body.getReader(), bytes = new Uint8Array(2048);
      let length = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (length + value.length > bytes.length) { await reader.cancel(); return reply({}, 400); }
        bytes.set(value, length); length += value.length;
      }
      data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
    } catch { return reply({}, 400); }
    const name = playerName(data?.id), floor = data?.score, owner = data?.owner;
    if (!name || !Number.isSafeInteger(floor) || floor < 0 || floor > 2147483647 ||
      typeof owner !== "string" || !/^[a-f0-9]{48}$/.test(owner)) return reply({}, 400);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
    const key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
    const standings = await board.submit(name, floor, key);
    return standings ? reply(standings) : reply({}, 409);
  }
};
