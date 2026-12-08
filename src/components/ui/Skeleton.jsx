export default function Skeleton({ lines = 3, className = "" }) {
  const classes = ["ui-skeleton", className].filter(Boolean).join(" ");
  return (
    <div className={classes} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className="ui-skeleton-line"
          style={{ width: `${100 - (i % 3) * 12}%` }}
        />
      ))}
    </div>
  );
}
