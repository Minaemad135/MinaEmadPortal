/* ---------- Points: local scores + Supabase sync ---------- */

import { supabase as SB } from "./supabase.js";
import { createStore } from "./createStore.js";

const POINTS_KEY = "mina.points";
/* meta = {classId: {studentId: {at: iso, by: username}}} */
const POINTS_META_KEY = "mina.points.meta";
const LEGACY_TS_KEY = "mina.points.ts";

export function loadScores() {
  try {
    const raw = JSON.parse(localStorage.getItem(POINTS_KEY));
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch (e) {
    return {};
  }
}

export function loadScoreMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(POINTS_META_KEY));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    Object.keys(raw).forEach(function (groupId) {
      const byClass = raw[groupId];
      if (!byClass || typeof byClass !== "object" || Array.isArray(byClass))
        return;
      out[groupId] = byClass;
    });
    return out;
  } catch (e) {
    return {};
  }
}

export function scoreEntry(meta, groupId, studentId) {
  const entry = meta[groupId] && meta[groupId][studentId];
  return entry && typeof entry === "object" ? entry : null;
}

export function scoreFor(scores, groupId, studentId) {
  const group = scores[groupId];
  if (!group || !Object.prototype.hasOwnProperty.call(group, studentId))
    return 0;
  const value = Number(group[studentId]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function studentInitials(name) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "?";
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

export function averageText(value) {
  return value % 1 ? value.toFixed(1) : String(Math.round(value));
}

export const pointsStore = createStore({
  scores: loadScores(),
  meta: loadScoreMeta(),
});

export const subscribe = pointsStore.subscribe;

export function snapshot() {
  return pointsStore.get();
}

function cacheScores() {
  try {
    const next = JSON.stringify(pointsStore.get().scores);
    if (localStorage.getItem(POINTS_KEY) !== next)
      localStorage.setItem(POINTS_KEY, next);
    return true;
  } catch (e) {
    return false;
  }
}

function cacheAll(nextScores, nextMeta) {
  try {
    const next = JSON.stringify(nextScores);
    if (localStorage.getItem(POINTS_KEY) !== next)
      localStorage.setItem(POINTS_KEY, next);
    const meta = JSON.stringify(nextMeta);
    if (localStorage.getItem(POINTS_META_KEY) !== meta)
      localStorage.setItem(POINTS_META_KEY, meta);
    localStorage.removeItem(LEGACY_TS_KEY);
  } catch (e) {
    /* ignore */
  }
}

function studentName(attendance, groupId, studentId) {
  const group = attendance.groups.find((g) => g.id === groupId);
  const student = group && group.students.find((s) => s.id === studentId);
  return student ? student.name : null;
}

/* Merge Supabase rows (one per student) with the local copy: the newer
   side wins per student (row.updated_at vs the local stamp), local-only
   scores and roster name fixes are pushed up, and on fetch failure the
   local copy is used as-is. */
export function fetchScores(attendance) {
  const local = loadScores();
  const localMeta = loadScoreMeta();
  if (!SB.ready()) {
    pointsStore.set({ scores: local, meta: localMeta });
    return Promise.resolve(local);
  }

  return SB.get("points").then(
    function (rows) {
      const merged = {};
      const nextMeta = {};
      const push = [];
      const seen = {};

      function bucket(groupId) {
        if (!merged[groupId]) merged[groupId] = {};
        if (!nextMeta[groupId]) nextMeta[groupId] = {};
        return merged[groupId];
      }

      (rows || []).forEach(function (row) {
        if (!row || !row.id || !row.class_id) return;
        const groupId = row.class_id;
        const studentId = row.id;
        seen[groupId + "\u0000" + studentId] = true;

        const remotePoints = Math.max(0, Math.floor(Number(row.points) || 0));
        const remoteTime = Date.parse(row.updated_at || "") || 0;
        const localGroup = local[groupId] || {};
        const hasLocal = Object.prototype.hasOwnProperty.call(
          localGroup,
          studentId,
        );
        const entry = scoreEntry(localMeta, groupId, studentId);
        const localTime = entry && entry.at ? Date.parse(entry.at) || 0 : 0;
        const name = studentName(attendance, groupId, studentId);

        if (hasLocal && localTime > remoteTime) {
          bucket(groupId)[studentId] = localGroup[studentId];
          nextMeta[groupId][studentId] = entry;
          push.push({
            id: studentId,
            class_id: groupId,
            student_name: name || row.student_name || null,
            points: localGroup[studentId],
            set_by: entry.by || row.set_by || null,
            updated_at: entry.at || row.updated_at,
          });
        } else {
          bucket(groupId)[studentId] = remotePoints;
          nextMeta[groupId][studentId] = {
            at: row.updated_at || "",
            by: row.set_by || null,
          };
          if (name && name !== row.student_name) {
            push.push({
              id: studentId,
              class_id: groupId,
              student_name: name,
              points: remotePoints,
              set_by: row.set_by || null,
              updated_at: row.updated_at,
            });
          }
        }
      });

      Object.keys(local).forEach(function (groupId) {
        const group = local[groupId];
        if (!group || typeof group !== "object") return;
        Object.keys(group).forEach(function (studentId) {
          if (seen[groupId + "\u0000" + studentId]) return;
          const entry = scoreEntry(localMeta, groupId, studentId) || {};
          bucket(groupId)[studentId] = group[studentId];
          const at = entry.at || new Date().toISOString();
          nextMeta[groupId][studentId] = { at: at, by: entry.by || null };
          push.push({
            id: studentId,
            class_id: groupId,
            student_name: studentName(attendance, groupId, studentId),
            points: group[studentId],
            set_by: entry.by || null,
            updated_at: at,
          });
        });
      });

      if (push.length) {
        SB.upsert("points", push).catch(function (err) {
          console.error("[points] could not push local scores", err);
        });
      }

      pointsStore.set({ scores: merged, meta: nextMeta });
      cacheAll(merged, nextMeta);
      return merged;
    },
    function (err) {
      console.error("[points] could not load scores from Supabase", err);
      pointsStore.set({ scores: local, meta: localMeta });
      return local;
    },
  );
}

export function setScore(groupId, studentId, value, username) {
  const safe = Math.max(0, Math.floor(Number(value) || 0));
  const { scores, meta } = pointsStore.get();
  if (!scores[groupId] || typeof scores[groupId] !== "object")
    scores[groupId] = {};
  scores[groupId][studentId] = safe;
  const saved = cacheScores();
  if (saved) {
    const entry = { at: new Date().toISOString(), by: username || null };
    if (!meta[groupId] || typeof meta[groupId] !== "object")
      meta[groupId] = {};
    meta[groupId][studentId] = entry;
    try {
      localStorage.setItem(POINTS_META_KEY, JSON.stringify(meta));
    } catch (e) {
      /* ignore */
    }
  }
  pointsStore.emit();
  return saved;
}

export function persistScore(groupId, studentId, name, username) {
  if (!SB.ready()) return Promise.resolve(true);
  const { scores, meta } = pointsStore.get();
  const entry = scoreEntry(meta, groupId, studentId) || {};
  const group = scores[groupId] || {};
  const row = {
    id: studentId,
    class_id: groupId,
    student_name: name,
    points: Math.max(0, Math.floor(Number(group[studentId]) || 0)),
    set_by: entry.by || username || null,
    updated_at: entry.at || new Date().toISOString(),
  };
  return SB.upsert("points", [row]).then(
    function () {
      return true;
    },
    function (err) {
      console.error("[points] could not save scores to Supabase", err);
      return false;
    },
  );
}
