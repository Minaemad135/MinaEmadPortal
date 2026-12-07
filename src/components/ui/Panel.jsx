export default function Panel({ className = "", children, ...rest }) {
  const classes = ["ui-panel", className].filter(Boolean).join(" ");
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
