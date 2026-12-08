import { ALL_PERMS, hashPassword } from "../lib/auth.js";

export function createMockSupabase(overrides = {}) {
  const adminPerms = Object.fromEntries(ALL_PERMS.map((key) => [key, true]));
  const db = {
    roles: [{ id: "r1", name: "Admin", perms: adminPerms }],
    users: [
      {
        id: "u1",
        name: "mina",
        password_hash: hashPassword("test1234"),
        role_id: "r1",
      },
    ],
    classes: [
      {
        id: "c1",
        name: "Class A",
        year: 2026,
        weekdays: [5],
        special_days: [],
        records: {},
      },
    ],
    students: [
      { id: "s1", class_id: "c1", name: "Ali", position: 0, code: "123456" },
    ],
    points: [],
    todos: [
      {
        id: "t1",
        user_id: "u1",
        text: "hello",
        done: false,
        created_at: "2026-12-01T10:00:00Z",
      },
    ],
    audit_log: [],
    ...overrides,
  };

  const calls = [];

  const ok = (body) =>
    Promise.resolve({
      ok: true,
      status: 200,
      text: async () =>
        typeof body === "string" ? body : JSON.stringify(body),
      json: async () => body,
    });

  globalThis.fetch = (url, opts = {}) => {
    const u = String(url);
    if (!u.includes("/rest/v1/")) return ok([]);
    const table = u.split("/rest/v1/")[1].split("?")[0];
    const method = opts.method || "GET";
    calls.push(method + " " + table);
    if (!db[table]) db[table] = [];
    if (method === "GET") return ok(db[table]);
    if (method === "POST") {
      const rows = [].concat(JSON.parse(opts.body));
      rows.forEach((row) => {
        const i = db[table].findIndex((x) => x.id === row.id);
        if (i >= 0) db[table][i] = row;
        else db[table].push(row);
      });
      return ok(rows);
    }
    if (method === "DELETE") {
      const ids = decodeURIComponent(u.match(/id=in\.\(([^)]+)\)/)[1]).split(
        ",",
      );
      db[table] = db[table].filter((row) => !ids.includes(row.id));
      return ok("");
    }
    return ok("");
  };

  return { db, calls };
}
