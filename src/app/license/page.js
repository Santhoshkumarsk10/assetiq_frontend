'use client';
import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Modal from '@/components/Modal';
import PaginationBar from '@/components/PaginationBar';
import ViewModeSwitcher from '@/components/ViewModeSwitcher';
import { LicenseListSkeleton, CardGridSkeleton } from '@/components/ListSkeleton';
import StatusBadge from '@/components/StatusBadge';
import SearchableSelect from '@/components/SearchableSelect';
import DatePicker from '@/components/DatePicker';
import { licenseApi, userApi } from '@/lib/api';
import { socket } from '@/lib/socket';
import { Search, Plus, Eye, Pencil, Trash2, KeyRound, X, Calendar, User, RefreshCw, CheckCircle, XCircle, Bell, SlidersHorizontal, MoreVertical, Copy, Download } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export default function LicensePage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  // Dynamic permission checks (driven by JWT permissions from backend)
  const permissions = user?.permissions || [];
  const canList = permissions.includes('license.list');
  const canAdd = permissions.includes('license.add');
  const canEdit = permissions.includes('license.edit');
  const canDelete = permissions.includes('license.delete');
  const canSubmitRenew = permissions.includes('license.renewal.submit');
  const canDecideRenew = permissions.includes('license.renewal.decide');
  const canNotify = permissions.includes('license.notify');

  // Derived helper flags (kept for UI branching)
  const canManage = canAdd || canEdit || canDelete;

  // State Variables
  const [licenses, setLicenses] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openDesktopMenu, setOpenDesktopMenu] = useState(null);
  const [renderDesktopMenu, setRenderDesktopMenu] = useState(null);
  const [desktopMenuVisible, setDesktopMenuVisible] = useState(false);
  const [drawerLicense, setDrawerLicense] = useState(null);
  const [renderDrawerLicense, setRenderDrawerLicense] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [viewMode, setViewMode] = useState('table');
  const [splitSelectedId, setSplitSelectedId] = useState(null);
  const [licenseStats, setLicenseStats] = useState(null);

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

  useEffect(() => {
    if (drawerLicense) {
      setRenderDrawerLicense(drawerLicense);
      const openTimer = setTimeout(() => setDrawerVisible(true), 20);
      return () => clearTimeout(openTimer);
    }
    setDrawerVisible(false);
    const closeTimer = setTimeout(() => setRenderDrawerLicense(null), 380);
    return () => clearTimeout(closeTimer);
  }, [drawerLicense]);

  useEffect(() => {
    if (openDesktopMenu) {
      setRenderDesktopMenu(openDesktopMenu);
      const openTimer = setTimeout(() => setDesktopMenuVisible(true), 16);
      return () => clearTimeout(openTimer);
    }
    setDesktopMenuVisible(false);
    const closeTimer = setTimeout(() => setRenderDesktopMenu(null), 180);
    return () => clearTimeout(closeTimer);
  }, [openDesktopMenu]);

  // Pagination & Filtering
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);
  const [activeActionMenuId, setActiveActionMenuId] = useState(null);

  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [editingLicense, setEditingLicense] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [viewingLicense, setViewingLicense] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Form state
  const [form, setForm] = useState({
    software_name: '',
    license_key: '',
    valid_from: '',
    valid_until: '',
    assigned_user_id: '',
    status: 'available',
    notes: '',
    license_type: 'validity'
  });
  const [renewalAlert, setRenewalAlert] = useState('');

  // Renewal state
  const [showRenewalModal, setShowRenewalModal] = useState(false);
  const [renewalLicense, setRenewalLicense] = useState(null);
  const [renewalForm, setRenewalForm] = useState({ proposed_valid_until: '', renewal_notes: '' });
  const [renewalRequests, setRenewalRequests] = useState([]);
  const [showRenewalListModal, setShowRenewalListModal] = useState(false);
  const [renewalDeciding, setRenewalDeciding] = useState(null); // renewal request being decided
  const [decisionForm, setDecisionForm] = useState({ response_notes: '' });
  const [renewalSaving, setRenewalSaving] = useState(false);

  // Fetch licenses
  const loadLicenses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await licenseApi.list({
        page,
        limit,
        search: search || undefined,
        status: statusFilter || undefined
      });
      setLicenses(data.licenses || []);
      setUsers(data.users || []);
      if (data.stats) setLicenseStats(data.stats);
      if (data.pagination) {
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to load software licenses.', 'error');
    }
    setLoading(false);
  }, [page, limit, search, statusFilter, showToast]);

  // Load data initially and on page/filter changes
  useEffect(() => {
    const timer = setTimeout(() => {
      loadLicenses();
    }, 0);
    return () => clearTimeout(timer);
  }, [page, search, statusFilter, loadLicenses]);

  // Real-time synchronization via WebSockets (Socket.IO)
  useEffect(() => {
    const handleLicenseChange = () => {
      setTimeout(() => {
        loadLicenses();
      }, 50);
    };

    socket.on('license_change', handleLicenseChange);
    return () => {
      socket.off('license_change', handleLicenseChange);
    };
  }, [loadLicenses]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  const openAdd = () => {
    setEditingLicense(null);
    setErrors({});
    setForm({
      software_name: '',
      license_key: '',
      valid_from: '',
      valid_until: '',
      assigned_user_id: '',
      status: 'available',
      notes: '',
      license_type: 'validity'
    });
    setRenewalAlert('30 days');
    setShowModal(true);
  };

  const openEdit = (license) => {
    setEditingLicense(license);
    setErrors({});
    setForm({
      id: license.id,
      software_name: license.software_name || '',
      license_key: license.license_key || '',
      valid_from: license.valid_from ? license.valid_from.split('T')[0] : '',
      valid_until: license.valid_until ? license.valid_until.split('T')[0] : '',
      assigned_user_id: license.assigned_user_id || '',
      status: license.status || 'available',
      notes: license.notes || '',
      license_type: license.license_type || 'validity'
    });
    setRenewalAlert(license.renewal_alert ? (license.renewal_alert.toString().includes('day') ? license.renewal_alert : `${license.renewal_alert} days`) : '30 days');
    setShowModal(true);
  };

  const openViewDetails = (license) => {
    setViewingLicense(license);
    setShowDetailsModal(true);
  };

  const validateLicenseForm = () => {
    const errs = {};
    if (!form.software_name || !form.software_name.trim()) {
      errs.software_name = 'Software Title is required.';
    } else if (form.software_name.length > 50) {
      errs.software_name = 'Software Title cannot exceed 50 characters.';
    } else if (/[^a-zA-Z0-9\s.\-+_]/.test(form.software_name)) {
      errs.software_name = 'Software Title contains invalid characters.';
    }

    if (!form.license_key || !form.license_key.trim()) {
      errs.license_key = 'License Key is required.';
    } else if (form.license_key.length > 255) {
      errs.license_key = 'License Key cannot exceed 255 characters.';
    } else if (/[^a-zA-Z0-9\-_.]/.test(form.license_key)) {
      errs.license_key = 'License Key contains invalid characters.';
    }

    if (form.valid_from && form.valid_until) {
      const fromDate = new Date(form.valid_from);
      const untilDate = new Date(form.valid_until);
      if (untilDate < fromDate) {
        errs.valid_until = 'Valid Until date cannot be earlier than Valid From date.';
      }
    }

    if (form.notes && form.notes.length > 500) {
      errs.notes = 'Remarks / Notes cannot exceed 500 characters.';
    }

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validateLicenseForm();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      showToast(Object.values(errs)[0], 'error');
      return;
    }
    setErrors({});

    setSaving(true);
    try {
      const payload = {
        ...form,
        renewal_alert: renewalAlert || '30 days'
      };
      if (editingLicense) {
        await licenseApi.edit(payload);
        showToast('License updated successfully!', 'success');
      } else {
        await licenseApi.add(payload);
        showToast('License created successfully!', 'success');
      }
      setShowModal(false);
      await loadLicenses();
    } catch (e) {
      showToast(e.data?.error || 'Failed to save software license.', 'error');
    }
    setSaving(false);
  };

  const handleDelete = async (id, name) => {
    if (!await confirm('Delete Software License', `Are you sure you want to delete the software license for "${name}"?`)) return;
    try {
      await licenseApi.delete(id);
      showToast(`License for "${name}" deleted successfully!`, 'success');
      await loadLicenses();
    } catch (e) {
      showToast(e.data?.error || 'Failed to delete software license.', 'error');
    }
  };

  const handleTriggerTest = async () => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        let perm = Notification.permission;
        if (perm === 'default') {
          perm = await Notification.requestPermission();
        }
        if (perm === 'granted') {
          try {
            const { requestForToken } = await import('@/lib/firebase');
            const token = await requestForToken();
            if (token && localStorage.getItem('last_fcm_token') !== token) {
              await userApi.updateFcmToken(token);
              localStorage.setItem('last_fcm_token', token);
            }
          } catch {}
        } else if (perm === 'denied') {
          showToast('Browser notifications are blocked. Allow Notifications in site settings to see desktop alerts.', 'warning');
        }
      }
      await licenseApi.triggerTest();
      showToast('Test notification triggered successfully! Check your email & device alerts.', 'success');
    } catch (e) {
      showToast(e.data?.error || 'Failed to trigger test notification.', 'error');
    }
  };

  // ── Renewal Handlers ──────────────────────────────────────────────────────
  const openRenewalModal = (license) => {
    setRenewalLicense(license);
    setRenewalForm({ proposed_valid_until: '', renewal_notes: '' });
    setShowRenewalModal(true);
  };

  const handleSubmitRenewal = async (e) => {
    e.preventDefault();
    setRenewalSaving(true);
    try {
      await licenseApi.submitRenewal({
        license_id: renewalLicense.id,
        proposed_valid_until: renewalForm.proposed_valid_until || undefined,
        renewal_notes: renewalForm.renewal_notes || undefined
      });
      showToast('Renewal request submitted! Admins have been notified.', 'success');
      setShowRenewalModal(false);
    } catch (e) {
      showToast(e.data?.error || 'Failed to submit renewal request.', 'error');
    }
    setRenewalSaving(false);
  };

  const loadRenewalRequests = useCallback(async () => {
    try {
      const data = await licenseApi.listRenewals({});
      setRenewalRequests(data.renewalRequests || []);
    } catch (e) {
      showToast('Failed to load renewal requests.', 'error');
    }
  }, [showToast]);

  const openRenewalList = async () => {
    await loadRenewalRequests();
    setShowRenewalListModal(true);
  };

  const handleDecision = async (renewalId, decision) => {
    setRenewalSaving(true);
    try {
      await licenseApi.decideRenewal({
        renewal_request_id: renewalId,
        decision,
        response_notes: decisionForm.response_notes || undefined
      });
      showToast(`Renewal request ${decision}!`, decision === 'approved' ? 'success' : 'error');
      setRenewalDeciding(null);
      await loadRenewalRequests();
      await loadLicenses();
    } catch (e) {
      showToast(e.data?.error || 'Failed to process decision.', 'error');
    }
    setRenewalSaving(false);
  };

  const handleNotifyUser = async (licenseId, licenseName) => {
    try {
      await licenseApi.notifyUser(licenseId);
      showToast(`User has been notified about the renewed license "${licenseName}".`, 'success');
    } catch (e) {
      showToast(e.data?.error || 'Failed to notify user.', 'error');
    }
  };

  const exportLicensesCsv = () => {
    const rows = [
      ['ID', 'Software', 'License Key', 'Type', 'Assigned To', 'Valid Until', 'Status'],
      ...licenses.map((l) => [
        l.id,
        l.software_name || '',
        l.license_key || '',
        l.license_type || 'validity',
        l.user?.name || 'Unassigned',
        l.valid_until || 'Perpetual',
        l.status || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetcare_licenses.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported assetcare_licenses.csv', 'success');
  };

  return (
    <>
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        {[
          {
            label: 'Total Licenses',
            value: licenseStats?.totalLicenses ?? (total || licenses.length),
            sub: 'All seats & keys',
            statusVal: '',
            icon: KeyRound,
          },
          {
            label: 'Available',
            value: licenseStats?.availableLicenses ?? licenses.filter((l) => l.status === 'available').length,
            sub: 'Unassigned',
            statusVal: 'available',
            icon: CheckCircle,
          },
          {
            label: 'Active',
            value: licenseStats?.activeLicenses ?? licenses.filter((l) => l.status === 'active').length,
            sub: 'In use',
            statusVal: 'active',
            icon: Bell,
          },
          {
            label: 'Expired',
            value: licenseStats?.expiredLicenses ?? licenses.filter((l) => l.status === 'expired').length,
            sub: 'Needs renewal',
            statusVal: 'expired',
            icon: XCircle,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          const isActive = statusFilter === kpi.statusVal;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => {
                setStatusFilter((prev) => (prev === kpi.statusVal ? '' : kpi.statusVal));
                setPage(1);
              }}
              className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
                isActive
                  ? 'border-emerald-400 ring-1 ring-emerald-100'
                  : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">{kpi.label}</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">
                    {Number(kpi.value || 0).toLocaleString()}
                  </p>
                  <span className="hidden sm:inline text-[11px] font-medium text-slate-400">{kpi.sub}</span>
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-600 transition group-hover:bg-[#0B1730] group-hover:text-white shrink-0">
                <Icon size={18} strokeWidth={2.2} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Page Actions */}
      <div className="flex justify-end sm:items-center gap-2.5 sm:gap-4 mb-4">
        {canAdd && (
          <button
            className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border-none bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white transition-all shrink-0 shadow-xs cursor-pointer"
            onClick={openAdd}
            title="Add License"
            aria-label="Add License"
          >
            <Plus size={18} />
          </button>
        )}
        {(canAdd || canDecideRenew) && (
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
            {canDecideRenew && (
              <button
                className="inline-flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium cursor-pointer border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors shrink-0 whitespace-nowrap"
                onClick={openRenewalList}
                title="Renewal Requests"
              >
                <RefreshCw size={15} className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline">Renewal Requests</span>
                <span className="sm:hidden">Renewals</span>
              </button>
            )}
            {canAdd && (
              <>
                <button
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium cursor-pointer border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors shrink-0 whitespace-nowrap"
                  onClick={handleTriggerTest}
                  title="Test Alert"
                >
                  <Bell size={15} className="text-slate-500 w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="hidden sm:inline">Test Alert</span>
                  <span className="sm:hidden">Test Alert</span>
                </button>
                <button
                  className="hidden sm:inline-flex group items-center justify-center h-10 px-3 hover:px-4 rounded-xl text-sm font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-all duration-300 ease-out shrink-0 whitespace-nowrap overflow-hidden shadow-xs"
                  onClick={openAdd}
                  aria-label="Add License"
                >
                  <Plus size={18} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                  <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[140px] group-hover:opacity-100 group-hover:ml-1.5">
                    Add License
                  </span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Content Box */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs w-full max-w-full flex-1 flex flex-col">
        {/* Desktop Filter Row (Search + View Switcher + Export) */}
        <div className="hidden md:flex items-center justify-between gap-2.5 mb-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 relative max-w-md min-w-[220px]">
            <div className="flex items-center gap-2 bg-slate-50/70 focus-within:bg-white border border-slate-200 focus-within:border-teal-500 rounded-xl h-9 px-3.5 transition-colors">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                placeholder="Search by software title or license key..."
                value={searchInput}
                maxLength={100}
                onChange={(e) => setSearchInput(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                className="w-full text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden bg-transparent border-none p-0"
              />
              {searchInput && (
                <button type="button" onClick={handleClearSearch} className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer">
                  <X size={15} />
                </button>
              )}
            </div>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            {statusFilter && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('');
                  setPage(1);
                }}
                className="h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer inline-flex items-center gap-1.5 capitalize shrink-0"
              >
                <span>{statusFilter}</span>
                <X size={13} />
              </button>
            )}
            <ViewModeSwitcher viewMode={viewMode} onChange={handleViewModeChange} />
            <button
              type="button"
              onClick={exportLicensesCsv}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <Download size={14} className="text-slate-500" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Mobile Filter & Search Bar */}
        <div className="block md:hidden mb-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 relative">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <Search size={16} className="text-slate-400 shrink-0" />
                <input
                  placeholder="Search licenses..."
                  value={searchInput}
                  maxLength={100}
                  onChange={(e) => setSearchInput(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearch(searchInput);
                      setPage(1);
                    }
                  }}
                  className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                />
                {searchInput && (
                  <button
                    onClick={handleClearSearch}
                    className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Single Filter Button Trigger */}
            <button
              onClick={() => setShowMobileFilterSheet(true)}
              className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border transition-all cursor-pointer shrink-0 text-xs font-semibold ${statusFilter
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              aria-label="Filter Licenses"
              title="Filter Licenses"
            >
              <SlidersHorizontal size={15} />
              <span>Filter</span>
              {statusFilter && (
                <span className="w-4 h-4 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                  1
                </span>
              )}
            </button>
          </div>

          {/* Active Filters Badges on Mobile */}
          {statusFilter && (
            <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-0.5 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                {statusFilter === 'available' ? 'Available' : statusFilter === 'active' ? 'Active' : 'Expired'}
                <X size={12} className="cursor-pointer hover:text-emerald-900" onClick={() => { setStatusFilter(''); setPage(1); }} />
              </span>
              <button
                onClick={() => {
                  setStatusFilter('');
                  setPage(1);
                }}
                className="text-[11px] text-slate-400 hover:text-rose-600 underline ml-1 cursor-pointer shrink-0 border-none bg-transparent"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* License Table & Mobile Cards */}
        {loading ? (
          viewMode === 'cards' ? <CardGridSkeleton cards={limit || 8} /> : <LicenseListSkeleton rows={limit || 10} />
        ) : licenses.length === 0 ? (
          <div className="text-center py-12 sm:py-16 px-5 text-slate-400 flex flex-col items-center justify-center">
            <KeyRound size={44} className="mb-2.5 opacity-40" />
            <p className="text-sm font-semibold text-slate-700">No software licenses found</p>
            {(search || statusFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSearchInput('');
                  setStatusFilter('');
                  setPage(1);
                }}
                className="mt-3 px-3.5 py-1.5 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-semibold cursor-pointer border-0 transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            {viewMode === 'table' && (
            <div className="hidden md:flex flex-col flex-1 overflow-x-auto -mx-3.5 sm:-mx-4">
              <table className={`w-full text-left border-collapse ${licenses.length >= 8 ? 'flex-1 h-full' : ''}`}>
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 pl-4 pr-4">{t('software')}</th>
                    <th className="py-2.5 px-4">{t('licenseKey')}</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">{t('assignedTo')}</th>
                    <th className="py-2.5 px-4">{t('validUntil')}</th>
                    <th className="py-2.5 px-4">{t('status')}</th>
                    <th className="py-2.5 px-4 text-right">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {licenses.map((license) => (
                    <tr
                      key={license.id}
                      onClick={() => setDrawerLicense(license)}
                      className="text-slate-700 text-sm hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <td className="py-2 px-4 font-semibold text-slate-900">{license.software_name}</td>
                      <td className="py-2 px-4 font-mono text-xs text-slate-500">{license.license_key.substring(0, 12)}...</td>
                      <td className="py-2 px-4">
                        <span className="capitalize font-semibold text-slate-600">{license.license_type || 'validity'}</span>
                      </td>
                      <td className="py-2 px-4">
                        {license.user ? (
                          <div className="flex items-center gap-1.5">
                            <User size={15} className="text-slate-400" />
                            <span>{license.user.name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-light italic">{t('unassigned')}</span>
                        )}
                      </td>

                      <td className="py-2 px-4 text-xs text-slate-600">
                        {license.valid_until ? (
                          <div className="flex items-center gap-1">
                            <Calendar size={13} className="text-slate-400" />
                            <span>Expires {license.valid_until}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Perpetual / Ongoing</span>
                        )}
                      </td>
                      <td className="py-2 px-4">
                        <StatusBadge status={license.status} />
                      </td>
                      <td className="py-2 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (openDesktopMenu?.license?.id === license.id) {
                              setOpenDesktopMenu(null);
                              return;
                            }
                            const rect = e.currentTarget.getBoundingClientRect();
                            const openUp = rect.bottom + 210 > window.innerHeight;
                            setOpenDesktopMenu({
                              license,
                              top: openUp ? undefined : rect.bottom + 4,
                              bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
                              right: window.innerWidth - rect.right,
                            });
                          }}
                          aria-label="License actions"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent bg-transparent text-slate-400 transition hover:border-slate-200 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        >
                          <MoreVertical size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}

            {/* Desktop Cards View */}
            {viewMode === 'cards' && (
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 py-1">
                {licenses.map((license) => (
                  <div
                    key={license.id}
                    onClick={() => setDrawerLicense(license)}
                    className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                        <KeyRound size={17} />
                      </div>
                      <StatusBadge status={license.status} />
                    </div>
                    <h4 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-[#059669] truncate">
                      {license.software_name}
                    </h4>
                    <p className="mt-1 font-mono text-[11px] text-slate-500 truncate">
                      {license.license_key}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                      <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                        <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Assigned</span>
                        <span className="truncate block font-semibold text-slate-700">
                          {license.user?.name || 'Unassigned'}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                        <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Valid Until</span>
                        <span className="truncate block font-semibold text-slate-700">
                          {license.valid_until || 'Perpetual'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                      <span className="text-[11px] font-semibold capitalize text-slate-500">
                        {license.license_type || 'validity'}
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(license)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                          aria-label="Edit license"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Desktop Split View */}
            {viewMode === 'split' && (() => {
              const activeLic = licenses.find((l) => l.id === splitSelectedId) || licenses[0];
              return (
                <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden flex-1 min-h-[420px]">
                  <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto bg-white">
                    {licenses.map((l) => {
                      const isSelected = activeLic?.id === l.id;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setSplitSelectedId(l.id)}
                          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50/70 border-l-[3px] border-l-[#059669]'
                              : 'bg-white border-l-[3px] border-l-transparent hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                            <KeyRound size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-bold text-slate-900">{l.software_name}</span>
                              <StatusBadge status={l.status} className="!text-[9.5px] !px-1.5 !py-0.5 shrink-0" />
                            </div>
                            <p className="truncate text-[11px] text-slate-500 font-mono mt-0.5">
                              {l.user?.name || 'Unassigned'} • {l.valid_until || 'Perpetual'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5 overflow-y-auto">
                    {activeLic && (
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                          <div className="flex items-center gap-3.5">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                              <KeyRound size={22} />
                            </div>
                            <div>
                              <h3 className="text-base font-bold text-slate-900">{activeLic.software_name}</h3>
                              <div className="mt-1 flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold capitalize bg-slate-100 text-slate-700">
                                  {activeLic.license_type || 'validity'}
                                </span>
                                <StatusBadge status={activeLic.status} />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(activeLic)}
                                className="rounded-xl bg-[#0B1730] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                              >
                                Edit License
                              </button>
                            )}
                            {canSubmitRenew && activeLic.status === 'expired' && (
                              <button
                                type="button"
                                onClick={() => openRenewalModal(activeLic)}
                                className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                              >
                                Renew
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">License Key</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(activeLic.license_key);
                                  showToast('License key copied', 'success');
                                }}
                                className="text-[11px] font-semibold text-[#059669] hover:underline border-none bg-transparent cursor-pointer"
                              >
                                Copy
                              </button>
                            </div>
                            <p className="mt-1 text-xs font-mono font-semibold text-slate-800 truncate">{activeLic.license_key}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned To</span>
                            <p className="mt-1 text-xs font-semibold text-slate-800">{activeLic.user?.name || 'Unassigned'}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Valid Until</span>
                            <p className="mt-1 text-xs font-semibold text-slate-800">{activeLic.valid_until || 'Perpetual / Ongoing'}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Seats</span>
                            <p className="mt-1 text-xs font-semibold text-slate-800">{activeLic.seats || '—'}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Mobile Compact Cards View */}
            <div className="block md:hidden space-y-2.5">
              {licenses.map((license) => (
                <div
                  key={license.id}
                  className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3 py-2.5 shadow-2xs flex flex-col transition-all"
                >
                  {/* 1. Top Row: Software Name + Status Badge & 3-Dot Action Menu (License Key on next line) */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-[13.5px] font-bold text-slate-900 leading-snug tracking-tight" title={license.software_name}>
                          {license.software_name}
                        </h4>
                        <StatusBadge status={license.status} className="!text-[10px] !px-1.5 !py-0.5 shrink-0" />
                      </div>
                      <div className="mt-1">
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-md font-bold font-mono tracking-tight inline-flex items-center">
                          {license.license_key ? (license.license_key.length > 20 ? `${license.license_key.substring(0, 18)}...` : license.license_key) : 'LICENSE'}
                        </span>
                      </div>
                    </div>

                    {/* 3-Dot Action Menu */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveActionMenuId(activeActionMenuId === license.id ? null : license.id)}
                        className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                        aria-label={t('actions') || 'Actions'}
                        title={t('actions') || 'Actions'}
                      >
                        <MoreVertical size={14} />
                      </button>

                      {activeActionMenuId === license.id && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setActiveActionMenuId(null)}
                          />
                          <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                            <button
                              type="button"
                              className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                              onClick={() => {
                                setActiveActionMenuId(null);
                                openViewDetails(license);
                              }}
                            >
                              <Eye size={13.5} className="text-slate-400" />
                              <span>{t('view') || 'View Details'}</span>
                            </button>

                            {canSubmitRenew && license.status === 'expired' && (
                              <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-xs font-medium text-blue-700 hover:bg-blue-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  openRenewalModal(license);
                                }}
                              >
                                <RefreshCw size={13.5} className="text-blue-600" />
                                <span>Request Renewal</span>
                              </button>
                            )}

                            {canNotify && license.status === 'active' && license.user && (
                              <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  handleNotifyUser(license.id, license.software_name);
                                }}
                              >
                                <Bell size={13.5} className="text-emerald-600" />
                                <span>Notify User</span>
                              </button>
                            )}

                            {canEdit && (
                              <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  openEdit(license);
                                }}
                              >
                                <Pencil size={13.5} className="text-slate-400" />
                                <span>{t('edit') || 'Edit'}</span>
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors border-t border-slate-100"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  handleDelete(license.id, license.software_name);
                                }}
                              >
                                <Trash2 size={13.5} className="text-rose-500" />
                                <span>{t('delete') || 'Delete'}</span>
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 2. Metadata Info Block: 2x2 Structured Grid */}
                  <div className="mt-2 pt-2 border-t border-slate-100/90 flex flex-col gap-1.5">
                    {/* Row 1: Assigned To & License Type */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                          {t('assignedTo')}
                        </span>
                        <span className="text-[11.5px] truncate block leading-tight">
                          {license.user?.name ? (
                            <span className="text-slate-800 font-semibold">{license.user.name}</span>
                          ) : (
                            <span className="text-slate-400 italic font-normal">{t('unassigned')}</span>
                          )}
                        </span>
                      </div>
                      <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                          Type
                        </span>
                        <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight capitalize">
                          {license.license_type || 'Validity'}
                        </span>
                      </div>
                    </div>

                    {/* Row 2: Valid Until & Renewal Alert */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                          {t('validUntil')}
                        </span>
                        <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                          {license.valid_until || 'Perpetual'}
                        </span>
                      </div>
                      <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                          Renewal Alert
                        </span>
                        <span className="font-semibold text-amber-700 text-[11.5px] truncate block leading-tight">
                          {license.renewal_alert ? (license.renewal_alert.toString().includes('day') ? license.renewal_alert : `${license.renewal_alert} days`) : '30 days'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination Controls */}
        <PaginationBar
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(val) => { setLimit(val); setPage(1); }}
          limitOptions={viewMode === 'cards' ? [4, 8, 12, 16] : [5, 10, 15, 20]}
          itemLabel="licenses"
          className="mt-auto"
        />
      </div>

      {/* Mobile Filter Bottom Sheet */}
      {showMobileFilterSheet && (
        <Modal
          isOpen={showMobileFilterSheet}
          onClose={() => setShowMobileFilterSheet(false)}
          title="Filter Software Licenses"
          footer={
            <>
              <button
                type="button"
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                onClick={() => {
                  setStatusFilter('');
                  setSearchInput('');
                  setSearch('');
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
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Search</label>
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <Search size={16} className="text-slate-400 shrink-0" />
                <input
                  placeholder="Search by title or key..."
                  value={searchInput}
                  maxLength={100}
                  onChange={(e) => setSearchInput(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                  className="w-full text-xs text-slate-800 outline-none bg-transparent"
                />
                {searchInput && (
                  <button type="button" onClick={() => setSearchInput('')} className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer">
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">License Status</label>
              <SearchableSelect
                options={[
                  { value: "", label: "All Status" },
                  { value: "available", label: "Available" },
                  { value: "active", label: "Active" },
                  { value: "expired", label: "Expired" }
                ]}
                value={statusFilter}
                onChange={val => setStatusFilter(val)}
              />
            </div>
          </div>
        </Modal>
      )}

      {/* Add / Edit Software License Modal */}
      {showModal && (
        <Modal
          isOpen={showModal}
          title={editingLicense ? 'Edit Software License' : 'Add Software License'}
          onClose={() => setShowModal(false)}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Software Title *</label>
              <input
                placeholder="e.g. Adobe Photoshop CC, Microsoft Office 365"
                value={form.software_name}
                maxLength={50}
                onChange={(e) => {
                  setForm({ ...form, software_name: e.target.value.replace(/[^a-zA-Z0-9\s.\-+_]/g, '') });
                  if (errors.software_name) setErrors(prev => ({ ...prev, software_name: '' }));
                }}
                className={`w-full text-sm border rounded-xl px-4 py-2.5 outline-hidden focus:ring-1 text-slate-800 ${errors.software_name ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                required
              />
              {errors.software_name && <p className="text-xs text-rose-500 mt-1">{errors.software_name}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">License Key / Activation Key *</label>
              <input
                placeholder="e.g. AAAA-BBBB-CCCC-DDDD"
                value={form.license_key}
                maxLength={255}
                onChange={(e) => {
                  setForm({ ...form, license_key: e.target.value.replace(/[^a-zA-Z0-9\-_.]/g, '') });
                  if (errors.license_key) setErrors(prev => ({ ...prev, license_key: '' }));
                }}
                className={`w-full text-sm border rounded-xl px-4 py-2.5 outline-hidden focus:ring-1 text-slate-800 font-mono ${errors.license_key ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                required
              />
              {errors.license_key && <p className="text-xs text-rose-500 mt-1">{errors.license_key}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">License Type</label>
              <div className="flex gap-4 p-1.5 bg-slate-50 rounded-xl border border-slate-100">
                <label className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-700 cursor-pointer py-1.5 rounded-lg hover:bg-white transition-all">
                  <input
                    type="radio"
                    name="license_type"
                    value="validity"
                    checked={form.license_type === 'validity'}
                    onChange={() => setForm({ ...form, license_type: 'validity' })}
                    className="accent-emerald-600"
                  />
                  Validity
                </label>
                <label className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-700 cursor-pointer py-1.5 rounded-lg hover:bg-white transition-all">
                  <input
                    type="radio"
                    name="license_type"
                    value="subscription"
                    checked={form.license_type === 'subscription'}
                    onChange={() => setForm({ ...form, license_type: 'subscription' })}
                    className="accent-emerald-600"
                  />
                  Subscription
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Valid From</label>
                <DatePicker
                  value={form.valid_from}
                  onChange={(dateStr) => {
                    setForm({ ...form, valid_from: dateStr });
                    if (errors.valid_until) setErrors(prev => ({ ...prev, valid_until: '' }));
                  }}
                  placeholder="Select Start Date"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Valid Until</label>
                <DatePicker
                  value={form.valid_until}
                  onChange={(dateStr) => {
                    setForm({ ...form, valid_until: dateStr });
                    if (errors.valid_until) setErrors(prev => ({ ...prev, valid_until: '' }));
                  }}
                  placeholder="Select End Date"
                />
                {errors.valid_until && <p className="text-xs text-rose-500 mt-1">{errors.valid_until}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Assign User</label>
              <SearchableSelect
                options={[
                  { value: "", label: "-- Unassigned --" },
                  ...users.map(u => ({ value: u.id, label: `${u.name} (${u.email})` }))
                ]}
                value={form.assigned_user_id}
                placeholder="-- Unassigned --"
                onChange={val => setForm({ ...form, assigned_user_id: val })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Status</label>
                <SearchableSelect
                  options={[
                    { value: "available", label: "Available" },
                    { value: "active", label: "Active" },
                    { value: "expired", label: "Expired" }
                  ]}
                  value={form.status}
                  onChange={val => setForm({ ...form, status: val })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Renewal Alert</label>
                <SearchableSelect
                  options={[
                    { value: "15 days", label: "15 days" },
                    { value: "30 days", label: "30 days" },
                    { value: "45 days", label: "45 days" }
                  ]}
                  value={renewalAlert}
                  placeholder="Select renewal alert..."
                  onChange={val => setRenewalAlert(val)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Remarks / Notes</label>
              <textarea
                placeholder="Add any additional details or licensing terms..."
                value={form.notes}
                maxLength={500}
                onChange={(e) => {
                  setForm({ ...form, notes: e.target.value });
                  if (errors.notes) setErrors(prev => ({ ...prev, notes: '' }));
                }}
                rows={3}
                className={`w-full text-sm border rounded-xl px-4 py-2.5 outline-hidden focus:ring-1 text-slate-800 ${errors.notes ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
              />
              {errors.notes && <p className="text-xs text-rose-500 mt-1">{errors.notes}</p>}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                className="px-5 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => setShowModal(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 border-none bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save License'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* View Details Modal */}
      {showDetailsModal && viewingLicense && (
        <Modal
          isOpen={showDetailsModal}
          title="Software License Details"
          onClose={() => setShowDetailsModal(false)}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{viewingLicense.software_name}</h3>
                <p className="text-sm text-slate-500 mt-0.5">Software entitlement mapping</p>
              </div>
              <StatusBadge status={viewingLicense.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">License key</span>
                <span className="block mt-1 font-mono text-sm text-slate-800 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 select-all">{viewingLicense.license_key}</span>
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">License Type</span>
                <span className="block mt-2 text-sm font-semibold text-slate-800 capitalize">{viewingLicense.license_type || 'Validity'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Duration / Validity</span>
                <span className="block mt-2 text-sm text-slate-800">
                  {viewingLicense.valid_from ? `${viewingLicense.valid_from} to ` : ''}
                  {viewingLicense.valid_until ? viewingLicense.valid_until : 'Perpetual (No Expiration)'}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Renewal Alert</span>
                <span className="block mt-2 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200/60 px-2.5 py-1 rounded-lg w-fit">
                  🔔 {viewingLicense.renewal_alert || '30 days'} before expiry
                </span>
              </div>
            </div>

            <div className="pt-2">
              <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Assigned User</span>
              <span className="block mt-2 text-sm text-slate-800">
                {viewingLicense.user ? `${viewingLicense.user.name} (${viewingLicense.user.email})` : <span className="text-slate-400 italic">None</span>}
              </span>
            </div>

            {viewingLicense.notes && (
              <div className="pt-2">
                <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Notes / Licensing Terms</span>
                <p className="mt-2 text-sm text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-100 whitespace-pre-wrap">{viewingLicense.notes}</p>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                className="px-5 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => setShowDetailsModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
      {/* ── Submit Renewal Request Modal (IT Admin) ─────────────────────────── */}
      {showRenewalModal && renewalLicense && (
        <Modal isOpen={showRenewalModal} title={`Request Renewal: ${renewalLicense.software_name}`} onClose={() => setShowRenewalModal(false)}>
          <form onSubmit={handleSubmitRenewal} className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-sm text-rose-700">
              ⚠️ This license expired on <strong>{renewalLicense.valid_until}</strong>. Submit a renewal request for Admin approval.
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Proposed New Valid Until</label>
              <DatePicker
                value={renewalForm.proposed_valid_until}
                onChange={dateStr => setRenewalForm({ ...renewalForm, proposed_valid_until: dateStr })}
                placeholder="Select Proposed End Date"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Renewal Notes</label>
              <textarea
                placeholder="Reason for renewal, vendor details, cost info..."
                value={renewalForm.renewal_notes}
                onChange={e => setRenewalForm({ ...renewalForm, renewal_notes: e.target.value })}
                rows={3}
                className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 text-slate-800"
              />
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={() => setShowRenewalModal(false)} className="px-5 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button type="submit" disabled={renewalSaving} className="px-5 py-2.5 border-none bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium cursor-pointer">
                {renewalSaving ? 'Submitting...' : 'Submit Renewal Request'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Renewal Requests List + Decision Modal (Admin) ───────────────────── */}
      {showRenewalListModal && (
        <Modal isOpen={showRenewalListModal} title="License Renewal Requests" onClose={() => { setShowRenewalListModal(false); setRenewalDeciding(null); }}>
          <div className="space-y-3 max-h-[520px] overflow-y-auto">
            {renewalRequests.length === 0 ? (
              <div className="text-center py-10 text-slate-400">
                <RefreshCw size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No renewal requests found.</p>
              </div>
            ) : renewalRequests.map((rr) => (
              <div key={rr.id} className="border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">{rr.license?.software_name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Requested by {rr.requester?.name} • {new Date(rr.createdAt || rr.created_at).toLocaleDateString()}</p>
                    {rr.proposed_valid_until && <p className="text-xs text-slate-600 mt-1">Proposed validity: <strong>{rr.proposed_valid_until}</strong></p>}
                    {rr.renewal_notes && <p className="text-xs text-slate-500 italic mt-1">&ldquo;{rr.renewal_notes}&rdquo;</p>}
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-full flex-shrink-0 ${rr.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                      rr.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                        'bg-rose-100 text-rose-700'
                    }`}>{rr.status.toUpperCase()}</span>
                </div>

                {/* Decision panel for Admin */}
                {canDecideRenew && rr.status === 'pending' && (
                  renewalDeciding?.id === rr.id ? (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <textarea
                        placeholder="Response notes (optional)..."
                        value={decisionForm.response_notes}
                        onChange={e => setDecisionForm({ response_notes: e.target.value })}
                        rows={2}
                        className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 outline-none text-slate-800"
                      />
                      <div className="flex gap-2">
                        <button onClick={() => handleDecision(rr.id, 'approved')} disabled={renewalSaving} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold border-none cursor-pointer">
                          <CheckCircle size={14} /> {renewalSaving ? 'Processing...' : 'Approve'}
                        </button>
                        <button onClick={() => handleDecision(rr.id, 'rejected')} disabled={renewalSaving} className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold border-none cursor-pointer">
                          <XCircle size={14} /> Reject
                        </button>
                        <button onClick={() => setRenewalDeciding(null)} className="px-4 py-2 border border-slate-200 rounded-lg text-xs text-slate-600 cursor-pointer bg-transparent">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-100">
                      <button
                        onClick={() => { setRenewalDeciding(rr); setDecisionForm({ response_notes: '' }); }}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer border-none bg-transparent"
                      >
                        Review &amp; Decide →
                      </button>
                    </div>
                  )
                )}

                {rr.status !== 'pending' && rr.response_notes && (
                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">Response: <em>{rr.response_notes}</em></p>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button onClick={() => setShowRenewalListModal(false)} className="px-5 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">Close</button>
          </div>
        </Modal>
      )}

      {/* Desktop 3-Dot Action Menu Portal */}
      {renderDesktopMenu?.license && typeof document !== 'undefined' && createPortal(
        <div
          className={`fixed inset-0 z-[500] ${desktopMenuVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
          onClick={() => setOpenDesktopMenu(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              top: renderDesktopMenu.top !== undefined ? `${renderDesktopMenu.top}px` : undefined,
              bottom: renderDesktopMenu.bottom !== undefined ? `${renderDesktopMenu.bottom}px` : undefined,
              right: `${renderDesktopMenu.right}px`,
            }}
            className={`fixed z-[501] w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl origin-top-right transform transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              desktopMenuVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-1'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                const target = renderDesktopMenu.license;
                setOpenDesktopMenu(null);
                setDrawerLicense(target);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
            >
              <Eye size={13} className="text-slate-400" />
              View Details
            </button>
            {canSubmitRenew && renderDesktopMenu.license.status === 'expired' && (
              <button
                type="button"
                onClick={() => {
                  const target = renderDesktopMenu.license;
                  setOpenDesktopMenu(null);
                  openRenewalModal(target);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-blue-600 hover:bg-blue-50 border-none bg-transparent cursor-pointer"
              >
                <RefreshCw size={13} className="text-blue-500" />
                Submit Renewal
              </button>
            )}
            {canNotify && renderDesktopMenu.license.status === 'active' && renderDesktopMenu.license.user && (
              <button
                type="button"
                onClick={() => {
                  const target = renderDesktopMenu.license;
                  setOpenDesktopMenu(null);
                  handleNotifyUser(target.id, target.software_name);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 border-none bg-transparent cursor-pointer"
              >
                <Bell size={13} className="text-emerald-500" />
                Notify User
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const target = renderDesktopMenu.license;
                  setOpenDesktopMenu(null);
                  openEdit(target);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
              >
                <Pencil size={13} className="text-slate-400" />
                Edit License
              </button>
            )}
            {canDelete && (
              <>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDesktopMenu.license;
                    setOpenDesktopMenu(null);
                    handleDelete(target.id, target.software_name);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 border-none bg-transparent cursor-pointer"
                >
                  <Trash2 size={13} className="text-rose-500" />
                  Delete
                </button>
              </>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Slide-Over License Details Drawer */}
      {renderDrawerLicense && typeof document !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[500] flex justify-end ${drawerVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}>
          <div
            onClick={() => setDrawerLicense(null)}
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
              <h3 className="text-sm font-bold text-slate-900">License Details</h3>
              <button
                type="button"
                onClick={() => setDrawerLicense(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/80">
                  <KeyRound size={22} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-900">{renderDrawerLicense.software_name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded text-xs font-semibold capitalize bg-slate-100 text-slate-700">
                      {renderDrawerLicense.license_type || 'validity'}
                    </span>
                    <StatusBadge status={renderDrawerLicense.status} />
                  </div>
                </div>
              </div>

              {/* License Key & Details Card */}
              <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">License Key</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(renderDrawerLicense.license_key);
                      showToast('License key copied', 'success');
                    }}
                    className="flex items-center gap-1.5 font-mono font-semibold text-slate-800 hover:text-emerald-600 border-none bg-transparent p-0 cursor-pointer max-w-[230px]"
                  >
                    <span className="truncate">{renderDrawerLicense.license_key}</span>
                    <Copy size={12} className="shrink-0 text-slate-400" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Assigned To</span>
                  <span className="font-semibold text-slate-800">
                    {renderDrawerLicense.user ? renderDrawerLicense.user.name : 'Unassigned'}
                  </span>
                </div>
                {renderDrawerLicense.user?.email && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Assignee Email</span>
                    <span className="font-medium text-slate-700 truncate max-w-[220px]">{renderDrawerLicense.user.email}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Valid Until</span>
                  <span className="font-semibold text-slate-800">
                    {renderDrawerLicense.valid_until || 'Perpetual / Ongoing'}
                  </span>
                </div>
                {renderDrawerLicense.seats && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Seats</span>
                    <span className="font-semibold text-slate-800">{renderDrawerLicense.seats}</span>
                  </div>
                )}
                {renderDrawerLicense.notes && (
                  <div className="pt-2 border-t border-slate-200/70">
                    <span className="block text-slate-500 mb-1">Notes</span>
                    <p className="text-slate-700 leading-relaxed">{renderDrawerLicense.notes}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerLicense;
                    setDrawerLicense(null);
                    openEdit(target);
                  }}
                  className="flex-1 rounded-xl bg-[#0B1730] px-3 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                >
                  Edit License
                </button>
              )}
              {canSubmitRenew && renderDrawerLicense.status === 'expired' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerLicense;
                    setDrawerLicense(null);
                    openRenewalModal(target);
                  }}
                  className="flex-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  Submit Renewal
                </button>
              )}
              {canNotify && renderDrawerLicense.status === 'active' && renderDrawerLicense.user && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerLicense;
                    setDrawerLicense(null);
                    handleNotifyUser(target.id, target.software_name);
                  }}
                  className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  Notify Assigned User
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerLicense;
                    setDrawerLicense(null);
                    handleDelete(target.id, target.software_name);
                  }}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  Delete License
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
