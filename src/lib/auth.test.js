import { describe, expect, it } from "vitest";
import {
  ALL_PERMS,
  PRESETS,
  hashPassword,
  normalizePerms,
  permsFor,
  permsFromKeys,
  validateUsername,
} from "./auth.js";

describe("auth permission helpers", () => {
  it("hashes passwords deterministically", () => {
    expect(hashPassword("secret")).toBe(hashPassword("secret"));
    expect(hashPassword("secret")).not.toBe(hashPassword("other"));
  });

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
