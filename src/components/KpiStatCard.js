'use client';

const TONE_MAP = {
  slate: {
    light: 'bg-slate-100 text-slate-600 border-slate-200/80',
    dark: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  },
  emerald: {
    light: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
    dark: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/30',
  },
  amber: {
    light: 'bg-amber-50 text-amber-600 border-amber-200/70',
    dark: 'bg-amber-400/20 text-amber-300 border-amber-400/30',
  },
  blue: {
    light: 'bg-blue-50 text-blue-600 border-blue-200/70',
    dark: 'bg-blue-400/20 text-blue-300 border-blue-400/30',
  },
  rose: {
    light: 'bg-rose-50 text-rose-600 border-rose-200/70',
    dark: 'bg-rose-400/20 text-rose-300 border-rose-400/30',
  },
  violet: {
    light: 'bg-violet-50 text-violet-600 border-violet-200/70',
    dark: 'bg-violet-400/20 text-violet-300 border-violet-400/30',
  },
  indigo: {
    light: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
    dark: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/30',
  },
};

export default function KpiStatCard({
  label,
  value,
  sub,
  rightText,
  icon: Icon,
  active = false,
  onClick,
  tone = 'slate',
  className = '',
}) {
  const colors = TONE_MAP[tone] || TONE_MAP.slate;
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group text-left rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 min-w-0 ${
        onClick ? 'cursor-pointer' : ''
      } ${
        active
          ? 'bg-[#0B1730] border-[#0B1730] text-white shadow-md'
          : 'bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-sm text-slate-900'
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div
            className={`text-[11px] font-bold uppercase tracking-wider truncate ${
              active ? 'text-slate-300' : 'text-slate-400'
            }`}
          >
            {label}
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-bold font-mono leading-none truncate ${
              active ? 'text-white' : 'text-slate-900'
            }`}
          >
            {value}
          </div>
        </div>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
              active ? colors.dark : colors.light
            }`}
          >
            <Icon size={17} strokeWidth={2} />
          </div>
        )}
      </div>
      {(sub || rightText !== undefined) && (
        <div
          className={`mt-3 pt-2 border-t flex items-center justify-between gap-2 text-[11px] ${
            active ? 'border-white/10' : 'border-slate-100'
          }`}
        >
          <span className={`truncate ${active ? 'text-slate-300' : 'text-slate-400'}`}>
            {sub || ''}
          </span>
          {rightText !== undefined && (
            <span
              className={`font-mono font-semibold shrink-0 ${
                active ? 'text-emerald-300' : 'text-slate-500'
              }`}
            >
              {rightText}
            </span>
          )}
        </div>
      )}
    </Tag>
  );
}

