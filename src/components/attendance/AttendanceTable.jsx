import {
  dayMonth,
  dowLabel,
  fullDate,
  specialInfo,
} from "../../lib/attendance.js";

export default function AttendanceTable({
  group,
  cols,
  students,
  today,
  canEdit,
  canDelete,
  onCycle,
  onEdit,
  onRemove,
}) {
  return (
    <table className="att-table">
      <thead>
        <tr>
          <th className="name-col">Student</th>
          {cols.map((iso) => {
            const info = specialInfo(group, iso);
            const className = [
              info ? "special" : "",
              iso === today ? "is-today" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <th
                key={iso}
                data-date={iso}
                className={className || undefined}
                title={
                  fullDate(iso) + (info && info.title ? ` — ${info.title}` : "")
                }
              >
                <span className="dow">{dowLabel(iso)}</span>
                <span className="dm">{dayMonth(iso)}</span>
                {info && info.title && (
                  <span className="ttl" title={info.title}>
                    {info.title}
                  </span>
                )}
              </th>
            );
          })}
          <th className="sum-col">P / A</th>
        </tr>
      </thead>
      <tbody>
        {students.map((student) => {
          const rec = group.records[student.id] || {};
          const records = cols.map((iso) => rec[iso]);
          const present = records.filter((r) => r === "present").length;
          const absent = records.filter((r) => r === "absent").length;

          return (
            <tr key={student.id}>
              <td className="name-col">
                <div className="name-cell">
                  <div className="student-info">
                    <span className="student-name">{student.name}</span>
                    <span className="student-meta">
                      <span
                        className="student-code"
                        title={`Code ${student.code}`}
                      >
                        {student.code}
                      </span>
                    </span>
                  </div>
                  <div
                    className="student-actions"
                    hidden={!canEdit && !canDelete}
                  >
                    <button
                      type="button"
                      className="icon-btn edit-student"
                      title="Edit"
                      aria-label={`Edit ${student.name}`}
                      hidden={!canEdit}
                      onClick={() => onEdit(student.id)}
                    >
                      {"\u270e"}
                    </button>
                    <button
                      type="button"
                      className="icon-btn del-student"
                      title="Remove"
                      aria-label={`Remove ${student.name}`}
                      hidden={!canDelete}
                      onClick={() => onRemove(student.id)}
                    >
                      {"\u00d7"}
                    </button>
                  </div>
                </div>
              </td>

              {cols.map((iso, index) => {
                const record = records[index];
                return (
                  <td
                    key={iso}
                    className={"cell" + (iso === today ? " is-today" : "")}
                    data-date={iso}
                  >
                    <button
                      type="button"
                      className={"mark" + (record ? ` ${record}` : "")}
                      data-student={student.id}
                      data-date={iso}
                      aria-label={`${student.name} on ${iso}: ${
                        record || "not marked"
                      }. Click to change.`}
                      onClick={() => onCycle(student.id, iso)}
                    >
                      {record === "present"
                        ? "\u2713"
                        : record === "absent"
                          ? "\u2717"
                          : ""}
                    </button>
                  </td>
                );
              })}

              <td className="sum-col">
                <span className="p">{present}</span>
                {" / "}
                <span className="a">{absent}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
