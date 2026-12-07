import {
  ALL_PERMS,
  adminCount,
  getState,
  isAdminPerms,
  isAdminUser,
  roleById,
} from "./auth.js";

export function permCount(perms) {
  return ALL_PERMS.filter((key) => perms[key]).length;
}

export function usersWithRole(roleId) {
  return getState().users.filter((u) => u.roleId === roleId).length;
}

export function isAdminRole(role) {
  return !!role && isAdminPerms(role.perms);
}

export function soleAdminGuard(user) {
  return isAdminUser(user) && adminCount() <= 1;
}

export function prospectiveAdmins({
  moveRoleId = null,
  moveToRoleId = null,
  editRoleId = null,
  editPerms = null,
} = {}) {
  return getState().users.filter((u) => {
    let rid = u.roleId;
    if (moveRoleId && rid === moveRoleId) rid = moveToRoleId;
    const role =
      editRoleId && rid === editRoleId ? { perms: editPerms } : roleById(rid);
    return role && isAdminPerms(role.perms);
  }).length;
}

export function fallbackRoleFor(role) {
  const others = getState().roles.filter((r) => r.id !== role.id);
  if (!others.length) return null;
  return isAdminRole(role) ? others.find(isAdminRole) || others[0] : others[0];
}

export function validatePhoneNumber(phone) {
  if (!phone) return null;
  if (/\s/.test(phone)) return "Phone number cannot contain spaces.";
  if (!/^01\d{9}$/.test(phone))
    return "Phone number must start with 01 and be 11 digits.";
  return null;
}

export function displayNameOf(user) {
  if (!user) return "";
  const full = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return full || user.name;
}
