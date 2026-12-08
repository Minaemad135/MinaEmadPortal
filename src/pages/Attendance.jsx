import { useEffect, useRef, useState } from "react";
import { can } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import { confirmDialog } from "../lib/confirm.js";
import {
  normGroup,
  refresh as refreshClasses,
  save,
  uid,
} from "../lib/classes.js";
import {
  allCodes,
  allColumns,
  csvEscape,
  ensureCodes,
  fullDate,
  makeCode,
  presetRange,
  specialInfo,
  specialsForYear,
  toISO,
  visibleColumns,
  visibleStudents,
} from "../lib/attendance.js";
import useAuth from "../hooks/useAuth.js";
import useClasses from "../hooks/useClasses.js";
import PlanToolbar from "../components/attendance/PlanToolbar.jsx";
import FilterBar from "../components/attendance/FilterBar.jsx";
import AttendanceTable from "../components/attendance/AttendanceTable.jsx";
import StudentModal from "../components/attendance/StudentModal.jsx";
import ReportsTab from "../components/attendance/ReportsTab.jsx";
import Pagination from "../components/attendance/Pagination.jsx";
import { Button, PageHeader, Skeleton, Tabs } from "../components/ui/index.js";
import "../styles/attendance.css";

export default function Attendance() {
  useAuth();
  const classes = useClasses();

  const [tab, setTab] = useState("plan");
  const [filterMonth, setFilterMonth] = useState(String(new Date().getMonth()));
  const [filterType, setFilterType] = useState("all");
  const [filterStudent, setFilterStudent] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [hint, setHint] = useState("");
  const [specialDay, setSpecialDay] = useState("");
  const [specialTitle, setSpecialTitle] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [range, setRange] = useState({ from: "", to: "", preset: "all" });
  const [yearDraft, setYearDraft] = useState("");
  const [pendingToday, setPendingToday] = useState("");

  const tableRef = useRef(null);
  const initialized = useRef(false);
  const hintTimer = useRef(null);

  const groups = classes.groups;
  const group =
    groups.find((g) => g.id === classes.activeGroup) || groups[0] || null;
  const today = toISO(new Date());

  const canManageDays = can("manageDays");
  const canAddStudent = can("addStudent");
  const canEditStudent = can("editStudent");
  const canDeleteStudent = can("deleteStudent");
  const canUseFilters = can("useFilters");
  const canViewAnalysis = can("viewAnalysis");

  function showHint(message) {
    setHint(message);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(""), 5000);
  }

  useEffect(() => () => clearTimeout(hintTimer.current), []);

  function updateRange(from, to, preset) {
    let f = from || "";
    let t = to || "";
    if (f && t && f > t) {
      const swap = f;
      f = t;
      t = swap;
    }
    setRange({ from: f, to: t, preset: preset || "" });
  }

  function resetRange(g) {
    const r = presetRange("month", g);
    updateRange(r.from, r.to, "month");
  }

  useEffect(() => {
    if (!classes.hydrated || initialized.current) return;
    initialized.current = true;
    if (!classes.groups.length) {
      const g = normGroup({});
      save({ activeGroup: g.id, groups: [g] });
      return;
    }
    if (ensureCodes(classes.groups)) {
      save({ activeGroup: classes.activeGroup, groups: classes.groups });
    }
    const g =
      classes.groups.find((x) => x.id === classes.activeGroup) ||
      classes.groups[0];
    resetRange(g);
  }, [classes.hydrated]);

  const groupId = group ? group.id : "";
  const groupYear = group ? group.year : "";

  useEffect(() => {
    if (groupId) setYearDraft(String(groupYear));
  }, [groupId, groupYear]);

  function persist() {
    return save({ activeGroup: classes.activeGroup, groups: classes.groups });
  }

  function cycle(studentId, iso) {
    if (!can("markAttendance") || !group) return;
    if (!group.records[studentId]) group.records[studentId] = {};
    const current = group.records[studentId][iso];
    const next =
      current === undefined
        ? "present"
        : current === "present"
          ? "absent"
          : undefined;
    if (next === undefined) delete group.records[studentId][iso];
    else group.records[studentId][iso] = next;
    persist();
    const st = group.students.find((x) => x.id === studentId);
    log("attendance.mark", {
      student: st ? st.name : studentId,
      date: iso,
      value: next || "unmarked",
      class: group.name,
    });
  }

  function addStudent(name) {
    if (!canAddStudent || !group) return;
    group.students.push({
      id: uid(),
      name,
      code: makeCode(allCodes(groups)),
      notes: "",
    });
    persist();
    log("student.create", { student: name, class: group.name });
  }

  async function removeStudent(id) {
    if (!canDeleteStudent || !group) return;
    const s = group.students.find((x) => x.id === id);
    if (s && !(await confirmDialog(`Remove "${s.name}"?`))) return;
    group.students = group.students.filter((x) => x.id !== id);
    delete group.records[id];
    persist();
    log("student.delete", { student: s ? s.name : id, class: group.name });
  }

  function saveStudent(values) {
    const s = group && group.students.find((x) => x.id === editingId);
    if (!s) {
      setEditingId(null);
      return;
    }
    const oldName = s.name;
    s.name = values.name || s.name;
    s.notes = values.notes;
    persist();
    log("student.update", { student: s.name, oldName, class: group.name });
    setEditingId(null);
  }

  function toggleWeekday(value) {
    if (!canManageDays || !group) return;
    if (group.weekdays.includes(value)) {
      group.weekdays = group.weekdays.filter((v) => v !== value);
    } else {
      group.weekdays = [...group.weekdays, value].sort((a, b) => a - b);
    }
    persist();
    log("class.weekdayToggle", { weekday: value, class: group.name });
  }

  function addSpecialDay() {
    if (!canManageDays || !group || !specialDay) return;
    const value = specialDay;
    const year = Number(value.slice(0, 4));
    if (year !== group.year) group.year = year;
    const title = specialTitle.trim();
    const existing = group.specialDays.find((s) => s.date === value);
    if (existing) existing.title = title;
    else group.specialDays.push({ date: value, title });
    setSpecialDay("");
    setSpecialTitle("");
    persist();
    log("class.specialDay", { date: value, title, class: group.name });
  }

  function removeSpecialDay(iso) {
    if (!canManageDays || !group) return;
    group.specialDays = group.specialDays.filter((s) => s.date !== iso);
    persist();
    log("class.specialDayRemove", { date: iso, class: group.name });
  }

  function commitYear() {
    if (!group) return;
    const year = parseInt(yearDraft, 10);
    if (year >= 2000 && year <= 2100) {
      if (year !== group.year) {
        group.year = year;
        resetRange(group);
        persist();
        log("class.yearChange", { year, class: group.name });
      }
    } else {
      setYearDraft(String(group.year));
    }
  }

  function changeGroup(id) {
    const next = groups.find((g) => g.id === id);
    if (!next) return;
    setPage(1);
    resetRange(next);
    save({ activeGroup: id, groups });
    log("class.switch", { class: next.name });
  }

  function goToToday() {
    if (!group) return;
    const now = new Date();
    const todayIso = toISO(now);

    if (
      now.getFullYear() !== group.year &&
      group.weekdays.includes(now.getDay())
    ) {
      group.year = now.getFullYear();
      persist();
      log("class.yearChange", {
        year: group.year,
        class: group.name,
        via: "today",
      });
    }

    if (
      !visibleColumns(group, { month: filterMonth, type: filterType }).includes(
        todayIso,
      ) &&
      allColumns(group).includes(todayIso)
    ) {
      setFilterMonth("all");
      setFilterType("all");
      setPage(1);
    }

    if (
      (range.from && todayIso < range.from) ||
      (range.to && todayIso > range.to)
    ) {
      const r = presetRange("last30", group);
      updateRange(r.from, r.to, "last30");
    }

    setPendingToday(todayIso);
  }

  useEffect(() => {
    if (!pendingToday) return;
    const wrap = tableRef.current;
    if (!wrap) {
      setPendingToday("");
      return;
    }
    const th = wrap.querySelector(`th[data-date="${pendingToday}"]`);
    if (!th) {
      showHint(
        `Today (${fullDate(pendingToday)}) is not an attendance day in "${
          group ? group.name : "this class"
        }". Pick its weekday or add it as a special day.`,
      );
      setPendingToday("");
      return;
    }
    if (th.scrollIntoView) {
      th.scrollIntoView({
        inline: "center",
        block: "nearest",
        behavior: "smooth",
      });
    }
    wrap
      .querySelectorAll(".flash")
      .forEach((el) => el.classList.remove("flash"));
    wrap
      .querySelectorAll(
        `th[data-date="${pendingToday}"], .cell[data-date="${pendingToday}"]`,
      )
      .forEach((el) => {
        void el.offsetWidth;
        el.classList.add("flash");
      });
    setPendingToday("");
  }, [pendingToday]);

  function exportCsv() {
    if (!canUseFilters || !group) return;
    const cols = visibleColumns(group, {
      month: filterMonth,
      type: filterType,
    });
    const students = visibleStudents(group, filterStudent);

    if (!students.length || !cols.length) {
      showHint(
        "Nothing to export yet — add students and attendance days first.",
      );
      return;
    }

    const header = [
      "Student",
      "Code",
      "Notes",
      ...cols.map((c) => {
        const info = specialInfo(group, c);
        return info && info.title
          ? `${fullDate(c)} - ${info.title}`
          : fullDate(c);
      }),
      "Present",
      "Absent",
    ];

    const rows = [header.map(csvEscape).join(",")];

    students.forEach((s) => {
      let present = 0;
      let absent = 0;
      const cells = cols.map((iso) => {
        const r = (group.records[s.id] || {})[iso];
        if (r === "present") {
          present += 1;
          return "P";
        }
        if (r === "absent") {
          absent += 1;
          return "A";
        }
        return "";
      });
      rows.push(
        [s.name, s.code || "", s.notes || "", ...cells, present, absent]
          .map(csvEscape)
          .join(","),
      );
    });

    const csv = "\uFEFF" + rows.join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${(group.name || "class").replace(
      /[^\w-]+/g,
      "_",
    )}-${group.year}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    log("attendance.exportCsv", {
      class: group.name,
      students: students.length,
      days: cols.length,
    });
  }

  const cols = group
    ? visibleColumns(group, { month: filterMonth, type: filterType })
    : [];
  const allStudents = group ? group.students : [];
  const students = group ? visibleStudents(group, filterStudent) : [];
  const totalPages = Math.max(1, Math.ceil(students.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const pageStudents = students.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const showTable = !!group && students.length > 0 && cols.length > 0;

  let hintText = hint;
  if (group && students.length && !cols.length) {
    hintText = allColumns(group).length
      ? "No dates match this filter. Try “All months” or a different month."
      : "No attendance days selected. Pick the weekdays above or add a special day to show date columns.";
  }

  const emptyText = allStudents.length
    ? "No students match your search."
    : "No students yet. Add one above to start taking attendance.";

  const editingStudent = editingId
    ? allStudents.find((s) => s.id === editingId) || null
    : null;

  return (
    <section className="attendance">
      <PageHeader
        title="Attendance Plan"
        subtitle="Pick one or more attendance days, add special days with titles, then take attendance."
      />

      {classes.error && (
        <div className="ui-error" role="alert">
          <span>Could not load classes from the server.</span>
          <Button variant="ghost" onClick={() => refreshClasses()}>
            Retry
          </Button>
        </div>
      )}

      <Tabs
        ariaLabel="Attendance views"
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "plan", label: "Plan & Attendance" },
          {
            key: "reports",
            label: "Reports & Statistics",
            hidden: !canViewAnalysis,
          },
        ]}
      />

      <div hidden={tab !== "plan"}>
        <PlanToolbar
          group={group}
          groups={groups}
          onGroupChange={changeGroup}
          yearDraft={yearDraft}
          onYearChange={setYearDraft}
          onYearCommit={commitYear}
          onAddStudent={addStudent}
          onToggleWeekday={toggleWeekday}
          specialDay={specialDay}
          specialTitle={specialTitle}
          onSpecialDayChange={setSpecialDay}
          onSpecialTitleChange={setSpecialTitle}
          onAddSpecialDay={addSpecialDay}
          canManageDays={canManageDays}
          canAddStudent={canAddStudent}
        />

        <FilterBar
          studentQuery={filterStudent}
          onStudentQuery={(value) => {
            setFilterStudent(value);
            setPage(1);
          }}
          month={filterMonth}
          onMonth={(value) => {
            setFilterMonth(value);
            setPage(1);
          }}
          type={filterType}
          onType={(value) => {
            setFilterType(value);
            setPage(1);
          }}
          onToday={goToToday}
          onExport={exportCsv}
          canUseFilters={canUseFilters}
        />

        <div className="day-list">
          <span className="day-list-label">Special days:</span>
          <div className="chips">
            {group &&
              specialsForYear(group)
                .slice()
                .sort((a, b) => a.date.localeCompare(b.date))
                .map(({ date, title }) => (
                  <span
                    className="chip"
                    key={date}
                    title={title ? `${title} — ${fullDate(date)}` : undefined}
                  >
                    <span>
                      {title ? `${title} · ${fullDate(date)}` : fullDate(date)}
                    </span>
                    <button
                      type="button"
                      className="chip-x"
                      aria-label={`Remove special day ${date}`}
                      hidden={!canManageDays}
                      onClick={() => removeSpecialDay(date)}
                    >
                      {"\u00d7"}
                    </button>
                  </span>
                ))}
          </div>
        </div>

        <div className="legend">
          <span className="legend-item">
            <span className="dot present" /> Present
          </span>
          <span className="legend-item">
            <span className="dot absent" /> Absent
          </span>
          <span className="legend-item">
            <span className="dot none" /> Not marked (click a cell to cycle)
          </span>
        </div>

        <p className="hint" hidden={!hintText}>
          {hintText}
        </p>

        {!classes.hydrated ? (
          <Skeleton lines={6} />
        ) : (
          <>
            <div className="table-wrap" ref={tableRef}>
              {showTable && (
                <AttendanceTable
                  group={group}
                  cols={cols}
                  students={pageStudents}
                  today={today}
                  canEdit={canEditStudent}
                  canDelete={canDeleteStudent}
                  onCycle={cycle}
                  onEdit={setEditingId}
                  onRemove={removeStudent}
                />
              )}
            </div>

            <p className="empty-state" hidden={students.length > 0}>
              {emptyText}
            </p>

            <Pagination
              hidden={!showTable}
              page={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              onPage={setPage}
              onPageSize={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </>
        )}
      </div>

      {tab === "reports" && (
        <ReportsTab
          group={group}
          range={range}
          onRange={updateRange}
          onPreset={(preset) => {
            if (!group) return;
            const r = presetRange(preset, group);
            updateRange(r.from, r.to, preset);
          }}
          canUseAnalysisRange={can("useAnalysisRange")}
          canViewRisk={can("viewAttendanceRisk")}
        />
      )}

      {editingStudent && (
        <StudentModal
          student={editingStudent}
          onSave={saveStudent}
          onClose={() => setEditingId(null)}
        />
      )}
    </section>
  );
}
