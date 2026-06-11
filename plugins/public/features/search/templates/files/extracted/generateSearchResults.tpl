'use client';

interface SearchResultsProps<T> {
  hits: T[];
  totalHits: number;
  page: number;
  totalPages: number;
  processingTimeMs: number;
  renderHit: (hit: T, index: number) => React.ReactNode;
  onPageChange?: (page: number) => void;
  emptyMessage?: string;
  className?: string;
}

export function SearchResults<T>({
  hits,
  totalHits,
  page,
  totalPages,
  processingTimeMs,
  renderHit,
  onPageChange,
  emptyMessage = 'No results found',
  className = '',
}: SearchResultsProps<T>) {
  if (hits.length === 0) {
    return (
      <div className={`text-center py-8 text-muted-foreground ${className}`}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex justify-between items-center mb-4 text-sm text-muted-foreground">
        <span>{totalHits} results found</span>
        <span>{processingTimeMs}ms</span>
      </div>

      <div className="space-y-4">
        {hits.map((hit, index) => (
          <div key={index}>{renderHit(hit, index)}</div>
        ))}
      </div>

      {totalPages > 1 && onPageChange && (
        <div className="flex justify-center gap-2 mt-6">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page === 0}
            className="px-3 py-1 rounded border border-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted"
          >
            Previous
          </button>
          <span className="px-3 py-1">
            Page {page + 1} of {totalPages}
          </span>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages - 1}
            className="px-3 py-1 rounded border border-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
