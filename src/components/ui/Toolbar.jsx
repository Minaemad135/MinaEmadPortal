export default function Toolbar({ className = "", children, ...rest }) {
  const classes = ["ui-toolbar", className].filter(Boolean).join(" ");
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
