import { describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", async () => {
  const { getSupabaseMock } = await import("../test/supabaseMock.js");
  const mock = getSupabaseMock();
  return { createClient: () => mock.client };
});

import {
  ALL_PERMS,
  PRESETS,
  adminCount,
  can,
  currentUser,
  login,
  logout,
  normalizePerms,
  permsFor,
  permsFromKeys,
  ready,
  validateUsername,
} from "./auth.js";
import { getSupabaseMock } from "../test/supabaseMock.js";

describe("auth permission helpers", () => {
  it("gives admins every permission", () => {
    const perms = permsFor("admin");
    expect(ALL_PERMS.every((key) => perms[key])).toBe(true);
  });

  it("uses the student preset", () => {
    const perms = permsFor("student");
    expect(perms.viewHome).toBe(true);
    expect(perms.manageUsers).toBe(false);
    expect(PRESETS.student.every((key) => perms[key])).toBe(true);
  });

  it("keeps explicit overrides for custom roles", () => {
    const perms = permsFor("custom", { addTodo: true });
    expect(perms.addTodo).toBe(true);
    expect(perms.viewHome).toBe(false);
  });

  it("normalizes partial permission maps", () => {
    const perms = normalizePerms(
      { addTodo: true },
      permsFromKeys(["deleteTodo"]),
    );
    expect(perms.addTodo).toBe(true);
    expect(perms.deleteTodo).toBe(true);
    expect(perms.viewHome).toBe(false);
  });

  it("validates usernames", () => {
    expect(validateUsername("mina")).toBeNull();
    expect(validateUsername("user.name-1")).toBeNull();
    expect(validateUsername("")).toBeTruthy();
    expect(validateUsername("ab")).toBeTruthy();
    expect(validateUsername("has space")).toBeTruthy();
    expect(validateUsername("bad!char")).toBeTruthy();
    expect(validateUsername("toolongname1")).toBeTruthy();
  });
});

describe("auth session", () => {
  it("signs in, exposes the profile and signs out", async () => {
    const mock = getSupabaseMock();
    mock.db.roles[0].perms = Object.fromEntries(
      ALL_PERMS.map((key) => [key, true]),
    );

    await ready();
    expect(currentUser()).toBeNull();

    const res = await login("mina", "test1234");
    expect(res.ok).toBe(true);
    expect(currentUser().name).toBe("mina");
    expect(can("viewHome")).toBe(true);
    expect(adminCount()).toBe(1);

    logout();
    expect(currentUser()).toBeNull();
  });

  it("rejects a wrong password", async () => {
    const res = await login("mina", "wrong-password");
    expect(res.ok).toBe(false);
    expect(currentUser()).toBeNull();
  });

  it("rejects an unknown username", async () => {
    const res = await login("nobody", "test1234");
    expect(res.ok).toBe(false);
  });
});
