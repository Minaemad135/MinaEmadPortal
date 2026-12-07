export default function Select({ className = "", children, ...rest }) {
  const classes = ["ui-select", className].filter(Boolean).join(" ");
  return (
    <select className={classes} {...rest}>
      {children}
    </select>
  );
}
