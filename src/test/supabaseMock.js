const defaultDb = () => ({
  roles: [{ id: "r1", name: "Admin", perms: {} }],
  profiles: [
    {
      id: "u1",
      username: "mina",
      role_id: "r1",
      first_name: "Mina",
      last_name: "Emad",
      phone: null,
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
});

const defaultPasswords = () => ({ mina: "test1234" });

export function createSupabaseMock() {
  let db = defaultDb();
  let passwords = defaultPasswords();
  let session = null;
  const calls = [];

  const matches = (row, filters) =>
    filters.every(([col, val, op]) =>
      op === "in" ? val.includes(row[col]) : row[col] === val,
    );

  function exec(op) {
    const rows = db[op.table] || (db[op.table] = []);
    if (op.type === "select") {
      const out = rows.filter((row) => matches(row, op.filters));
      return { data: op.single ? out[0] || null : out, error: null };
    }
    if (op.type === "update") {
      rows
        .filter((row) => matches(row, op.filters))
        .forEach((row) => Object.assign(row, op.payload));
      return { data: null, error: null };
    }
    if (op.type === "upsert" || op.type === "insert") {
      [].concat(op.payload).forEach((row) => {
        const i = rows.findIndex((x) => x.id === row.id);
        if (i >= 0) rows[i] = { ...rows[i], ...row };
        else rows.push(row);
      });
      return { data: null, error: null };
    }
    if (op.type === "delete") {
      db[op.table] = rows.filter((row) => !matches(row, op.filters));
      return { data: null, error: null };
    }
    return { data: null, error: null };
  }

  function from(table) {
    const op = {
      table,
      type: "select",
      payload: null,
      filters: [],
      single: false,
    };
    const builder = {
      select() {
        return builder;
      },
      update(payload) {
        op.type = "update";
        op.payload = payload;
        return builder;
      },
      insert(payload) {
        op.type = "insert";
        op.payload = payload;
        return builder;
      },
      upsert(payload) {
        op.type = "upsert";
        op.payload = payload;
        return builder;
      },
      delete() {
        op.type = "delete";
        return builder;
      },
      eq(col, val) {
        op.filters.push([col, val]);
        return builder;
      },
      in(col, vals) {
        op.filters.push([col, vals, "in"]);
        return builder;
      },
      maybeSingle() {
        op.single = true;
        return Promise.resolve(exec(op));
      },
      then(resolve, reject) {
        return Promise.resolve(exec(op)).then(resolve, reject);
      },
    };
    return builder;
  }

  const auth = {
    getSession: async () => ({ data: { session } }),
    signInWithPassword: async ({ email, password }) => {
      const username = email.split("@")[0];
      const profile = db.profiles.find((p) => p.username === username);
      if (!profile || passwords[username] !== password) {
        return { data: {}, error: new Error("Invalid login credentials") };
      }
      session = { access_token: "token", user: { id: profile.id } };
      return { data: { session, user: session.user }, error: null };
    },
    signUp: async ({ email, password, options }) => {
      const username = email.split("@")[0];
      if (db.profiles.some((p) => p.username === username)) {
        return { data: {}, error: new Error("User already registered") };
      }
      const id = "u" + Math.random().toString(36).slice(2, 8);
      const meta = (options && options.data) || {};
      db.profiles.push({
        id,
        username: meta.username || username,
        role_id: null,
        first_name: null,
        last_name: null,
        phone: null,
      });
      passwords[username] = password;
      session = { access_token: "token", user: { id } };
      return { data: { session, user: { id } }, error: null };
    },
    signOut: async () => {
      session = null;
      return { error: null };
    },
    onAuthStateChange: () => ({
      data: { subscription: { unsubscribe() {} } },
    }),
    getUser: async () =>
      session
        ? { data: { user: session.user }, error: null }
        : { data: { user: null }, error: new Error("not signed in") },
  };

  const rpc = async (name, args = {}) => {
    calls.push("rpc " + name);
    if (name !== "bootstrap_admin") return { data: null, error: null };
    const hasAdmin = db.profiles.some((p) => {
      const role = db.roles.find((r) => r.id === p.role_id);
      return (
        role &&
        Object.keys(role.perms).length > 0 &&
        Object.values(role.perms).every((v) => v === true)
      );
    });
    if (hasAdmin)
      return { data: null, error: new Error("an admin already exists") };
    const role = db.roles.find((r) => r.id === "admin");
    if (role) {
      role.name = args.role_name;
      role.perms = args.role_perms;
    } else {
      db.roles.push({
        id: "admin",
        name: args.role_name,
        perms: args.role_perms,
      });
    }
    const me = db.profiles.find((p) => p.id === session?.user.id);
    if (me) me.role_id = "admin";
    return { data: null, error: null };
  };

  const functions = {
    invoke: async (name, { body } = {}) => {
      calls.push("fn " + name + " " + body.action);
      if (name !== "admin-users") return { data: {}, error: null };
      if (body.action === "create") {
        const id = "u" + Math.random().toString(36).slice(2, 8);
        db.profiles.push({
          id,
          username: body.username,
          role_id: body.roleId || null,
          first_name: body.firstName || null,
          last_name: body.lastName || null,
          phone: body.phone || null,
        });
        passwords[body.username] = body.password;
        return { data: { id }, error: null };
      }
      if (body.action === "update") {
        const profile = db.profiles.find((p) => p.id === body.userId);
        if (!profile) {
          const context = {
            json: async () => ({ error: "User not found." }),
          };
          return {
            data: null,
            error: Object.assign(new Error("Edge function error"), { context }),
          };
        }
        profile.username = body.username;
        profile.first_name = body.firstName;
        profile.last_name = body.lastName;
        profile.phone = body.phone;
        return { data: { ok: true }, error: null };
      }
      if (body.action === "password") {
        const profile = db.profiles.find((p) => p.id === body.userId);
        if (profile) passwords[profile.username] = body.password;
        return { data: { ok: true }, error: null };
      }
      if (body.action === "delete") {
        db.profiles = db.profiles.filter((p) => p.id !== body.userId);
        return { data: { ok: true }, error: null };
      }
      return { data: {}, error: null };
    },
  };

  return {
    client: { auth, from, rpc, functions },
    get db() {
      return db;
    },
    get session() {
      return session;
    },
    passwords,
    calls,
    reset() {
      db = defaultDb();
      passwords = defaultPasswords();
      session = null;
      calls.length = 0;
    },
  };
}

let current = null;

export function getSupabaseMock() {
  if (!current) current = createSupabaseMock();
  return current;
}

export function resetSupabaseMock() {
  const mock = getSupabaseMock();
  mock.reset();
  return mock;
}
