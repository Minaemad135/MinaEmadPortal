/* ---------- Auth: Supabase Auth + profiles & permissions ---------- */

import { supabase as SB } from "./supabaseClient.js";
import { setAccessToken } from "./supabase.js";
import { createStore } from "./createStore.js";

const EMAIL_DOMAIN = "mina.local";

const emailFor = (username) =>
  `${String(username).trim().toLowerCase()}@${EMAIL_DOMAIN}`;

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
  return normalizePerms(perms, wasFullAdmin ? permsFromKeys(ALL_PERMS) : null);
}

function permsFromKeys(keys) {
  const out = {};
  ALL_PERMS.forEach((key) => (out[key] = keys.includes(key)));
  return out;
}

function defaultRoles() {
  return [{ id: uid(), name: "Admin", perms: permsFromKeys(PRESETS.admin) }];
}

function normalizeRoleRow(r) {
  return {
    id: r.id,
    name: r.name || "Role",
    perms: migratePerms(r.perms),
  };
}

function normalizeProfileRow(p) {
  return {
    id: p.id,
    name: p.username || "User",
    firstName: p.first_name || "",
    lastName: p.last_name || "",
    phone: p.phone || "",
    roleId: p.role_id || null,
  };
}

export const authStore = createStore({
  users: [],
  roles: [],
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

SB.auth.onAuthStateChange((_event, session) => {
  setAccessToken(session ? session.access_token : null);
});

function applyProfiles(profileRows, roleRows, userId) {
  let roles = (roleRows || []).map(normalizeRoleRow);
  if (!roles.length) roles = defaultRoles();
  const users = (profileRows || []).map(normalizeProfileRow);
  authStore.set({ users, roles, currentUserId: userId || null });
  loadState = "ok";
}

function loadProfile(userId) {
  return Promise.all([
    SB.from("profiles").select("*"),
    SB.from("roles").select("*"),
  ]).then(
    ([profilesRes, rolesRes]) => {
      const error = profilesRes.error || rolesRes.error;
      if (error) {
        loadState = "error";
        console.error("[MinaAuth] Failed to load profile/roles", error);
        return null;
      }
      applyProfiles(profilesRes.data, rolesRes.data, userId);
      return null;
    },
    (err) => {
      loadState = "error";
      console.error("[MinaAuth] Failed to load profile/roles", err);
      return null;
    },
  );
}

function hydrate() {
  return SB.auth.getSession().then(
    ({ data }) => {
      const session = data ? data.session : null;
      setAccessToken(session ? session.access_token : null);
      if (!session) {
        loadState = "ok";
        return null;
      }
      return loadProfile(session.user.id);
    },
    (err) => {
      loadState = "error";
      console.error("[MinaAuth] Could not read the session", err);
      return null;
    },
  );
}

function ready() {
  if (!readyPromise) {
    readyPromise = hydrate().finally(emit);
  }
  return readyPromise;
}

function refresh() {
  readyPromise = null;
  loadState = "loading";
  emit();
  return ready();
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
  const roleRows = store().roles.map((r) => ({
    id: r.id,
    name: r.name,
    perms: r.perms || {},
  }));
  const profileUpdates = store().users.map((u) =>
    SB.from("profiles")
      .update({
        username: u.name,
        role_id: u.roleId || null,
        first_name: u.firstName || null,
        last_name: u.lastName || null,
        phone: u.phone || null,
      })
      .eq("id", u.id),
  );

  const rolesTask = roleRows.length
    ? SB.from("roles").upsert(roleRows)
    : Promise.resolve({ error: null });

  return Promise.all([rolesTask, ...profileUpdates]).then((results) => {
    const failed = results.find((r) => r && r.error);
    if (failed) throw failed.error;
    return SB.from("roles")
      .select("id")
      .then(({ data, error }) => {
        if (error) throw error;
        const keep = new Set(store().roles.map((r) => r.id));
        const dead = (data || [])
          .filter((r) => !keep.has(r.id))
          .map((r) => r.id);
        if (!dead.length) return null;
        return SB.from("roles")
          .delete()
          .in("id", dead)
          .then(({ error: delError }) => {
            if (delError) throw delError;
            return null;
          });
      });
  });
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

const NETWORK_ERROR = "Could not reach the server. Try again.";

function login(name, password) {
  const rawName = (name || "").trim();
  const nameErr = validateUsername(rawName);
  if (nameErr) return Promise.resolve({ ok: false, error: nameErr });
  if (password.length < 4) {
    return Promise.resolve({
      ok: false,
      error: "Password must be at least 4 characters.",
    });
  }

  return SB.auth
    .signInWithPassword({ email: emailFor(rawName), password })
    .then(
      ({ data, error }) => {
        if (error) return { ok: false, error: "Wrong username or password." };
        setAccessToken(data.session ? data.session.access_token : null);
        return loadProfile(data.user.id).then(() => ({
          ok: true,
          user: currentUser(),
        }));
      },
      () => ({ ok: false, error: NETWORK_ERROR }),
    );
}

function createFirstAdmin(name, password, confirm) {
  const rawName = (name || "").trim();
  const nameErr = validateUsername(rawName);
  if (nameErr) return Promise.resolve({ ok: false, error: nameErr });
  if (password.length < 4) {
    return Promise.resolve({
      ok: false,
      error: "Password must be at least 4 characters.",
    });
  }
  if (password !== confirm) {
    return Promise.resolve({ ok: false, error: "Passwords do not match." });
  }

  return SB.auth
    .signUp({
      email: emailFor(rawName),
      password,
      options: { data: { username: rawName } },
    })
    .then(
      ({ data, error }) => {
        if (error) return { ok: false, error: error.message };
        if (!data.session) {
          return {
            ok: false,
            error:
              'Email confirmation is enabled in Supabase. Disable "Confirm email" in Auth settings, then try again.',
          };
        }
        setAccessToken(data.session.access_token);
        return SB.rpc("bootstrap_admin", {
          role_name: "Admin",
          role_perms: permsFromKeys(ALL_PERMS),
        }).then(({ error: rpcError }) => {
          if (rpcError) {
            return {
              ok: false,
              error: "Could not grant admin access: " + rpcError.message,
            };
          }
          return loadProfile(data.user.id).then(() => ({
            ok: true,
            user: currentUser(),
          }));
        });
      },
      () => ({ ok: false, error: NETWORK_ERROR }),
    );
}

function recoverAdmin() {
  return SB.rpc("bootstrap_admin", {
    role_name: "Admin",
    role_perms: permsFromKeys(ALL_PERMS),
  }).then(
    ({ error }) => {
      if (error) return { ok: false, error: error.message };
      return loadProfile(store().currentUserId).then(() => ({
        ok: true,
        user: currentUser(),
      }));
    },
    () => ({ ok: false, error: NETWORK_ERROR }),
  );
}

function logout() {
  const user = currentUser();
  SB.auth.signOut().catch(() => {});
  setAccessToken(null);
  authStore.set({ users: [], roles: [], currentUserId: null });
  return user;
}

async function invokeAdminUsers(payload) {
  const { data, error } = await SB.functions.invoke("admin-users", {
    body: payload,
  });
  if (error) {
    let message = error.message || "Request failed.";
    if (error.name === "FunctionsFetchError") {
      message =
        "Could not reach the admin-users function. Make sure it is deployed (supabase functions deploy admin-users --no-verify-jwt) and try again.";
    } else if (error.name === "FunctionsRelayError") {
      message =
        "The admin-users function relay failed. Check the Supabase project URL and region.";
    }
    if (error.context && typeof error.context.json === "function") {
      try {
        const body = await error.context.json();
        if (body && body.error) message = body.error;
      } catch (e) {
        /* keep the mapped message */
      }
    }
    return { ok: false, error: message };
  }
  if (data && data.error) return { ok: false, error: data.error };
  return { ok: true, data };
}

function createUserAccount(fields) {
  return invokeAdminUsers({ action: "create", ...fields }).then((res) => {
    if (!res.ok) return res;
    return loadProfile(store().currentUserId).then(() => ({
      ok: true,
      id: res.data.id,
    }));
  });
}

function updateUserAccount(fields) {
  return invokeAdminUsers({ action: "update", ...fields }).then((res) => {
    if (!res.ok) return res;
    return loadProfile(store().currentUserId).then(() => ({ ok: true }));
  });
}

function updateUserPassword(userId, password) {
  return invokeAdminUsers({ action: "password", userId, password });
}

function deleteUserAccount(userId) {
  return invokeAdminUsers({ action: "delete", userId }).then((res) => {
    if (!res.ok) return res;
    authStore.set({
      ...store(),
      users: store().users.filter((u) => u.id !== userId),
    });
    return { ok: true };
  });
}

export {
  EMAIL_DOMAIN,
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
  createUserAccount,
  updateUserAccount,
  updateUserPassword,
  deleteUserAccount,
  subscribe,
  snapshot,
  validateUsername,
  emit as notify,
};
