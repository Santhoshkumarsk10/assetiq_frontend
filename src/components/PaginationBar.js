'use client';
import SearchableSelect from '@/components/SearchableSelect';

export default function PaginationBar({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
  itemLabel = 'entries',
  limitOptions = [5, 10, 20, 50],
  className = '',
}) {
  if (total === 0 && totalPages <= 1) return null;

  const safeTotalPages = Math.max(1, totalPages || 1);
  const start = total === 0 ? 0 : Math.min((page - 1) * limit + 1, total);
  const end = Math.min(page * limit, total);

  // Show up to 5 page numbers around current page
  const getPages = () => {
    if (safeTotalPages <= 5) return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    if (page <= 3) return [1, 2, 3, 4, 5];
    if (page >= safeTotalPages - 2) {
      return [safeTotalPages - 4, safeTotalPages - 3, safeTotalPages - 2, safeTotalPages - 1, safeTotalPages];
    }
    return [page - 2, page - 1, page, page + 1, page + 2];
  };

  return (
    <>
      {/* Desktop Pagination */}
      <div className={`hidden md:flex justify-between items-center mt-3 pt-3 border-t border-slate-100 gap-4 ${className}`}>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            Showing <strong className="font-semibold text-slate-800">{start}</strong> to{' '}
            <strong className="font-semibold text-slate-800">{end}</strong> of{' '}
            <strong className="font-semibold text-slate-800">{total}</strong> {itemLabel}
          </span>
          <span className="h-3.5 w-px bg-slate-200" />
          <span>Page {page} of {safeTotalPages}</span>
        </div>

        <div className="flex items-center gap-3">
          {onLimitChange && (
            <SearchableSelect
              options={limitOptions.map((n) => ({ value: n, label: `${n} per page` }))}
              value={limit}
              onChange={(val) => onLimitChange(val)}
              className="w-[140px]"
            />
          )}
          {safeTotalPages > 1 && (
            <div className="flex gap-1.5">
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                onClick={() => onPageChange(Math.max(page - 1, 1))}
                disabled={page === 1}
              >
                Previous
              </button>
              {getPages().map((p) => (
                <button
                  key={p}
                  type="button"
                  className={
                    page === p
                      ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0d9488] text-white cursor-pointer border-0'
                      : 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors'
                  }
                  onClick={() => onPageChange(p)}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                onClick={() => onPageChange(Math.min(page + 1, safeTotalPages))}
                disabled={page === safeTotalPages}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Pagination */}
      {safeTotalPages > 1 && (
        <div className="flex md:hidden justify-between items-center mt-3 pt-3 border-t border-slate-100 text-xs">
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            onClick={() => onPageChange(Math.max(page - 1, 1))}
            disabled={page === 1}
          >
            Previous
          </button>
          <span className="text-slate-500 font-medium">
            Page {page} of {safeTotalPages}
          </span>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            onClick={() => onPageChange(Math.min(page + 1, safeTotalPages))}
            disabled={page === safeTotalPages}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}

