'use client';
import { List, LayoutGrid, Columns2 } from 'lucide-react';

/**
 * Reusable 3-mode view switcher (Table | Cards | Split) for desktop list pages.
 */
export default function ViewModeSwitcher({ viewMode, onChange, className = '' }) {
  const modes = [
    { id: 'table', label: 'Table', icon: List },
    { id: 'cards', label: 'Cards', icon: LayoutGrid },
    { id: 'split', label: 'Split', icon: Columns2 },
  ];

  return (
    <div className={`hidden md:flex h-9 items-center rounded-xl bg-slate-100 p-1 border border-slate-200/70 ${className}`}>
      {modes.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`inline-flex h-full items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition border-none cursor-pointer ${
            viewMode === id
              ? 'bg-white text-[#0B1730] shadow-xs'
              : 'bg-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Icon size={13} />
          {label}
        </button>
      ))}
    </div>
  );
}

