'use client';

export function TableSkeleton({ rows = 10, cols = 6, className = '' }) {
  return (
    <div className={`space-y-2 py-1 ${className}`}>
      <div
        className="hidden md:grid gap-4 px-3 py-2 border-b border-slate-100"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-2.5 rounded-md skeleton-shimmer w-2/3" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="flex flex-col md:grid gap-3 md:gap-4 px-3 py-3 rounded-xl border border-slate-100/80 bg-slate-50/30"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="flex items-center gap-2">
              {c === 0 && <div className="w-7 h-7 rounded-lg skeleton-shimmer shrink-0 hidden sm:block" />}
              <div
                className={`h-3.5 rounded-md skeleton-shimmer ${
                  c === 0 ? 'w-28' : c === cols - 1 ? 'w-14 ml-auto' : 'w-full max-w-[140px]'
                }`}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function UsersListSkeleton({ rows = 10 }) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="hidden md:grid grid-cols-[2.2fr_1.2fr_0.9fr_1fr_0.5fr] gap-4 px-3 py-2 border-b border-slate-100">
        {['w-24', 'w-28', 'w-14', 'w-20', 'w-12 ml-auto'].map((w, i) => (
          <div key={i} className={`h-2.5 rounded-md skeleton-shimmer ${w}`} />
        ))}
      </div>
      <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex md:grid md:grid-cols-[2.2fr_1.2fr_0.9fr_1fr_0.5fr] items-center gap-4 px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-8.5 h-8.5 rounded-full skeleton-shimmer shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <div className="h-3.5 w-32 rounded-md skeleton-shimmer" />
                  <div className="h-4 w-12 rounded-md skeleton-shimmer" />
                </div>
                <div className="h-2.5 w-48 max-w-full rounded-md skeleton-shimmer" />
              </div>
            </div>
            <div className="hidden md:block space-y-1.5">
              <div className="h-3 w-20 rounded-md skeleton-shimmer" />
              <div className="h-2.5 w-14 rounded-md skeleton-shimmer" />
            </div>
            <div className="hidden md:block">
              <div className="h-5 w-16 rounded-full skeleton-shimmer" />
            </div>
            <div className="hidden md:block">
              <div className="h-6 w-24 rounded-lg skeleton-shimmer" />
            </div>
            <div className="ml-auto">
              <div className="w-6 h-6 rounded-lg skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AssetsListSkeleton({ rows = 10 }) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="hidden md:grid grid-cols-[1.1fr_1.4fr_0.9fr_1fr_1fr_1.1fr_0.9fr_0.5fr] gap-3 px-3 py-2 border-b border-slate-100">
        {['w-12', 'w-16', 'w-14', 'w-16', 'w-16', 'w-20', 'w-14', 'w-12 ml-auto'].map((w, i) => (
          <div key={i} className={`h-2.5 rounded-md skeleton-shimmer ${w}`} />
        ))}
      </div>
      <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex md:grid md:grid-cols-[1.1fr_1.4fr_0.9fr_1fr_1fr_1.1fr_0.9fr_0.5fr] items-center gap-3 px-3 py-3">
            <div className="h-3.5 w-24 rounded-md skeleton-shimmer" />
            <div className="h-3.5 w-32 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3.5 w-16 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3.5 w-20 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3.5 w-20 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3.5 w-20 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-5 w-18 rounded-full skeleton-shimmer" />
            <div className="ml-auto w-6 h-6 rounded-lg skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LicenseListSkeleton({ rows = 10 }) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="hidden md:grid grid-cols-[1.5fr_1.2fr_0.8fr_1.2fr_1.2fr_0.9fr_0.5fr] gap-3 px-4 py-2 border-b border-slate-100">
        {['w-20', 'w-20', 'w-12', 'w-20', 'w-20', 'w-14', 'w-12 ml-auto'].map((w, i) => (
          <div key={i} className={`h-2.5 rounded-md skeleton-shimmer ${w}`} />
        ))}
      </div>
      <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex md:grid md:grid-cols-[1.5fr_1.2fr_0.8fr_1.2fr_1.2fr_0.9fr_0.5fr] items-center gap-3 px-4 py-3">
            <div className="h-3.5 w-36 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3 w-28 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3 w-14 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3 w-24 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-3 w-28 rounded-md skeleton-shimmer" />
            <div className="h-5 w-16 rounded-full skeleton-shimmer" />
            <div className="ml-auto w-6 h-6 rounded-lg skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LocationsListSkeleton({ rows = 10 }) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="hidden md:grid grid-cols-[1.5fr_1fr_0.8fr_0.8fr_1fr_0.6fr] gap-4 px-4 py-2 border-b border-slate-100">
        {['w-24', 'w-20', 'w-12', 'w-12', 'w-16', 'w-12 ml-auto'].map((w, i) => (
          <div key={i} className={`h-2.5 rounded-md skeleton-shimmer ${w}`} />
        ))}
      </div>
      <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex md:grid md:grid-cols-[1.5fr_1fr_0.8fr_0.8fr_1fr_0.6fr] items-center gap-4 px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg skeleton-shimmer shrink-0" />
              <div className="h-3.5 w-28 rounded-md skeleton-shimmer" />
            </div>
            <div className="hidden md:block h-3 w-14 rounded-md skeleton-shimmer" />
            <div className="hidden md:block h-5 w-10 rounded-full skeleton-shimmer" />
            <div className="hidden md:block h-5 w-10 rounded-full skeleton-shimmer" />
            <div className="hidden md:block h-3 w-20 rounded-md skeleton-shimmer" />
            <div className="ml-auto w-6 h-6 rounded-lg skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuditLogsSkeleton({ rows = 8 }) {
  return (
    <div className="space-y-2.5 py-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-white px-4 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl skeleton-shimmer shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-28 rounded-md skeleton-shimmer" />
                <div className="h-4 w-14 rounded-full skeleton-shimmer" />
              </div>
              <div className="h-3 w-72 max-w-full rounded-md skeleton-shimmer" />
              <div className="h-2.5 w-36 rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="hidden sm:flex flex-col items-end gap-1.5 shrink-0">
            <div className="h-3 w-16 rounded-md skeleton-shimmer" />
            <div className="h-2.5 w-20 rounded-md skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TicketsListSkeleton({ rows = 8 }) {
  return (
    <div className="space-y-2.5 py-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg skeleton-shimmer shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-44 max-w-full rounded-md skeleton-shimmer" />
                <div className="h-4 w-16 rounded-full skeleton-shimmer" />
              </div>
              <div className="h-2.5 w-56 max-w-full rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-5 w-16 rounded-full skeleton-shimmer" />
            <div className="h-6 w-6 rounded-lg skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OnboardingListSkeleton({ rows = 7 }) {
  return (
    <div className="space-y-2.5 py-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-white px-4 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-full skeleton-shimmer shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-3.5 w-36 rounded-md skeleton-shimmer" />
              <div className="h-2.5 w-52 max-w-full rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="hidden md:block space-y-1 text-right">
            <div className="h-2.5 w-16 rounded-md skeleton-shimmer ml-auto" />
            <div className="h-3 w-14 rounded-md skeleton-shimmer ml-auto" />
          </div>
          <div className="h-5 w-20 rounded-full skeleton-shimmer shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function RolesListSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 py-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-white px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl skeleton-shimmer shrink-0" />
            <div className="space-y-1.5">
              <div className="h-4 w-32 rounded-md skeleton-shimmer" />
              <div className="h-2.5 w-48 rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-6 w-20 rounded-full skeleton-shimmer" />
            <div className="h-7 w-7 rounded-lg skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ cards = 8, className = '' }) {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 py-1 ${className}`}>
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-full skeleton-shimmer shrink-0" />
            <div className="w-16 h-5 rounded-full skeleton-shimmer" />
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="h-4 w-32 rounded-md skeleton-shimmer" />
            <div className="h-3 w-24 rounded-md skeleton-shimmer" />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
            <div className="h-10 rounded-lg skeleton-shimmer" />
            <div className="h-10 rounded-lg skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-lg skeleton-shimmer" />
        <div className="h-4 w-80 max-w-full rounded-md skeleton-shimmer" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex items-center justify-between">
            <div className="space-y-2.5">
              <div className="h-3 w-20 rounded-md skeleton-shimmer" />
              <div className="h-8 w-14 rounded-lg skeleton-shimmer" />
            </div>
            <div className="w-11 h-11 rounded-xl skeleton-shimmer shrink-0" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="h-4 w-36 rounded-md skeleton-shimmer" />
            <div className="h-36 w-full rounded-xl skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
