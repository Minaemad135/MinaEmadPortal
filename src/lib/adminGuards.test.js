import { describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", async () => {
  const { getSupabaseMock } = await import("../test/supabaseMock.js");
  const mock = getSupabaseMock();
  return { createClient: () => mock.client };
});

import { ALL_PERMS, getState, permsFromKeys } from "./auth.js";
import {
  fallbackRoleFor,
  prospectiveAdmins,
  soleAdminGuard,
  validatePhoneNumber,
} from "./adminGuards.js";

function seed() {
  const store = getState();
  store.roles = [
    { id: "admin", name: "Admin", perms: permsFromKeys(ALL_PERMS) },
    { id: "student", name: "Student", perms: permsFromKeys(["viewHome"]) },
  ];
  store.users = [
    { id: "u1", name: "boss", roleId: "admin" },
    { id: "u2", name: "kid", roleId: "student" },
  ];
  return store;
}

describe("adminGuards", () => {
  it("counts prospective admins after role moves and edits", () => {
    seed();
    expect(prospectiveAdmins()).toBe(1);
    expect(
      prospectiveAdmins({ moveRoleId: "admin", moveToRoleId: "student" }),
    ).toBe(0);
    expect(
      prospectiveAdmins({
        editRoleId: "student",
        editPerms: permsFromKeys(ALL_PERMS),
      }),
    ).toBe(2);
  });

  it("guards the sole admin", () => {
    const store = seed();
    expect(soleAdminGuard(store.users[0])).toBe(true);
    store.users.push({ id: "u3", name: "boss2", roleId: "admin" });
    expect(soleAdminGuard(store.users[0])).toBe(false);
  });

  it("picks a fallback role", () => {
    const store = seed();
    expect(fallbackRoleFor(store.roles[0]).id).toBe("student");
    expect(fallbackRoleFor(store.roles[1]).id).toBe("admin");
  });

  it("validates phone numbers", () => {
    expect(validatePhoneNumber("")).toBeNull();
    expect(validatePhoneNumber("01012345678")).toBeNull();
    expect(validatePhoneNumber("0101 2345678")).toMatch(/spaces/);
    expect(validatePhoneNumber("12345")).toMatch(/01/);
  });
});
