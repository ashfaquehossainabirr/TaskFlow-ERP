import Spinner from './Spinner';

// One table for the whole app. On narrow containers (phones, small modals) each
// row turns into a card, with the column label printed next to its value.
//
// columns: [{
//   key, label, render(row),
//   variant: 'title'   main cell, used as the card heading
//            'actions' buttons, placed at the bottom of the card
//   mono, align, nowrap, stopClick
// }]
export default function DataTable({
  columns,
  rows,
  rowKey = (row) => row._id,
  loading = false,
  loadingLabel = 'Loading…',
  error = '',
  onRetry,
  emptyLabel = 'Nothing here yet.',
  onRowClick,
  minWidth = 720,
  toolbar,
}) {
  const cellClass = (col) =>
    [
      'dt-cell',
      col.variant && `dt-${col.variant}`,
      col.mono && 'mono',
      col.nowrap && 'dt-nowrap',
      col.align === 'right' && 'dt-right',
    ]
      .filter(Boolean)
      .join(' ');

  const openWithKeyboard = (event, row) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(row);
    }
  };

  let message = null;
  if (error) {
    message = (
      <div className="dt-message" role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  } else if (loading && rows.length === 0) {
    message = (
      <div className="dt-message">
        <Spinner label={loadingLabel} />
      </div>
    );
  } else if (rows.length === 0) {
    message = <div className="dt-message">{emptyLabel}</div>;
  }

  return (
    <div className="dt">
      {toolbar && <div className="dt-toolbar">{toolbar}</div>}
      {message || (
        <div className="dt-scroll" aria-busy={loading}>
          <table className="dt-table" style={{ '--dt-min': `${minWidth}px` }}>
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key} scope="col" className={col.align === 'right' ? 'dt-right' : undefined}>
                    {col.label || <span className="sr-only">Actions</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className={onRowClick ? 'dt-clickable' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (e) => openWithKeyboard(e, row) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cellClass(col)}
                      data-label={col.variant ? undefined : col.label}
                      onClick={col.stopClick || col.variant === 'actions' ? (e) => e.stopPropagation() : undefined}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
