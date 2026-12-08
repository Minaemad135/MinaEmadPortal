export default function Stat({ label, value, note, accent }) {
  return (
    <div className="ui-stat">
      <span className="ui-stat-label">{label}</span>
      <span className={"ui-stat-value" + (accent ? " is-accent" : "")}>
        {value}
      </span>
      {note && (
        <span className="ui-stat-note" title={note}>
          {note}
        </span>
      )}
    </div>
  );
}
