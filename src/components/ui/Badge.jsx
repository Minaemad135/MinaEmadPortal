export default function Badge({ tone = "muted", children }) {
  return <span className={`ui-badge ui-badge--${tone}`}>{children}</span>;
}
