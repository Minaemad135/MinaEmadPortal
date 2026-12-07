export default function StatCard({ label, value, note, accent }) {
  return (
    <div className="points-stat">
      <span className="points-stat-label">{label}</span>
      <span className={"points-stat-value" + (accent ? " is-accent" : "")}>
        {value}
      </span>
      <span className="points-stat-note" title={note}>
        {note}
      </span>
    </div>
  );
}
