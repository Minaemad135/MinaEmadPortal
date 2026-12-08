/* ---------- Attendance helpers: dates, columns, stats, ranges ---------- */

export const DOW = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

export const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleDateString(undefined, { month: "long" }),
);

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const pad = (n) => String(n).padStart(2, "0");

export const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const dowLabel = (iso) =>
  parseISO(iso).toLocaleDateString(undefined, { weekday: "short" });

export const dayMonth = (iso) =>
  parseISO(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
  });

export const fullDate = (iso) =>
  parseISO(iso).toLocaleDateString(undefined, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

/* ---------- Columns ---------- */

export function attendanceDates(g) {
  const out = [];
  for (
    let d = new Date(g.year, 0, 1);
    d.getFullYear() === g.year;
    d.setDate(d.getDate() + 1)
  ) {
    if (g.weekdays.includes(d.getDay())) out.push(toISO(d));
  }
  return out;
}

export const specialsForYear = (g) =>
  g.specialDays.filter((s) => s.date.startsWith(`${g.year}-`));

export const specialInfo = (g, iso) =>
  specialsForYear(g).find((s) => s.date === iso) || null;

export function allColumns(g) {
  const set = new Set(attendanceDates(g));
  specialsForYear(g).forEach((s) => set.add(s.date));
  return [...set].sort();
}

export function visibleColumns(g, { month = "all", type = "all" } = {}) {
  let cols = allColumns(g);
  if (month !== "all") {
    const m = Number(month);
    cols = cols.filter((c) => parseISO(c).getMonth() === m);
  }
  if (type === "regular") cols = cols.filter((c) => !specialInfo(g, c));
  else if (type === "special") cols = cols.filter((c) => specialInfo(g, c));
  return cols;
}

export function visibleStudents(g, query) {
  const q = String(query || "")
    .trim()
    .toLowerCase();
  if (!q) return g.students;
  return g.students.filter(
    (s) => s.name.toLowerCase().includes(q) || (s.code || "").includes(q),
  );
}

/* ---------- Student codes (6 digits, unique across all classes) ---------- */

const CODE_RE = /^\d{6}$/;

export function allCodes(groups) {
  const set = new Set();
  groups.forEach((g) =>
    g.students.forEach((s) => {
      if (CODE_RE.test(s.code || "")) set.add(s.code);
    }),
  );
  return set;
}

export function makeCode(taken) {
  let code;
  do {
    code = String(Math.floor(100000 + Math.random() * 900000));
  } while (taken.has(code));
  taken.add(code);
  return code;
}

export function ensureCodes(groups) {
  const taken = allCodes(groups);
  let changed = false;
  groups.forEach((g) =>
    g.students.forEach((s) => {
      if (!CODE_RE.test(s.code || "")) {
        s.code = makeCode(taken);
        changed = true;
      }
    }),
  );
  return changed;
}

/* ---------- Analysis range ---------- */

export function groupBounds(g) {
  const cols = allColumns(g);
  return cols.length
    ? { min: cols[0], max: cols[cols.length - 1] }
    : { min: "", max: "" };
}

export function clampRange(from, to, b) {
  if (!b.min || !b.max) return { from, to };
  if (from > b.max || to < b.min) return { from: b.min, to: b.max };
  let f = from < b.min ? b.min : from;
  let t = to > b.max ? b.max : to;
  if (f > t) {
    const swap = f;
    f = t;
    t = swap;
  }
  return { from: f, to: t };
}

export function presetRange(preset, g) {
  const now = new Date();
  const b = groupBounds(g);
  let from = b.min;
  let to = b.max;

  if (preset === "week" || preset === "lastweek") {
    const dow = (now.getDay() + 6) % 7;
    const mon = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - dow,
    );
    if (preset === "lastweek") mon.setDate(mon.getDate() - 7);
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    from = toISO(mon);
    to = toISO(sun);
  } else if (preset === "month") {
    from = toISO(new Date(now.getFullYear(), now.getMonth(), 1));
    to = toISO(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  } else if (preset === "last30") {
    from = toISO(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29),
    );
    to = toISO(now);
  } else if (preset === "year") {
    from = `${g.year}-01-01`;
    to = `${g.year}-12-31`;
  }

  return clampRange(from, to, b);
}

export function analysisDays(g, from, to) {
  const today = toISO(new Date());
  return allColumns(g).filter((iso) => {
    if (iso > today) return false;
    if (from && iso < from) return false;
    if (to && iso > to) return false;
    return true;
  });
}

/* ---------- Stats (unmarked days count as absent) ---------- */

export function statusOf(pct, total) {
  if (!total) return { key: "nodata", label: "No data" };
  if (pct >= 90) return { key: "excellent", label: "Excellent" };
  if (pct >= 75) return { key: "good", label: "Good" };
  if (pct >= 50) return { key: "warning", label: "Warning" };
  return { key: "risk", label: "At risk" };
}

export function studentStats(g, days) {
  return g.students.map((s) => {
    const rec = g.records[s.id] || {};
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    let lastPresent = "";
    let streak = 0;
    let longestStreak = 0;

    days.forEach((iso) => {
      const r = rec[iso];
      if (r === "present") {
        present += 1;
        lastPresent = iso;
        streak = 0;
        return;
      }
      if (r === "absent") absent += 1;
      else unmarked += 1;
      streak += 1;
      if (streak > longestStreak) longestStreak = streak;
    });

    let currentStreak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (rec[days[i]] === "present") break;
      currentStreak += 1;
    }

    const total = days.length;
    const effectiveAbsent = absent + unmarked;
    const pct = total ? (present / total) * 100 : 0;

    return {
      student: s,
      present,
      absent,
      unmarked,
      effectiveAbsent,
      total,
      pct,
      currentStreak,
      longestStreak,
      lastPresent,
      status: statusOf(pct, total),
    };
  });
}

export function dayStats(g, days) {
  return days.map((iso) => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    g.students.forEach((s) => {
      const r = (g.records[s.id] || {})[iso];
      if (r === "present") present += 1;
      else if (r === "absent") absent += 1;
      else unmarked += 1;
    });
    const total = g.students.length;
    return {
      iso,
      present,
      absent,
      unmarked,
      effectiveAbsent: absent + unmarked,
      total,
      pct: total ? (present / total) * 100 : 0,
    };
  });
}

export function csvEscape(value) {
  const s = String(value == null ? "" : value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
