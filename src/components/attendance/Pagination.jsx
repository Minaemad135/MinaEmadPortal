export default function Pagination({
  page,
  totalPages,
  pageSize,
  onPage,
  onPageSize,
  hidden,
}) {
  if (hidden) return null;

  return (
    <div className="pagination">
      <label className="control">
        <span>Per page</span>
        <select
          value={String(pageSize)}
          onChange={(e) => onPageSize(Number(e.target.value) || 10)}
        >
          <option value="10">10</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
      </label>
      <div className="pager">
        <button
          type="button"
          className="page-btn"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          &larr; Prev
        </button>
        <span className="page-info">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          className="page-btn"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next &rarr;
        </button>
      </div>
    </div>
  );
}
