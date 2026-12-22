import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Search, Check } from 'lucide-react';

export default function SearchableSelect({ 
  value, 
  onChange, 
  options = [], 
  placeholder = "Select an option", 
  searchPlaceholder = "Search...", 
  searchable,
  disabled = false,
  className = ""
}) {
  const showSearch = searchable !== undefined ? searchable : options.length > 6;
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openUpward, setOpenUpward] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 240);
    }
    setIsOpen(!isOpen);
  };

  const selectedOption = options.find(opt => String(opt.value) === String(value));

  const filteredOptions = options.filter(opt =>
    String(opt.label).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`w-full h-9 px-3 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 outline-none bg-white hover:bg-slate-50/70 focus:border-teal-500 transition-colors flex justify-between items-center gap-2 cursor-pointer text-left ${
          disabled ? 'opacity-50 cursor-not-allowed bg-slate-50' : ''
        }`}
      >
        <span className={`truncate ${selectedOption ? "text-slate-800 font-medium" : "text-slate-400"}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={15} className={`text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180 text-teal-600' : ''}`} />
      </button>

      {isOpen && !disabled && (
        <div className={`absolute left-0 right-0 bg-white border border-slate-200/90 rounded-xl shadow-[0_14px_32px_-8px_rgba(15,23,42,0.18)] z-[9999] max-h-60 overflow-hidden flex flex-col animate-tab-in ${
          openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
        }`}>
          {showSearch && (
            <div className="p-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50/80">
              <Search size={14} className="text-slate-400 shrink-0" />
              <input
                type="text"
                className="w-full bg-transparent border-none outline-none text-xs text-slate-700 placeholder-slate-400 focus:ring-0"
                placeholder={searchPlaceholder}
                value={search}
                maxLength={100}
                onChange={e => setSearch(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                autoFocus
              />
            </div>
          )}
          <div className="overflow-y-auto flex-1 max-h-48 p-1">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(opt => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`px-3 py-2 rounded-lg text-xs sm:text-sm cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-teal-50 font-semibold text-teal-700'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check size={14} className="text-teal-600 shrink-0" />}
                  </div>
                );
              })
            ) : (
              <div className="px-3.5 py-3 text-xs text-slate-400 text-center">
                No results found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
