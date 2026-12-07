/* ---------- Auth: users, roles & permissions ---------- */

import { supabase as SB } from "./supabase.js";
import { createStore } from "./createStore.js";

const SESSION_KEY = "mina.session";
const LEGACY_KEY = "mina.users";
const CACHE_KEY = "mina.cache";

const PERM_GROUPS = [
  {
    page: "Home",
    perms: [{ key: "viewHome", label: "Open home page" }],
  },
  {
    page: "Attendance",
    perms: [
      { key: "viewAttendance", label: "Open attendance & points pages" },
      { key: "markAttendance", label: "Mark attendance & change points" },
      { key: "addStudent", label: "Add students" },
      { key: "editStudent", label: "Edit students" },
      { key: "deleteStudent", label: "Remove students" },
      { key: "manageDays", label: "Manage class, year & attendance days" },
      { key: "useFilters", label: "Filters, search & export CSV" },
      { key: "viewAnalysis", label: "Open reports & statistics (analysis)" },
      { key: "useAnalysisRange", label: "Change the analysis date range" },
      {
        key: "viewAttendanceRisk",
        label: "View at-risk students & attendance streaks",
      },
    ],
  },
  {
    page: "Settings",
    perms: [
      { key: "viewSettings", label: "Open settings page" },
      { key: "changeAppearance", label: "Change theme & design" },
      { key: "manageClasses", label: "Add / rename / delete classes" },
      { key: "manageUsers", label: "Add / edit / delete users" },
      { key: "manageRoles", label: "Create, edit & delete roles" },
      { key: "viewLogs", label: "View activity logs" },
    ],
  },
  {
    page: "Todo",
    perms: [
      { key: "viewTodo", label: "Open todo page" },
      { key: "addTodo", label: "Add todos" },
      { key: "completeTodo", label: "Complete / uncomplete todos" },
      { key: "deleteTodo", label: "Delete todos & clear completed" },
    ],
  },
];

const ALL_PERMS = PERM_GROUPS.flatMap((g) => g.perms.map((p) => p.key));

const PRESETS = {
  admin: ALL_PERMS,
  student: [
    "viewHome",
    "viewAttendance",
    "markAttendance",
    "useFilters",
    "viewAnalysis",
    "useAnalysisRange",
    "viewTodo",
    "addTodo",
    "completeTodo",
  ],
  custom: [],
};

const PAGE_PERM = {
  home: "viewHome",
  attendance: "viewAttendance",
  points: "viewAttendance",
  settings: "viewSettings",
  todo: "viewTodo",
  logs: "viewLogs",
};

function hashPassword(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++)
    h = ((h << 5) + h) ^ text.charCodeAt(i);
  return (h >>> 0).toString(16) + "-" + text.length.toString(16);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function permsFor(role, perms) {
  const out = {};
  const preset =
    role === "admin" ? ALL_PERMS : role === "student" ? PRESETS.student : [];
  ALL_PERMS.forEach((key) => {
    out[key] =
      perms && typeof perms[key] === "boolean"
        ? perms[key]
        : preset.includes(key);
  });
  if (role === "admin") ALL_PERMS.forEach((key) => (out[key] = true));
  return out;
}

function normalizePerms(perms, defaults) {
  const out = {};
  ALL_PERMS.forEach((key) => {
    out[key] =
      perms && typeof perms[key] === "boolean"
        ? perms[key]
        : !!(defaults && typeof defaults[key] === "boolean" && defaults[key]);
  });
  return out;
}

function migratePerms(raw) {
  const perms = raw && typeof raw === "object" ? raw : {};
  const wasFullAdmin =
    Object.keys(perms).length > 0 &&
    Object.keys(perms).every((key) => perms[key] === true);
  return normalizePerms(
    perms,
    wasFullAdmin ? permsFromKeys(ALL_PERMS) : null,
  );
}

function permsFromKeys(keys) {
  const out = {};
  ALL_PERMS.forEach((key) => (out[key] = keys.includes(key)));
  return out;
}

function defaultRoles() {
  return [{ id: uid(), name: "Admin", perms: permsFromKeys(PRESETS.admin) }];
}

function normalizeLegacy(raw) {
  if (!raw || !Array.isArray(raw.users)) return null;

  let roles =
    Array.isArray(raw.roles) && raw.roles.length
      ? raw.roles.map((r) => ({
          id: r.id || uid(),
          name: r.name || "Role",
          perms: migratePerms(r.perms),
        }))
      : defaultRoles();

  const users = raw.users.map((u) => {
    const base = {
      id: u.id || uid(),
      name: u.name || "User",
      passwordHash: u.passwordHash || "",
      ...(u.firstName ? { firstName: u.firstName } : {}),
      ...(u.lastName ? { lastName: u.lastName } : {}),
      ...(u.phone ? { phone: u.phone } : {}),
    };

    if (u.roleId) return { ...base, roleId: u.roleId };

    if (u.role === "admin" || u.role === "student") {
      return { ...base, roleId: u.role };
    }

    const role = {
      id: uid(),
      name: `${base.name} (custom)`,
      perms: migratePerms(u.perms),
    };
    roles.push(role);
    return { ...base, roleId: role.id };
  });

  users.forEach((u) => {
    if (!roles.some((r) => r.id === u.roleId)) u.roleId = roles[0].id;
  });
  if (!roles.length) roles = defaultRoles();

  return { users, roles, currentUserId: raw.currentUserId || null };
}

function readLegacy() {
  try {
    return normalizeLegacy(JSON.parse(localStorage.getItem(LEGACY_KEY)));
  } catch (e) {
    return null;
  }
}

function saveSession(userId) {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId);
    else localStorage.removeItem(SESSION_KEY);
  } catch (e) {
    /* ignore */
  }
}

function readSession() {
  try {
    return localStorage.getItem(SESSION_KEY) || null;
  } catch (e) {
    return null;
  }
}

function normalizeRoleRow(r) {
  return {
    id: r.id,
    name: r.name || "Role",
    perms: migratePerms(r.perms),
  };
}

function normalizeUserRow(u) {
  const base = {
    id: u.id,
    name: u.name || "User",
    passwordHash: u.password_hash || "",
    ...(u.first_name ? { firstName: u.first_name } : {}),
    ...(u.last_name ? { lastName: u.last_name } : {}),
    ...(u.phone ? { phone: u.phone } : {}),
  };
  if (u.role_id) return { ...base, roleId: u.role_id };
  return base;
}

export const authStore = createStore({
  users: [],
  roles: defaultRoles(),
  currentUserId: null,
});

const store = () => authStore.get();

/* "loading" -> still fetching, "ok" -> server answered,
   "error"  -> fetch failed (offline / server unreachable) */
let loadState = "loading";
let readyPromise = null;

const emit = authStore.emit;
const subscribe = authStore.subscribe;

function snapshot() {
  const user = currentUser();
  return {
    ready: loadState !== "loading",
    loadState,
    user,
    role: roleOf(user),
    isLocked: !user,
    hasUsers: store().users.length > 0,
    users: store().users,
    roles: store().roles,
  };
}

function emptyStore() {
  return { users: [], roles: defaultRoles(), currentUserId: null };
}

function readCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (!raw || !Array.isArray(raw.users) || !raw.users.length) return null;
    const cached = normalizeLegacy(raw);
    if (cached && cached.users.length) return cached;
  } catch (e) {
    /* ignore */
  }
  return null;
}

function writeCache() {
  if (!store().users.length) return;
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ users: store().users, roles: store().roles }),
    );
  } catch (e) {
    /* ignore */
  }
}

function applySession() {
  const sid = readSession();
  store().currentUserId =
    sid && store().users.some((u) => u.id === sid) ? sid : null;
  if (store().currentUserId) saveSession(store().currentUserId);
}

function migrateLegacyToSupabase(legacy) {
  const roleIds = new Set(store().roles.map((r) => r.id));
  legacy.roles.forEach((r) => {
    if (!roleIds.has(r.id)) {
      store().roles.push(r);
      roleIds.add(r.id);
    }
  });
  store().users = legacy.users;
  store().users.forEach((u) => {
    if (!store().roles.some((r) => r.id === u.roleId))
      u.roleId = store().roles[0].id;
  });
  if (legacy.currentUserId) {
    store().currentUserId = legacy.currentUserId;
    saveSession(legacy.currentUserId);
  }
  if (!SB.ready()) return Promise.resolve(store());
  return saveState().then(
    function () {
      try {
        localStorage.removeItem(LEGACY_KEY);
      } catch (e) {}
      console.info(
        "[MinaAuth] Migrated users/roles from localStorage to Supabase",
      );
      return store();
    },
    function (err) {
      console.warn(
        "[MinaAuth] Migration to Supabase failed, using local data for this session",
        err,
      );
      return store();
    },
  );
}

function hydrate() {
  if (!SB.ready()) {
    const legacy = readLegacy();
    authStore.set(legacy || emptyStore());
    applySession();
    loadState = "ok";
    if (!legacy)
      console.warn("[MinaAuth] Supabase not configured — using empty store");
    return Promise.resolve(store());
  }

  return Promise.all([SB.get("roles"), SB.get("users")]).then(
    function (results) {
      const roleRows = results[0] || [];
      const userRows = results[1] || [];

      let roles = roleRows.length
        ? roleRows.map(normalizeRoleRow)
        : defaultRoles();
      let users = userRows.map(normalizeUserRow);

      users.forEach((u) => {
        if (!roles.some((r) => r.id === u.roleId)) u.roleId = roles[0].id;
      });
      if (!roles.length) roles = defaultRoles();

      authStore.set({ users, roles, currentUserId: null });
      applySession();
      loadState = "ok";

      if (!users.length) {
        const legacy = readLegacy();
        if (legacy && legacy.users.length) {
          authStore.set({ users: [], roles: roles, currentUserId: null });
          return migrateLegacyToSupabase(legacy);
        }
      }

      try {
        localStorage.removeItem(LEGACY_KEY);
      } catch (e) {}

      writeCache();
      return store();
    },
    function (err) {
      loadState = "error";
      console.error(
        "[MinaAuth] Failed to load users/roles from Supabase " +
          "(did you run the roles/users SQL?)",
        err,
      );
      const cache = readCache();
      if (cache) {
        console.warn("[MinaAuth] Offline — using cached users/roles");
        authStore.set(cache);
        applySession();
        return store();
      }
      const legacy = readLegacy();
      if (legacy) {
        console.warn("[MinaAuth] Falling back to localStorage data");
        authStore.set(legacy);
        applySession();
        return store();
      }
      authStore.set(emptyStore());
      applySession();
      return store();
    },
  );
}

function ready() {
  if (!readyPromise) {
    readyPromise = hydrate().then(
      function () {
        emit();
        return true;
      },
      function (err) {
        console.error("[MinaAuth] hydrate failed", err);
        emit();
        return false;
      },
    );
  }
  return readyPromise;
}

const currentUser = () =>
  store().users.find((u) => u.id === store().currentUserId) || null;
const roleById = (id) => store().roles.find((r) => r.id === id) || null;
const roleOf = (user) => (user ? roleById(user.roleId) : null);
const listRoles = () => store().roles;

function can(perm) {
  const role = roleOf(currentUser());
  return !!(role && role.perms[perm]);
}

function isAdminPerms(perms) {
  return !!perms && ALL_PERMS.every((key) => perms[key]);
}

function isAdminUser(user) {
  const role = user ? roleById(user.roleId) : null;
  return !!(role && isAdminPerms(role.perms));
}

function adminCount() {
  return store().users.filter(isAdminUser).length;
}

function getState() {
  return store();
}

function saveState() {
  if (!SB.ready()) {
    return Promise.reject(new Error("Supabase is not configured"));
  }

  const roleRows = store().roles.map((r) => ({
    id: r.id,
    name: r.name,
    perms: r.perms || {},
  }));
  const userRows = store().users.map((u) => ({
    id: u.id,
    name: u.name,
    password_hash: u.passwordHash || "",
    role_id: u.roleId || null,
    first_name: u.firstName || null,
    last_name: u.lastName || null,
    phone: u.phone || null,
  }));

  const tasks = [];
  if (roleRows.length) tasks.push(SB.upsert("roles", roleRows));
  if (userRows.length) tasks.push(SB.upsert("users", userRows));

  return Promise.all(tasks).then(function () {
    writeCache();
    return Promise.all([
      SB.get("roles").catch(function () {
        return null;
      }),
      SB.get("users").catch(function () {
        return null;
      }),
    ]).then(function (db) {
      const dels = [];
      const dbRoles = db[0];
      const dbUsers = db[1];
      if (Array.isArray(dbRoles)) {
        const keep = new Set(store().roles.map((r) => r.id));
        const dead = dbRoles.filter((r) => !keep.has(r.id)).map((r) => r.id);
        if (dead.length) dels.push(SB.del("roles", dead));
      }
      if (Array.isArray(dbUsers)) {
        const keep = new Set(store().users.map((u) => u.id));
        const dead = dbUsers.filter((u) => !keep.has(u.id)).map((u) => u.id);
        if (dead.length) dels.push(SB.del("users", dead));
      }
      return Promise.all(dels);
    });
  });
}

function refresh() {
  readyPromise = null;
  loadState = "loading";
  emit();
  return ready();
}

function validateUsername(name) {
  if (!name) return "Enter a username.";
  if (/\s/.test(name)) return "Username cannot contain spaces.";
  if (!/^[A-Za-z0-9._-]+$/.test(name))
    return "Username can only use letters, numbers, ., _, -";
  if (name.length < 3) return "Username must be at least 3 characters.";
  if (name.length > 11) return "Username must be exactly 11 characters.";
  return null;
}

function createFirstAdmin(name, password, confirm) {
  const rawName = (name || "").trim();
  const nameErr = validateUsername(rawName);
  if (nameErr) return Promise.resolve({ ok: false, error: nameErr });
  if (password.length < 4)
    return Promise.resolve({
      ok: false,
      error: "Password must be at least 4 characters.",
    });
  if (password !== confirm)
    return Promise.resolve({ ok: false, error: "Passwords do not match." });

  let adminRole =
    store().roles.find((r) => isAdminPerms(r.perms)) ||
    store().roles.find((r) => r.name === "Admin");
  if (!adminRole) {
    adminRole = { id: uid(), name: "Admin", perms: permsFromKeys(ALL_PERMS) };
    store().roles.unshift(adminRole);
  }
  const user = {
    id: uid(),
    name: rawName,
    passwordHash: hashPassword(password),
    roleId: adminRole.id,
  };
  store().users.push(user);
  store().currentUserId = user.id;
  saveSession(user.id);
  emit();
  return saveState().then(
    () => ({ ok: true, user }),
    (err) => ({
      ok: false,
      error:
        "Could not save to Supabase: " + (err && err.message ? err.message : err),
    }),
  );
}

function login(name, password) {
  const rawName = (name || "").trim();
  const nameErr = validateUsername(rawName);
  if (nameErr) return Promise.resolve({ ok: false, error: nameErr });
  if (password.length < 4)
    return Promise.resolve({
      ok: false,
      error: "Password must be at least 4 characters.",
    });

  const user = store().users.find(
    (u) => u.name.toLowerCase() === rawName.toLowerCase(),
  );
  if (!user)
    return Promise.resolve({
      ok: false,
      error: `No account named "${rawName}".`,
    });
  if (user.passwordHash !== hashPassword(password))
    return Promise.resolve({ ok: false, error: "Wrong password." });

  store().currentUserId = user.id;
  saveSession(user.id);
  emit();
  return Promise.resolve({ ok: true, user });
}

function logout() {
  const user = currentUser();
  store().currentUserId = null;
  saveSession(null);
  emit();
  return user;
}

function ensureFullAdminRole() {
  const full = store().roles.find((r) => isAdminPerms(r.perms));
  if (full) return full;
  let name = "Admin";
  if (store().roles.some((r) => r.name.toLowerCase() === name.toLowerCase()))
    name = "Admin (restored)";
  const role = { id: uid(), name, perms: permsFromKeys(ALL_PERMS) };
  store().roles.push(role);
  return role;
}

function recoverAdmin(userId, password) {
  const user = store().users.find((u) => u.id === userId);
  if (!user) return Promise.resolve({ ok: false, error: "Pick an account." });
  if (password.length < 4)
    return Promise.resolve({
      ok: false,
      error: "Password must be at least 4 characters.",
    });
  if (user.passwordHash !== hashPassword(password))
    return Promise.resolve({ ok: false, error: "Wrong password." });

  const role = ensureFullAdminRole();
  user.roleId = role.id;
  store().currentUserId = user.id;
  saveSession(user.id);
  emit();
  return saveState().then(
    () => ({ ok: true, user }),
    (err) => ({
      ok: false,
      error:
        "Could not save to Supabase: " + (err && err.message ? err.message : err),
    }),
  );
}

const bootCache = readCache();
if (bootCache) {
  authStore.set(bootCache);
  applySession();
}

export {
  PERM_GROUPS,
  ALL_PERMS,
  PRESETS,
  PAGE_PERM,
  can,
  currentUser,
  roleById,
  roleOf,
  listRoles,
  isAdminPerms,
  isAdminUser,
  adminCount,
  hashPassword,
  permsFor,
  normalizePerms,
  permsFromKeys,
  defaultRoles,
  uid,
  getState,
  saveState,
  refresh,
  ready,
  login,
  logout,
  createFirstAdmin,
  recoverAdmin,
  subscribe,
  snapshot,
  validateUsername,
  emit as notify,
};
