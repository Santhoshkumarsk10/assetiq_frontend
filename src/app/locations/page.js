'use client';
import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Modal from '@/components/Modal';
import ViewModeSwitcher from '@/components/ViewModeSwitcher';
import { LocationsListSkeleton, CardGridSkeleton } from '@/components/ListSkeleton';
import SearchableSelect from '@/components/SearchableSelect';
import LocationSticker from '@/components/LocationSticker';
import { locationApi } from '@/lib/api';
import { Search, Plus, Pencil, Trash2, MapPin, X, Globe, Phone, Upload, Image as ImageIcon, SlidersHorizontal, MoreVertical, LayoutGrid, List, CheckCircle2, Download } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useAuth } from '@/context/AuthContext';
import { getLocationSticker, PRESET_STICKERS } from '@/lib/locationStickers';

export default function LocationsPage() {
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { user } = useAuth();
  const permissions = user?.permissions || [];
  const canAdd = permissions.includes('location.add');
  const canEdit = permissions.includes('location.edit');
  const canDelete = permissions.includes('location.delete');
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingLoc, setEditingLoc] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);
  const [activeActionMenuId, setActiveActionMenuId] = useState(null);
  const [viewMode, setViewMode] = useState('cards');
  const [statusFilter, setStatusFilter] = useState('all');
  const [splitSelectedId, setSplitSelectedId] = useState(null);
  const [locationStats, setLocationStats] = useState(null);
  const [drawerLoc, setDrawerLoc] = useState(null);
  const [renderDrawerLoc, setRenderDrawerLoc] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  useEffect(() => {
    if (drawerLoc) {
      setRenderDrawerLoc(drawerLoc);
      const openTimer = setTimeout(() => setDrawerVisible(true), 20);
      return () => clearTimeout(openTimer);
    }
    setDrawerVisible(false);
    const closeTimer = setTimeout(() => setRenderDrawerLoc(null), 380);
    return () => clearTimeout(closeTimer);
  }, [drawerLoc]);

  const exportLocationsCsv = () => {
    const rows = [
      ['ID', 'Name', 'Country Code', 'Address', 'Status'],
      ...locations.map((l) => [
        l.id,
        l.name || '',
        l.country_code || '',
        l.address || '',
        l.is_active !== false && l.status !== 'inactive' ? 'Active' : 'Inactive',
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetcare_locations.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported assetcare_locations.csv', 'success');
  };

  // Pagination states
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(8);

  const handleViewModeChange = (nextMode) => {
    setViewMode(nextMode);
    if (nextMode === 'cards' && ![4, 8, 12, 16].includes(limit)) {
      setLimit(8);
      setPage(1);
    } else if (nextMode !== 'cards' && ![5, 10, 15, 20].includes(limit)) {
      setLimit(10);
      setPage(1);
    }
  };
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadLocations = useCallback(async () => {
    try {
      const data = await locationApi.list({ page, limit, search, paginate: true });
      setLocations(data.locations || []);
      if (data.stats) setLocationStats(data.stats);
      if (data.pagination) {
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [page, limit, search]);

  // Fetch suggestions based on searchInput
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchInput.trim()) {
        setSuggestions([]);
        return;
      }
      try {
        const data = await locationApi.list({ page: 1, limit: 10, search: searchInput, paginate: true });
        const results = [];
        const seen = new Set();
        (data.locations || []).forEach((loc) => {
          if (loc.name && loc.name.toLowerCase().includes(searchInput.toLowerCase()) && !seen.has(`name:${loc.name}`)) {
            seen.add(`name:${loc.name}`);
            results.push({ type: 'name', value: loc.name, label: loc.name });
          }
        });
        setSuggestions(results);
      } catch (e) {
        console.error(e);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleSearchInputChange = (val) => {
    setSearchInput(val);
    if (val === '') {
      setSearch('');
      setPage(1);
    }
  };

  // Load when page, limit or search changes
  useEffect(() => {
    const timer = setTimeout(() => {
      loadLocations();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLocations]);

  const filtered = locations.filter((loc) => {
    const isActive = loc.is_active !== false && loc.status !== 'inactive';
    if (statusFilter === 'active') return isActive;
    if (statusFilter === 'inactive') return !isActive;
    return true;
  });

  const activeOfficesCount = locations.filter((loc) => loc.is_active !== false && loc.status !== 'inactive').length;
  const uniqueCodesCount = new Set(locations.map((l) => l.country_code).filter(Boolean)).size;

  const openAdd = () => {
    setEditingLoc(null);
    setForm({ name: '', address: '', country_code: '', image: '' });
    setShowModal(true);
  };

  const openEdit = (loc) => {
    setEditingLoc(loc);
    setForm({
      id: loc.id,
      name: loc.name,
      address: loc.address || '',
      country_code: loc.country_code || '',
      image: loc.image || loc.image_url || '',
    });
    setShowModal(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size should be less than 5MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      setForm((prev) => ({ ...prev, image: uploadEvent.target?.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!form.name || !form.name.trim()) {
      showToast('Location Name is required.', 'error');
      return;
    }
    if (form.name.length > 50) {
      showToast('Location Name cannot exceed 50 characters.', 'error');
      return;
    }
    if (/[^a-zA-Z0-9\s]/.test(form.name)) {
      showToast('Location Name cannot contain special characters.', 'error');
      return;
    }
    if (form.address && form.address.length > 300) {
      showToast('Address cannot exceed 300 characters.', 'error');
      return;
    }
    if (form.address && /[^a-zA-Z0-9\s,.-]/.test(form.address)) {
      showToast('Address cannot contain special characters (only letters, numbers, spaces, commas, periods, and hyphens are allowed).', 'error');
      return;
    }
    if (form.country_code && !/^\+?[0-9]{1,6}$/.test(form.country_code)) {
      showToast('Country Code must contain only a leading + and digits.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingLoc) {
        await locationApi.edit(form);
        showToast('Location updated successfully!', 'success');
      } else {
        await locationApi.add(form);
        showToast('Location added successfully!', 'success');
      }
      setShowModal(false);
      await loadLocations();
    } catch (e) {
      showToast(e.data?.error || 'Failed to save', 'error');
    }
    setSaving(false);
  };

  const handleDelete = async (id, name) => {
    if (!await confirm('Delete Location', `Are you sure you want to delete location "${name}"?`)) return;
    try {
      await locationApi.delete(id);
      showToast(`Location "${name}" deleted successfully!`, 'success');
      await loadLocations();
    } catch (e) {
      showToast(e.data?.error || 'Failed to delete', 'error');
    }
  };

  return (
    <>
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`group flex items-center justify-between rounded-xl border bg-white p-3.5 sm:p-4 text-left shadow-xs transition-all cursor-pointer ${
            statusFilter === 'all' ? 'border-teal-400 ring-1 ring-teal-500/20' : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Total Locations</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">{locationStats?.totalLocations ?? total}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition group-hover:bg-[#0e1a4a] group-hover:text-white">
            <MapPin size={18} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
          className={`group flex items-center justify-between rounded-xl border bg-white p-3.5 sm:p-4 text-left shadow-xs transition-all cursor-pointer ${
            statusFilter === 'active' ? 'border-emerald-400 ring-1 ring-emerald-500/20' : 'border-slate-200/90 hover:border-emerald-300'
          }`}
        >
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Active Offices</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold text-emerald-600">{activeOfficesCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition group-hover:bg-emerald-600 group-hover:text-white">
            <CheckCircle2 size={18} />
          </div>
        </button>

        <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-xs">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Regions / Codes</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">{uniqueCodesCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Globe size={18} />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'inactive' ? 'all' : 'inactive')}
          className={`group flex items-center justify-between rounded-xl border bg-white p-3.5 sm:p-4 text-left shadow-xs transition-all cursor-pointer ${
            statusFilter === 'inactive' ? 'border-amber-400 ring-1 ring-amber-500/20' : 'border-slate-200/90 hover:border-amber-300'
          }`}
        >
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Inactive</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold text-amber-600">
              {locations.filter((l) => l.is_active === false || l.status === 'inactive').length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition group-hover:bg-amber-500 group-hover:text-white">
            <X size={18} />
          </div>
        </button>
      </div>

      {/* Main Container */}
      <div className="space-y-4">
        {/* Desktop Search & Filter Toolbar */}
        <div className="hidden md:flex bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs flex-row gap-3 items-center justify-between">
          <div className="flex-1 max-w-md relative">
            <div className="flex items-center gap-2 bg-slate-50/70 border border-slate-200/80 rounded-xl h-9 px-3.5 focus-within:border-teal-500 focus-within:bg-white transition-all">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                placeholder="Search locations by name..."
                value={searchInput}
                maxLength={100}
                onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearch(searchInput);
                    setPage(1);
                    setShowSuggestions(false);
                  }
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                className="border-none bg-transparent outline-none text-xs sm:text-sm text-slate-800 w-full placeholder-slate-400"
              />
              {searchInput && (
                <button
                  onClick={() => handleSearchInputChange('')}
                  className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent p-0.5 rounded"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto py-1.5 divide-y divide-slate-50">
                {suggestions.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setSearchInput(item.value);
                      setSearch(item.value);
                      setPage(1);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-emerald-50/50 transition-colors flex flex-col gap-0.5 border-none bg-transparent cursor-pointer"
                  >
                    <span className="text-[10px] text-emerald-600 font-bold tracking-wider uppercase">{item.type}</span>
                    <span className="text-sm text-slate-800 font-semibold">{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            {/* Status Filter Pills */}
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer inline-flex items-center gap-1.5 capitalize shrink-0"
              >
                <span>{statusFilter}</span>
                <X size={13} />
              </button>
            )}

            <ViewModeSwitcher viewMode={viewMode} onChange={handleViewModeChange} />

            <button
              type="button"
              onClick={exportLocationsCsv}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <Download size={14} className="text-slate-500" />
              Export CSV
            </button>

            <SearchableSelect
              options={(viewMode === 'cards' ? [4, 8, 12, 16] : [5, 10, 15, 20]).map((n) => ({
                value: n,
                label: `${n} per page`,
              }))}
              value={limit}
              onChange={(val) => {
                setLimit(val);
                setPage(1);
              }}
              className="w-[125px]"
            />

            {canAdd && (
              <button
                className="group inline-flex items-center justify-center h-9 px-3 hover:px-4 rounded-xl text-xs font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all duration-300 ease-out shrink-0 whitespace-nowrap overflow-hidden"
                onClick={openAdd}
                aria-label="Add New Location"
              >
                <Plus size={17} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[160px] group-hover:opacity-100 group-hover:ml-1.5">
                  Add Location
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search & Filter Bar */}
        <div className="block md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex-1 relative">
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs">
                <Search size={16} className="text-slate-400 shrink-0" />
                <input
                  placeholder="Search locations..."
                  value={searchInput}
                  maxLength={100}
                  onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearch(searchInput);
                      setPage(1);
                      setShowSuggestions(false);
                    }
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                />
                {searchInput && (
                  <button
                    onClick={() => handleSearchInputChange('')}
                    className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent p-0.5 rounded"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Mobile Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-52 overflow-y-auto py-1.5 divide-y divide-slate-50">
                  {suggestions.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSearchInput(item.value);
                        setSearch(item.value);
                        setPage(1);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-emerald-50/50 transition-colors flex flex-col gap-0.5 border-none bg-transparent cursor-pointer"
                    >
                      <span className="text-[10px] text-emerald-600 font-bold tracking-wider uppercase">{item.type}</span>
                      <span className="text-xs text-slate-800 font-semibold">{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Single Filter Button Trigger */}
            <button
              onClick={() => setShowMobileFilterSheet(true)}
              className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border transition-all cursor-pointer shrink-0 text-xs font-semibold ${limit !== 12 || search
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
                }`}
              aria-label="Filter Locations"
              title="Filter Locations"
            >
              <SlidersHorizontal size={15} />
              <span>Filter</span>
              {(limit !== 12 || search) && (
                <span className="w-4 h-4 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                  {(limit !== 12 ? 1 : 0) + (search ? 1 : 0)}
                </span>
              )}
            </button>
          </div>

          {/* Active Filter Badges on Mobile */}
          {(limit !== 12 || search) && (
            <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-0.5 text-xs">
              {search && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  &quot;{search}&quot;
                  <X size={12} className="cursor-pointer hover:text-emerald-900" onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }} />
                </span>
              )}
              {limit !== 12 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  {limit} per page
                  <X size={12} className="cursor-pointer hover:text-emerald-900" onClick={() => { setLimit(12); setPage(1); }} />
                </span>
              )}
              <button
                onClick={() => {
                  setSearch('');
                  setSearchInput('');
                  setLimit(12);
                  setPage(1);
                }}
                className="text-[11px] text-slate-400 hover:text-rose-600 underline ml-1 cursor-pointer shrink-0 border-none bg-transparent"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Card Grid Layout (2-Column on Mobile, 2-Column on SM, 3-Column on LG) */}
        {loading ? (
          viewMode === 'cards' ? <CardGridSkeleton cards={limit || 8} /> : <LocationsListSkeleton rows={limit || 10} />
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-2xl py-16 sm:py-20 px-6 text-center text-slate-400 flex flex-col items-center justify-center shadow-xs">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-500 flex items-center justify-center mb-4">
              <MapPin size={28} className="sm:w-8 sm:h-8" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-800">No locations found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              {search ? `No locations matched "${search}". Try searching for something else.` : 'Get started by adding your first location hub.'}
            </p>
            {search && (
              <button
                onClick={() => {
                  setSearch('');
                  setSearchInput('');
                  setPage(1);
                }}
                className="mt-4 text-xs font-semibold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-4 py-2 rounded-lg cursor-pointer transition-colors"
              >
                Clear Search Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Location Cards View (Clean & Minimal Layout) */}
            <div className="grid grid-cols-2 gap-2.5 sm:hidden">
              {filtered.map((loc) => {
                const isActive = loc.is_active !== false && loc.status !== 'inactive';

                return (
                  <div
                    key={loc.id}
                    className="bg-white border border-slate-200/90 rounded-xl p-2.5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group relative"
                  >
                    <div>
                      {/* Top Header: Active Status Badge + 3-Dot More (⋮) Menu */}
                      <div className="flex items-center justify-end gap-1.5 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8.5px] font-semibold transition-colors ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive
                                ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)]'
                                : 'bg-slate-400'
                            }`}
                          />
                          {isActive ? 'Active' : 'Inactive'}
                        </span>

                        {(canEdit || canDelete) && (
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveActionMenuId(activeActionMenuId === loc.id ? null : loc.id);
                              }}
                              className="w-6.5 h-6.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition-all flex items-center justify-center cursor-pointer shadow-2xs"
                              aria-label="Actions"
                              title="Actions"
                            >
                              <MoreVertical size={13} />
                            </button>

                            {activeActionMenuId === loc.id && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={() => setActiveActionMenuId(null)}
                                />
                                <div className="absolute right-0 top-full mt-1.5 w-32 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                                  {canEdit && (
                                    <button
                                      type="button"
                                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        openEdit(loc);
                                      }}
                                    >
                                      <Pencil size={13} className="text-slate-400" />
                                      <span>Edit</span>
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      className="w-full px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors border-t border-slate-100"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        handleDelete(loc.id, loc.name);
                                      }}
                                    >
                                      <Trash2 size={13} className="text-rose-500" />
                                      <span>Delete</span>
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Hero Die-Cut Travel Sticker Showcase */}
                      <div className="h-20 w-full flex items-center justify-center my-1 relative">
                        <LocationSticker locationName={loc.name} image={loc.image || loc.image_url} />
                      </div>

                      {/* Location Name & Details */}
                      <div className="mt-1 text-center">
                        <h3 className="text-xs font-bold text-slate-900 group-hover:text-emerald-600 transition-colors tracking-tight line-clamp-1" title={loc.name}>
                          {loc.name}
                        </h3>
                        <div className="text-[9.5px] text-slate-500 mt-0.5 flex items-center justify-center gap-0.5 px-0.5 text-center line-clamp-1" title={loc.address || 'No address specified'}>
                          <MapPin size={10} className="text-slate-400 shrink-0" />
                          <span className="truncate">
                            {loc.address || 'No address specified'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop / Tablet Views (Table, Cards, or Split) */}
            {viewMode === 'table' ? (
              <div key="loc-table" className="hidden sm:block bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs animate-tab-in">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3.5 pl-5 pr-4">Location</th>
                        <th className="px-4 py-3.5">Dial Code</th>
                        <th className="px-4 py-3.5">Address</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5">ID</th>
                        <th className="py-3.5 pl-4 pr-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                      {filtered.map((loc) => {
                        const isActive = loc.is_active !== false && loc.status !== 'inactive';
                        return (
                          <tr key={loc.id} onClick={() => setDrawerLoc(loc)} className="hover:bg-slate-50/70 transition-colors cursor-pointer">
                            <td className="py-3 pl-5 pr-4 font-semibold text-slate-900">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center overflow-hidden shrink-0">
                                  <LocationSticker locationName={loc.name} image={loc.image || loc.image_url} />
                                </div>
                                <span>{loc.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-600 font-mono text-xs">{loc.country_code || '—'}</td>
                            <td className="px-4 py-3 text-slate-500 max-w-[260px] truncate">{loc.address || 'No address specified'}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-400 font-mono text-xs">#{loc.id}</td>
                            <td className="py-3 pl-4 pr-5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {canEdit && (
                                  <button
                                    onClick={() => openEdit(loc)}
                                    title="Edit Location"
                                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => handleDelete(loc.id, loc.name)}
                                    title="Delete Location"
                                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : viewMode === 'split' ? (() => {
              const activeLoc = filtered.find((l) => l.id === splitSelectedId) || filtered[0];
              const isActive = activeLoc ? (activeLoc.is_active !== false && activeLoc.status !== 'inactive') : true;
              return (
                <div className="hidden sm:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden bg-white shadow-xs min-h-[420px]">
                  <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto">
                    {filtered.map((loc) => {
                      const isSelected = activeLoc?.id === loc.id;
                      const locActive = loc.is_active !== false && loc.status !== 'inactive';
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => setSplitSelectedId(loc.id)}
                          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50/70 border-l-[3px] border-l-[#059669]'
                              : 'bg-white border-l-[3px] border-l-transparent hover:bg-slate-50'
                          }`}
                        >
                          <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center overflow-hidden shrink-0">
                            <LocationSticker locationName={loc.name} image={loc.image || loc.image_url} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-bold text-slate-900">{loc.name}</span>
                              <span className={`h-2 w-2 shrink-0 rounded-full ${locActive ? 'bg-[#00B86B]' : 'bg-slate-400'}`} />
                            </div>
                            <p className="truncate text-[11px] text-slate-500 mt-0.5">
                              {loc.country_code || 'Global'} {loc.address ? `• ${loc.address}` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5 overflow-y-auto">
                    {activeLoc && (
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center overflow-hidden shrink-0">
                              <LocationSticker locationName={activeLoc.name} image={activeLoc.image || activeLoc.image_url} />
                            </div>
                            <div>
                              <h3 className="text-base font-bold text-slate-900">{activeLoc.name}</h3>
                              <span className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80' : 'bg-slate-100 text-slate-600'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(activeLoc)}
                                className="rounded-xl bg-[#0B1730] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                              >
                                Edit Location
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDelete(activeLoc.id, activeLoc.name)}
                                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Dial Code</span>
                            <p className="mt-1 text-xs font-semibold text-slate-800">{activeLoc.country_code || '—'}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Location ID</span>
                            <p className="mt-1 text-xs font-mono font-semibold text-slate-800">#{activeLoc.id}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:col-span-2">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Address</span>
                            <p className="mt-1 text-xs font-medium text-slate-700 leading-relaxed">{activeLoc.address || 'No address specified'}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })() : (
              <div key="loc-grid" className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-tab-in">
              {filtered.map((loc) => {
                const sticker = getLocationSticker(loc.name);
                const isActive = loc.is_active !== false && loc.status !== 'inactive';

                return (
                  <div
                    key={loc.id}
                    onClick={() => setDrawerLoc(loc)}
                    className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between group relative overflow-hidden cursor-pointer"
                  >
                    {/* Top Header inside Card */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        {/* Left: Country / Region Pill */}
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          {sticker?.country ? (
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${sticker.badgeBg}`}>
                              {sticker.country}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-slate-50 text-slate-600 border-slate-200 shrink-0">
                              Global
                            </span>
                          )}
                          {loc.country_code && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200/70 shrink-0">
                              <Phone size={10} className="text-slate-400" />
                              {loc.country_code}
                            </span>
                          )}
                        </div>

                        {/* Right: Active/Inactive Status Badge */}
                        <div className="shrink-0">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive
                                  ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)]'
                                  : 'bg-slate-400'
                              }`}
                            />
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>

                      {/* Hero Die-Cut Travel Sticker Showcase */}
                      <div className="h-32 md:h-36 w-full flex items-center justify-center my-1.5 relative">
                        <LocationSticker locationName={loc.name} image={loc.image || loc.image_url} />
                      </div>

                      {/* Location Name & Details */}
                      <div className="mt-1 text-center">
                        <h3 className="text-[15px] font-bold text-slate-900 group-hover:text-emerald-600 transition-colors tracking-tight line-clamp-1" title={loc.name}>
                          {loc.name}
                        </h3>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center justify-center gap-1 px-0.5 text-center line-clamp-1" title={loc.address || 'No address specified'}>
                          <MapPin size={12} className="text-slate-400 shrink-0" />
                          <span className="truncate">
                            {loc.address || 'No address specified'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Bottom / Footer with Action Buttons */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                      <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1 truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                        ID #{loc.id || '—'}
                      </div>

                      {/* Action buttons (Edit & Delete - ALWAYS visible) */}
                      <div className="flex items-center gap-1.5">
                        {canEdit && (
                          <button
                            onClick={() => openEdit(loc)}
                            title="Edit Location"
                            className="w-8 h-8 rounded-lg border border-slate-200/90 bg-slate-50/70 text-slate-600 hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50 flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(loc.id, loc.name)}
                            title="Delete Location"
                            className="w-8 h-8 rounded-lg border border-slate-200/90 bg-slate-50/70 text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
            {/* Desktop Pagination */}
            <div className="hidden sm:flex justify-between items-center gap-4">
              <div className="text-xs text-slate-500 font-medium">
                Showing <span className="font-semibold text-slate-700">{Math.min((page - 1) * limit + 1, total)}</span> to{' '}
                <span className="font-semibold text-slate-700">{Math.min(page * limit, total)}</span> of{' '}
                <span className="font-semibold text-slate-700">{total}</span> entries
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page === 1}
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    className={
                      page === p
                        ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white cursor-pointer shadow-xs'
                        : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors'
                    }
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                ))}
                <button
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page === totalPages}
                >
                  Next
                </button>
              </div>
            </div>

            {/* Mobile Pagination */}
            <div className="flex sm:hidden justify-between items-center text-xs">
              <button
                className="px-3 py-1.5 rounded-lg font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
              >
                Previous
              </button>
              <span className="text-slate-500 font-medium">
                Page {page} of {totalPages}
              </span>
              <button
                className="px-3 py-1.5 rounded-lg font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page === totalPages}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Filter Bottom Sheet Modal */}
      {showMobileFilterSheet && (
        <Modal
          isOpen={showMobileFilterSheet}
          onClose={() => setShowMobileFilterSheet(false)}
          title="Filter Locations"
          footer={
            <>
              <button
                type="button"
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                onClick={() => {
                  setSearch('');
                  setSearchInput('');
                  setLimit(12);
                  setPage(1);
                  setShowMobileFilterSheet(false);
                }}
              >
                Reset
              </button>
              <button
                type="button"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                onClick={() => {
                  setSearch(searchInput);
                  setPage(1);
                  setShowMobileFilterSheet(false);
                }}
              >
                Apply Filters
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Search Query</label>
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <Search size={16} className="text-slate-400 shrink-0" />
                <input
                  placeholder="Search locations by name..."
                  value={searchInput}
                  maxLength={100}
                  onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                  className="w-full text-xs text-slate-800 outline-none bg-transparent"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => handleSearchInputChange('')}
                    className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer p-0.5"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Locations Per Page</label>
              <SearchableSelect
                options={[
                  { value: 6, label: '6 per page' },
                  { value: 9, label: '9 per page' },
                  { value: 12, label: '12 per page' },
                  { value: 24, label: '24 per page' },
                  { value: 48, label: '48 per page' },
                ]}
                value={limit}
                onChange={(val) => setLimit(val)}
              />
            </div>
          </div>
        </Modal>
      )}

      {/* Add / Edit Location Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingLoc ? 'Edit Location' : 'Add Location'}
        footer={
          <>
            <button
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
              onClick={() => setShowModal(false)}
            >
              Cancel
            </button>
            <button
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm hover:shadow transition-all"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      >
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">Location Name *</label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
            value={form.name || ''}
            placeholder="e.g. Bangalore, Mumbai, London"
            maxLength={50}
            onChange={(e) => setForm({ ...form, name: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') })}
            required
          />
        </div>
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">Country Code (e.g. +91, +44, +971)</label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
            placeholder="e.g. +91"
            maxLength={7}
            value={form.country_code || ''}
            onChange={(e) => setForm({ ...form, country_code: e.target.value.replace(/[^0-9+]/g, '').slice(0, 7) })}
          />
        </div>
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">Address</label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
            placeholder="Building, Street, City"
            maxLength={300}
            value={form.address || ''}
            onChange={(e) => setForm({ ...form, address: e.target.value.replace(/[^a-zA-Z0-9\s,.-]/g, '') })}
          />
        </div>

        {/* Upload Image / Sticker Field */}
        <div className="mb-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Location Sticker / Image
          </label>

          {form.image ? (
            <div className="relative border border-slate-200 rounded-2xl p-3.5 bg-slate-50/70 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-16 h-16 rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                  <img
                    src={form.image}
                    alt="Location Preview"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">Image Selected</div>
                  <div className="text-[11px] text-slate-400">Will be displayed on the location hub card</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForm({ ...form, image: '' })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition-colors shrink-0"
              >
                <Trash2 size={13} />
                Remove
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* File Upload Box */}
              <label className="border-2 border-dashed border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all text-center group">
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/webp, image/svg+xml"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Upload size={18} />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-emerald-600 transition-colors">
                    Click to upload location sticker
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    PNG, JPG, WebP, or SVG (Max 5MB)
                  </span>
                </div>
              </label>

              {/* Preset Stickers Quick Selector */}
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Or select a preset city sticker:
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {PRESET_STICKERS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setForm({ ...form, image: preset.path })}
                      className="group/btn flex flex-col items-center p-1.5 rounded-xl border border-slate-200/80 hover:border-emerald-500 hover:bg-emerald-50/50 bg-white transition-all cursor-pointer shadow-2xs hover:scale-105"
                      title={preset.name}
                    >
                      <div className="w-9 h-9 flex items-center justify-center p-0.5">
                        <img
                          src={preset.path}
                          alt={preset.name}
                          className="w-full h-full object-contain pointer-events-none"
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-600 group-hover/btn:text-emerald-700 truncate w-full text-center mt-1">
                        {preset.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Slide-Over Location Details Drawer */}
      {renderDrawerLoc && typeof document !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[500] flex justify-end ${drawerVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}>
          <div
            onClick={() => setDrawerLoc(null)}
            className={`fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-[380ms] ease-out ${
              drawerVisible ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <aside
            className={`relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl transform transition-transform duration-[380ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              drawerVisible ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-sm font-bold text-slate-900">Location Details</h3>
              <button
                type="button"
                onClick={() => setDrawerLoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center overflow-hidden shrink-0">
                  <LocationSticker locationName={renderDrawerLoc.name} image={renderDrawerLoc.image || renderDrawerLoc.image_url} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-900">{renderDrawerLoc.name}</h2>
                  <span className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    renderDrawerLoc.is_active !== false && renderDrawerLoc.status !== 'inactive'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {renderDrawerLoc.is_active !== false && renderDrawerLoc.status !== 'inactive' ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Location ID</span>
                  <span className="font-mono font-semibold text-slate-800">#{renderDrawerLoc.id}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Dial Code</span>
                  <span className="font-semibold text-slate-800">{renderDrawerLoc.country_code || '—'}</span>
                </div>
                <div className="pt-2 border-t border-slate-200/70">
                  <span className="block text-slate-500 mb-1">Address</span>
                  <p className="text-slate-700 leading-relaxed">{renderDrawerLoc.address || 'No address specified'}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerLoc;
                    setDrawerLoc(null);
                    openEdit(target);
                  }}
                  className="flex-1 rounded-xl bg-[#0B1730] px-3 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                >
                  Edit Location
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerLoc;
                    setDrawerLoc(null);
                    handleDelete(target.id, target.name);
                  }}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  Delete
                </button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </>
  );
}
