export default function Field({ label, className = "", children }) {
  const classes = ["ui-field", className].filter(Boolean).join(" ");
  return (
    <label className={classes}>
      <span>{label}</span>
      {children}
    </label>
  );
}
