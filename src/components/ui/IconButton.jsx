export default function IconButton({
  label,
  className = "",
  children,
  ...rest
}) {
  const classes = ["ui-icon-btn", className].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      className={classes}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
}
