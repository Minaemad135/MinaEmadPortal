const VARIANTS = {
  primary: "",
  ghost: "ghost",
  danger: "ghost danger",
};

export default function Button({
  variant = "primary",
  className = "",
  type = "button",
  children,
  ...rest
}) {
  const classes = ["btn", VARIANTS[variant] || "", className]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
