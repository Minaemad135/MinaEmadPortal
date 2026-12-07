export default function PagePlaceholder({ title, legacyFile }) {
  return (
    <section className="page-migration">
      <h1>{title}</h1>
      <p>This page has not been migrated to React yet.</p>
      {legacyFile && (
        <p>
          Until it is ported, the legacy page is still available at{" "}
          <a href={"/" + legacyFile}>{legacyFile}</a>.
        </p>
      )}
    </section>
  );
}
