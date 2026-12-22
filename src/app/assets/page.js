'use client';
import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Modal from '@/components/Modal';
import PaginationBar from '@/components/PaginationBar';
import SmoothTabs from '@/components/SmoothTabs';
import ViewModeSwitcher from '@/components/ViewModeSwitcher';
import { AssetsListSkeleton, CardGridSkeleton, TableSkeleton } from '@/components/ListSkeleton';
import StatusBadge from '@/components/StatusBadge';
import SearchableSelect from '@/components/SearchableSelect';
import { assetApi } from '@/lib/api';
import { socket } from '@/lib/socket';
import { Search, Plus, Eye, Pencil, Trash2, Package, Upload, UserPlus, UserMinus, X, SlidersHorizontal, RotateCcw, MoreVertical, Download, Copy } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';

export default function AssetsPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { user } = useAuth();
  const permissions = user?.permissions || [];
  const canAdd = permissions.includes('asset.add');
  const canEdit = permissions.includes('asset.edit');
  const canDelete = permissions.includes('asset.delete');
  const canImport = permissions.includes('asset.import');
  const canAllocate = permissions.includes('asset.allocate');
  const canReturn = permissions.includes('asset.return');
  const userRole = user?.role || user?.role_name;
  const isLocAdmin = userRole === 'Location Admin';
  const isItOrGlobalAdmin = userRole === 'Admin' || userRole === 'Super Admin' || userRole === 'IT Admin';
  const [assets, setAssets] = useState([]);
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [viewMode, setViewMode] = useState('table');
  const [splitSelectedId, setSplitSelectedId] = useState(null);
  const [assetStats, setAssetStats] = useState(null);
  const [drawerAsset, setDrawerAsset] = useState(null);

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
  const [renderDrawerAsset, setRenderDrawerAsset] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  useEffect(() => {
    if (drawerAsset) {
      setRenderDrawerAsset(drawerAsset);
      const openTimer = setTimeout(() => setDrawerVisible(true), 20);
      return () => clearTimeout(openTimer);
    }
    setDrawerVisible(false);
    const closeTimer = setTimeout(() => setRenderDrawerAsset(null), 380);
    return () => clearTimeout(closeTimer);
  }, [drawerAsset]);

  const exportAssetsCsv = () => {
    const rows = [
      ['Asset Tag', 'Name', 'Brand', 'Category', 'Location', 'Allocated To', 'Status'],
      ...assets.map((a) => [
        a.asset_tag || '',
        a.name || '',
        a.brand || '',
        a.type || '',
        a.location?.name || '',
        a.allocated_user_name || 'Unassigned',
        a.status || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetcare_assets.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported assetcare_assets.csv', 'success');
  };
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  // New allocation & detail states
  const [users, setUsers] = useState([]);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [allocatingAsset, setAllocatingAsset] = useState(null);
  const [viewingAsset, setViewingAsset] = useState(null);
  const [allocateForm, setAllocateForm] = useState({ user_id: '', notes: '' });
  const [allocating, setAllocating] = useState(false);
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);
  const [activeActionMenuId, setActiveActionMenuId] = useState(null);

  useEffect(() => {
    if (showMobileFilterSheet || (showDetailsModal && viewingAsset)) {
      lockScroll();
      return () => {
        unlockScroll();
      };
    }
  }, [showMobileFilterSheet, showDetailsModal, viewingAsset]);

  // Excel Import States
  const [showImportModal, setShowImportModal] = useState(false);
  const [importLocationId, setImportLocationId] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);

  // Pagination states
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Asset Requests states
  const [activeTab, setActiveTab] = useState('inventory');
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestForm, setRequestForm] = useState({ asset_name: '', asset_type: 'Laptop', custom_type: '', quantity: 1, notes: '' });
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completeForm, setCompleteForm] = useState({ request_id: '', asset_tag: '', brand: '', serial_number: '', mac_address: '', specification: '', warranty: '1 Year', remarks: '' });
  const [selectedRequest, setSelectedRequest] = useState(null);

  const loadRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const data = await assetApi.requestList({});
      setRequests(data.requests || []);
    } catch (e) {
      console.error('Failed to load requests:', e);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  const handleRaiseRequest = async () => {
    const finalAssetType = requestForm.asset_type === 'Other' ? requestForm.custom_type : requestForm.asset_type;
    if (!requestForm.asset_name || !finalAssetType || !finalAssetType.trim()) {
      showToast('Asset Name and Type are required', 'error');
      return;
    }
    try {
      await assetApi.requestAdd({
        ...requestForm,
        asset_type: finalAssetType.trim()
      });
      showToast('Asset request raised successfully', 'success');
      setShowRequestModal(false);
      setRequestForm({ asset_name: '', asset_type: 'Laptop', custom_type: '', quantity: 1, notes: '' });
      await loadRequests();
    } catch (e) {
      showToast(e.data?.error || 'Failed to raise request', 'error');
    }
  };

  const handlePurchaseRequest = async (id) => {
    const confirmed = await confirm(
      'Mark as Purchased',
      'Are you sure this asset has been purchased? This will update the request status to purchased.',
      {
        confirmText: 'Yes, Purchased',
        cancelText: 'Cancel',
        type: 'info'
      }
    );
    if (!confirmed) return;
    try {
      await assetApi.requestPurchase(id);
      showToast('Request status updated to purchased', 'success');
      await loadRequests();
    } catch (e) {
      showToast(e.data?.error || 'Failed to update request', 'error');
    }
  };

  const openCompleteModal = (req) => {
    setSelectedRequest(req);
    setCompleteForm({
      request_id: req.id,
      asset_tag: '',
      brand: req.brand || '',
      serial_number: '',
      mac_address: '',
      specification: req.notes || '',
      warranty: '3 Years',
      remarks: ''
    });
    setShowCompleteModal(true);
  };

  const handleCompleteRequest = async () => {
    if (!completeForm.asset_tag) {
      showToast('Asset Code/Tag is required', 'error');
      return;
    }
    try {
      await assetApi.requestComplete(completeForm);
      showToast('Asset added to inventory and allocated successfully!', 'success');
      setShowCompleteModal(false);
      await loadRequests();
      await loadAssets();
    } catch (e) {
      showToast(e.data?.error || 'Failed to complete request', 'error');
    }
  };

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await assetApi.list({
        page,
        limit,
        search,
        status: statusFilter || undefined,
        type: typeFilter || undefined
      });
      setAssets(data.assets || []);
      setLocations(data.locations || []);
      setUsers(data.users || []);
      if (data.stats) setAssetStats(data.stats);
      if (data.pagination) {
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [page, limit, search, statusFilter, typeFilter]);

  // Fetch suggestions based on searchInput
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchInput.trim()) {
        setSuggestions([]);
        return;
      }
      try {
        const data = await assetApi.list({
          page: 1,
          limit: 10,
          search: searchInput,
          status: statusFilter || undefined,
          type: typeFilter || undefined
        });
        const results = [];
        const seen = new Set();
        (data.assets || []).forEach(a => {
          if (a.name && a.name.toLowerCase().includes(searchInput.toLowerCase()) && !seen.has(`name:${a.name}`)) {
            seen.add(`name:${a.name}`);
            results.push({ type: 'name', value: a.name, label: a.name });
          }
          if (a.asset_tag && a.asset_tag.toLowerCase().includes(searchInput.toLowerCase()) && !seen.has(`tag:${a.asset_tag}`)) {
            seen.add(`tag:${a.asset_tag}`);
            results.push({ type: 'asset tag', value: a.asset_tag, label: a.asset_tag });
          }
        });
        setSuggestions(results);
      } catch (e) {
        console.error(e);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [searchInput, statusFilter, typeFilter]);

  const handleSearchInputChange = (val) => {
    setSearchInput(val);
    if (val === '') {
      setSearch('');
      setPage(1);
    }
  };

  // Load only the active tab's data when tab, pagination, or filter states change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'inventory') {
        loadAssets();
      } else if (activeTab === 'requests') {
        loadRequests();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [activeTab, page, limit, search, statusFilter, typeFilter, loadAssets, loadRequests]);

  // Real-time synchronization via WebSockets (Socket.IO)
  useEffect(() => {
    const handleAssetChange = () => {
      setTimeout(() => {
        if (activeTab === 'inventory') {
          loadAssets();
        } else if (activeTab === 'requests') {
          loadRequests();
        }
      }, 50);
    };

    socket.on('asset_request_change', handleAssetChange);
    socket.on('onboarding_change', handleAssetChange);

    return () => {
      socket.off('asset_request_change', handleAssetChange);
      socket.off('onboarding_change', handleAssetChange);
    };
  }, [loadAssets, loadRequests]);

  const filtered = assets;

  const types = ['Laptop', 'Mobile', 'Desktop', 'Accessories', 'Monitor', 'Mobile Device', 'Other'];

  const downloadSampleCSV = () => {
    const headers = 'Location,Asset Code,Asset Name,Asset Type,Brand,Specification,Serial Number,MAC Address,Warranty,Status,Remarks,Assigned\n';
    const sampleRows = [
      'Headquarters (Chennai),,MacBook Pro 16,Laptop,Apple,M2 Max 16GB 512GB,C02F1234Q05D,00:1A:2B:3C:4D:5E,3 Years,available,New Developer Laptop,John Doe',
      'Tech Hub (Bangalore),,ThinkPad T14,Laptop,Lenovo,Gen 3 16GB 256GB,PF345678,00:1A:2B:3C:4D:5F,1 Year,available,Standard Office Laptop,Jane Smith',
      'Innovation Center (Delhi),DEL-9999,UltraSharp Monitor,Monitor,Dell,U2723QE 4K,,3 Years,available,Dual Monitor Setup,Available',
    ].join('\n');

    const blob = new Blob([headers + sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'assetiq_sample_import.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const STANDARD_ASSET_TYPES = ["Laptop", "Mobile", "Desktop", "Accessories", "Monitor", "Mobile Device"];

  const openAdd = () => {
    setEditingAsset(null);
    setForm({ asset_tag: '', name: '', brand: '', type: '', custom_type: '', serial_number: '', location_id: '', status: 'available', mac_address: '', specification: '', warranty: '', remarks: '' });
    setShowModal(true);
  };

  const openEdit = (asset) => {
    setEditingAsset(asset);
    const isStandard = STANDARD_ASSET_TYPES.includes(asset.type);
    setForm({
      id: asset.id,
      asset_tag: asset.asset_tag,
      name: asset.name,
      brand: asset.brand || '',
      type: isStandard ? asset.type || '' : 'Other',
      custom_type: isStandard ? '' : asset.type || '',
      serial_number: asset.serial_number || '',
      status: asset.status,
      location_id: asset.location_id || '',
      mac_address: asset.mac_address || '',
      specification: asset.specification || '',
      warranty: asset.warranty || '',
      remarks: asset.remarks || ''
    });
    setShowModal(true);
  };

  const handleLocationChange = async (locId) => {
    setForm(prev => ({ ...prev, location_id: locId }));
    if (!editingAsset && locId) {
      try {
        const res = await assetApi.nextCode(locId);
        if (res && res.next_code) {
          setForm(prev => ({ ...prev, asset_tag: res.next_code }));
        }
      } catch (e) {
        console.error('Failed to generate next asset code:', e);
      }
    }
  };

  const handleSave = async () => {
    if (form.asset_tag && /[^a-zA-Z0-9\s-]/.test(form.asset_tag)) {
      showToast('Asset Tag cannot contain special characters (only letters, numbers, spaces, and hyphens are allowed).', 'error');
      return;
    }
    if (!form.name || form.name.trim() === '') {
      showToast('Asset Name is required.', 'error');
      return;
    }
    const finalAssetType = form.type === 'Other' ? form.custom_type : form.type;
    if (!finalAssetType || finalAssetType.trim() === '') {
      showToast('Asset Type is required.', 'error');
      return;
    }
    if (form.mac_address && /[^a-zA-Z0-9\s:-]/.test(form.mac_address)) {
      showToast('MAC Address format is invalid (letters, numbers, colons, and hyphens only).', 'error');
      return;
    }

    setSaving(true);
    try {
      const finalAssetType = form.type === 'Other' ? form.custom_type : form.type;
      const payload = {
        ...form,
        type: finalAssetType ? finalAssetType.trim() : form.type
      };
      if (editingAsset) {
        await assetApi.update(editingAsset.id, payload);
        showToast('Asset updated successfully', 'success');
      } else {
        await assetApi.add(payload);
        showToast('Asset added successfully', 'success');
      }
      setShowModal(false);
      await loadAssets();
    } catch (e) { showToast(e.data?.error || 'Failed to save', 'error'); }
    setSaving(false);
  };

  const handleDelete = async (id, tag) => {
    if (!await confirm('Delete Asset', `Are you sure you want to delete asset "${tag}"?`)) return;
    try {
      await assetApi.delete(id);
      showToast(`Asset "${tag}" deleted successfully!`, 'success');
      await loadAssets();
    } catch (e) { showToast(e.data?.error || 'Failed to delete', 'error'); }
  };

  const openAllocate = (asset) => {
    setAllocatingAsset(asset);
    setAllocateForm({ user_id: '', notes: '' });
    setShowAllocateModal(true);
  };

  const handleAllocateSubmit = async () => {
    if (!allocateForm.user_id) {
      showToast('Please select a user to allocate the asset.', 'error');
      return;
    }
    setAllocating(true);
    try {
      await assetApi.allocate({
        asset_id: allocatingAsset.id,
        user_id: allocateForm.user_id,
        notes: allocateForm.notes
      });
      showToast('Asset allocated successfully!', 'success');
      setShowAllocateModal(false);
      await loadAssets();
    } catch (e) {
      showToast(e.data?.error || 'Failed to allocate asset.', 'error');
    }
    setAllocating(false);
  };

  const handleReturnAsset = async (asset) => {
    const activeAlloc = asset.allocations && asset.allocations[0];
    const allocationId = activeAlloc ? activeAlloc.id : null;
    if (!allocationId) {
      showToast('No active allocation record found for this asset.', 'error');
      return;
    }
    if (!await confirm('Return Asset', `Are you sure you want to return asset "${asset.asset_tag}" (${asset.name}) to available inventory?`)) return;
    try {
      await assetApi.returnAsset(allocationId);
      showToast(`Asset "${asset.asset_tag}" returned successfully!`, 'success');
      await loadAssets();
    } catch (e) {
      showToast(e.data?.error || 'Failed to return asset.', 'error');
    }
  };

  const openViewDetails = (asset) => {
    setViewingAsset(asset);
    setShowDetailsModal(true);
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
      showToast('Please select an Excel file first.', 'error');
      return;
    }
    if (!importLocationId) {
      showToast('Please select a target location.', 'error');
      return;
    }

    setImporting(true);
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        try {
          const arrayBuffer = evt.target.result;
          const bytes = new Uint8Array(arrayBuffer);
          let binary = '';
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          const base64Data = window.btoa(binary);

          const res = await assetApi.importAssets({
            fileData: base64Data,
            locationId: importLocationId
          });

          showToast(
            `Import completed successfully! Assets created: ${res.createdCount}, updated: ${res.updatedCount}`,
            'success'
          );

          setShowImportModal(false);
          setImportFile(null);
          setImportLocationId('');
          await loadAssets();
        } catch (err) {
          console.error(err);
          showToast(err.data?.error || 'Failed to import assets.', 'error');
        } finally {
          setImporting(false);
        }
      };

      reader.onerror = () => {
        showToast('Failed to read the file.', 'error');
        setImporting(false);
      };

      reader.readAsArrayBuffer(importFile);
    } catch (err) {
      console.error(err);
      showToast('An error occurred while uploading the file.', 'error');
      setImporting(false);
    }
  };

  return (
    <>
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        {[
          {
            label: 'Total Assets',
            value: assetStats?.totalAssets ?? (total || assets.length),
            sub: `${locations.length} locations`,
            statusVal: '',
            color: 'blue',
            icon: Package,
          },
          {
            label: 'Available',
            value: assetStats?.availableAssets ?? assets.filter((a) => a.status === 'available').length,
            sub: 'Ready to assign',
            statusVal: 'available',
            color: 'emerald',
            icon: Upload,
          },
          {
            label: 'In Use',
            value: assetStats?.allocatedAssets ?? assets.filter((a) => a.status === 'allocated').length,
            sub: 'Allocated',
            statusVal: 'allocated',
            color: 'violet',
            icon: UserPlus,
          },
          {
            label: 'Under Repair',
            value: assetStats?.maintenanceAssets ?? assets.filter((a) => a.status === 'maintenance').length,
            sub: 'Maintenance',
            statusVal: 'maintenance',
            color: 'amber',
            icon: RotateCcw,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          const isActive = statusFilter === kpi.statusVal && activeTab === 'inventory';
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => {
                setActiveTab('inventory');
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

      <SmoothTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        className="mb-3"
        tabs={[
          { id: 'inventory', label: 'All Inventory' },
          { id: 'requests', label: 'Asset Requests' },
        ]}
        rightContent={
          activeTab === 'inventory' ? (
            <>
              <ViewModeSwitcher viewMode={viewMode} onChange={handleViewModeChange} />
              <button
                type="button"
                onClick={exportAssetsCsv}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 sm:h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shrink-0 whitespace-nowrap shadow-2xs"
              >
                <Download size={14} className="text-slate-500" />
                Export CSV
              </button>
              {canImport && (
                <button
                  className="inline-flex items-center gap-1 sm:gap-1.5 h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-medium cursor-pointer border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shrink-0 whitespace-nowrap shadow-2xs"
                  onClick={() => setShowImportModal(true)}
                  title="Import Excel"
                >
                  <Upload size={16} className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] shrink-0" />
                  <span className="hidden sm:inline">Import Excel</span>
                  <span className="sm:hidden">Import</span>
                </button>
              )}
              {canAdd && (
                <button
                  className="group inline-flex items-center justify-center h-9 sm:h-10 px-2.5 sm:px-3 hover:px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-all duration-300 ease-out shrink-0 whitespace-nowrap overflow-hidden shadow-xs"
                  onClick={openAdd}
                  aria-label="Add Asset"
                >
                  <Plus size={18} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                  <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[140px] group-hover:opacity-100 group-hover:ml-1.5">
                    Add Asset
                  </span>
                </button>
              )}
            </>
          ) : (
            isLocAdmin && (
              <button
                className="group inline-flex items-center justify-center h-9 sm:h-10 px-2.5 sm:px-3 hover:px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-all duration-300 ease-out shrink-0 whitespace-nowrap overflow-hidden shadow-xs"
                onClick={() => setShowRequestModal(true)}
                aria-label="Raise Request"
              >
                <Plus size={18} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[150px] group-hover:opacity-100 group-hover:ml-1.5">
                  Raise Request
                </span>
              </button>
            )
          )
        }
      />

      {activeTab === 'inventory' ? (
        <div key="inventory" className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs w-full max-w-full flex-1 flex flex-col animate-tab-in">
          {/* Desktop Filter Row (Search & Dropdowns) */}
          <div className="hidden md:flex items-center justify-between gap-2.5 mb-3">
            {statusFilter && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('');
                  setPage(1);
                }}
                className="h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer inline-flex items-center gap-1.5 capitalize shrink-0"
              >
                <span>{statusFilter === 'allocated' ? 'In Use' : statusFilter === 'maintenance' ? 'Under Repair' : statusFilter}</span>
                <X size={13} />
              </button>
            )}
            <div className="flex items-center gap-2.5 flex-1 justify-between">
              <div className="flex-1 max-w-[320px] relative">
                <div className="flex items-center gap-2 bg-slate-50/70 focus-within:bg-white border border-slate-200 focus-within:border-teal-500 rounded-xl h-9 px-3.5 transition-colors">
                  <Search size={16} className="text-slate-400 shrink-0" />
                  <input
                    placeholder="Search by asset name or ID..."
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
                      onClick={() => {
                        handleSearchInputChange('');
                      }}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto py-1">
                    {suggestions.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSearchInput(item.value);
                          setSearch(item.value);
                          setPage(1);
                          setShowSuggestions(false);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-slate-50 transition-colors flex flex-col gap-0.5 border-none bg-transparent cursor-pointer"
                      >
                        <span className="text-[10px] text-emerald-600 font-bold tracking-wider uppercase">{item.type}</span>
                        <span className="text-sm text-slate-700 font-medium">{item.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <SearchableSelect
                options={[
                  { value: "", label: "All Categories" },
                  ...types.map(t => ({ value: t, label: t }))
                ]}
                value={typeFilter}
                onChange={val => { setTypeFilter(val); setPage(1); }}
                className="w-[155px]"
              />
            </div>
          </div>

          {/* Mobile Filter & Search Bar */}
          <div className="block md:hidden mb-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <Search size={16} className="text-slate-400 shrink-0" />
                  <input
                    placeholder="Search assets..."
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
                      className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-52 overflow-y-auto py-1">
                    {suggestions.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSearchInput(item.value);
                          setSearch(item.value);
                          setPage(1);
                          setShowSuggestions(false);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-50 transition-colors flex flex-col gap-0.5 border-none bg-transparent cursor-pointer"
                      >
                        <span className="text-[10px] text-emerald-600 font-bold tracking-wider uppercase">{item.type}</span>
                        <span className="text-xs text-slate-700 font-medium">{item.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Single Filter Button Trigger */}
              <button
                onClick={() => setShowMobileFilterSheet(true)}
                className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border transition-all cursor-pointer shrink-0 text-xs font-semibold ${(statusFilter || typeFilter || (limit && limit !== 10))
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                aria-label="Filter Assets"
                title="Filter Assets"
              >
                <SlidersHorizontal size={15} />
                <span>Filter</span>
                {(statusFilter || typeFilter || (limit && limit !== 10)) && (
                  <span className="w-4 h-4 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                    {(statusFilter ? 1 : 0) + (typeFilter ? 1 : 0) + (limit && limit !== 10 ? 1 : 0)}
                  </span>
                )}
              </button>
            </div>

            {/* Active Filters Badges on Mobile */}
            {(statusFilter || typeFilter) && (
              <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-0.5 text-xs">
                {typeFilter && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                    {typeFilter}
                    <X size={12} className="cursor-pointer hover:text-emerald-900" onClick={() => { setTypeFilter(''); setPage(1); }} />
                  </span>
                )}
                {statusFilter && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                    {statusFilter === 'available' ? 'Available' : statusFilter === 'allocated' ? 'In Use' : 'Under Repair'}
                    <X size={12} className="cursor-pointer hover:text-emerald-900" onClick={() => { setStatusFilter(''); setPage(1); }} />
                  </span>
                )}
                <button
                  onClick={() => {
                    setTypeFilter('');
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

          {loading ? (
            viewMode === 'cards' ? <CardGridSkeleton cards={limit || 8} /> : <AssetsListSkeleton rows={limit || 10} />
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 sm:py-16 px-5 text-slate-400 flex flex-col items-center justify-center">
              <Package size={44} className="mb-2.5 opacity-40" />
              <p className="text-sm font-semibold text-slate-700">No assets found</p>
              {(search || statusFilter || typeFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSearchInput('');
                    setStatusFilter('');
                    setTypeFilter('');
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
                <table className={`w-full border-collapse ${filtered.length >= 8 ? 'flex-1 h-full' : ''}`}>
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/60">
                      <th className="text-left pl-4 pr-4 py-2.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{t('id')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('name')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('brand')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('category')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('location')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('allocatedTo')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('status')}</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr key={a.id} onClick={() => setDrawerAsset(a)} className="hover:bg-slate-50 border-b border-slate-100 cursor-pointer transition-colors">
                        <td className="px-4 py-2 text-sm text-emerald-600 font-semibold text-xs align-middle">{a.asset_tag}</td>
                        <td className="px-4 py-2 text-sm text-slate-800 align-middle">{a.name}</td>
                        <td className="px-4 py-2 text-sm text-slate-600 align-middle">{a.brand || '—'}</td>
                        <td className="px-4 py-2 text-sm text-slate-600 align-middle">{t(a.type) || '—'}</td>
                        <td className="px-4 py-2 text-sm text-slate-600 align-middle">{a.location?.name || '—'}</td>
                        <td className="px-4 py-2 text-sm text-slate-600 align-middle font-medium">
                          {a.allocated_user_name ? (
                            <span className="text-slate-800 font-semibold">{a.allocated_user_name}</span>
                          ) : (
                            <span className="text-slate-400 italic">{t('unassigned')}</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-sm align-middle"><StatusBadge status={a.status} /></td>
                        <td className="px-4 py-2 text-sm align-middle" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-0.5">
                            <button className="w-[34px] h-[34px] p-0 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors" title={t('view')} onClick={() => setDrawerAsset(a)}><Eye size={16} /></button>
                            {canEdit && (
                              <button className="w-[34px] h-[34px] p-0 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors" title={t('edit')} onClick={() => openEdit(a)}><Pencil size={16} /></button>
                            )}
                            {canAllocate && a.status === 'available' && (
                              <button className="w-[34px] h-[34px] p-0 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 transition-colors" title={t('allocate')} onClick={() => openAllocate(a)}><UserPlus size={16} /></button>
                            )}
                            {canReturn && a.status === 'allocated' && (
                              <button className="w-[34px] h-[34px] p-0 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-amber-600 hover:bg-amber-50 hover:text-amber-700 transition-colors" title={t('return')} onClick={() => handleReturnAsset(a)}><UserMinus size={16} /></button>
                            )}
                            {canDelete && (
                              <button className="w-[34px] h-[34px] p-0 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-400 hover:bg-slate-100 hover:text-rose-600 transition-colors" title={t('delete')} onClick={() => handleDelete(a.id, a.asset_tag)}><Trash2 size={16} /></button>
                            )}
                          </div>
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
                  {filtered.map((a) => (
                    <div
                      key={a.id}
                      onClick={() => setDrawerAsset(a)}
                      className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10.5px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-md">
                          {a.asset_tag}
                        </span>
                        <StatusBadge status={a.status} />
                      </div>
                      <h4 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-[#059669] truncate">
                        {a.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {a.brand || '—'} • {t(a.type) || '—'}
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                          <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Location</span>
                          <span className="truncate block font-semibold text-slate-700">{a.location?.name || '—'}</span>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                          <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Assigned</span>
                          <span className="truncate block font-semibold text-slate-700">{a.allocated_user_name || 'Unassigned'}</span>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {canAllocate && a.status === 'available' && (
                          <button
                            type="button"
                            onClick={() => openAllocate(a)}
                            className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            Allocate
                          </button>
                        )}
                        {canReturn && a.status === 'allocated' && (
                          <button
                            type="button"
                            onClick={() => handleReturnAsset(a)}
                            className="flex-1 rounded-lg border border-amber-200 bg-amber-50 py-1.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer"
                          >
                            Return
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                            aria-label="Edit asset"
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
                const activeAsset = filtered.find((a) => a.id === splitSelectedId) || filtered[0];
                return (
                  <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden flex-1 min-h-[420px]">
                    <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto bg-white">
                      {filtered.map((a) => {
                        const isSelected = activeAsset?.id === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => setSplitSelectedId(a.id)}
                            className={`flex w-full items-center gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-50/70 border-l-[3px] border-l-[#059669]'
                                : 'bg-white border-l-[3px] border-l-transparent hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                              <Package size={16} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-bold text-slate-900">{a.name}</span>
                                <StatusBadge status={a.status} className="!text-[9.5px] !px-1.5 !py-0.5 shrink-0" />
                              </div>
                              <p className="truncate text-[11px] text-slate-500 font-mono mt-0.5">
                                {a.asset_tag} • {a.location?.name || '—'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5 overflow-y-auto">
                      {activeAsset && (
                        <div className="flex flex-col gap-4">
                          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                            <div className="flex items-center gap-3.5">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                                <Package size={22} />
                              </div>
                              <div>
                                <h3 className="text-base font-bold text-slate-900">{activeAsset.name}</h3>
                                <div className="mt-1 flex items-center gap-2">
                                  <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                    {activeAsset.asset_tag}
                                  </span>
                                  <StatusBadge status={activeAsset.status} />
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(activeAsset)}
                                  className="rounded-xl bg-[#0B1730] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                                >
                                  Edit Asset
                                </button>
                              )}
                              {canAllocate && activeAsset.status === 'available' && (
                                <button
                                  type="button"
                                  onClick={() => openAllocate(activeAsset)}
                                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                >
                                  Allocate
                                </button>
                              )}
                              {canReturn && activeAsset.status === 'allocated' && (
                                <button
                                  type="button"
                                  onClick={() => handleReturnAsset(activeAsset)}
                                  className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer"
                                >
                                  Return
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Brand / Category</span>
                              <p className="mt-1 text-xs font-semibold text-slate-800">{activeAsset.brand || '—'} • {t(activeAsset.type) || '—'}</p>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Location</span>
                              <p className="mt-1 text-xs font-semibold text-slate-800">{activeAsset.location?.name || '—'}</p>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Allocated To</span>
                              <p className="mt-1 text-xs font-semibold text-slate-800">{activeAsset.allocated_user_name || 'Unassigned'}</p>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Serial Number</span>
                              <p className="mt-1 text-xs font-mono font-semibold text-slate-800">{activeAsset.serial_number || '—'}</p>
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
                {filtered.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3 py-2.5 shadow-2xs flex flex-col transition-all"
                  >
                    {/* 1. Top Row: Asset Name + In Use Status Badge & 3-Dot Action Menu (Asset Code on next line) */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-[13.5px] font-bold text-slate-900 leading-snug tracking-tight" title={a.name}>
                            {a.name}
                          </h4>
                          <StatusBadge status={a.status} className="!text-[10px] !px-1.5 !py-0.5 shrink-0" />
                        </div>
                        <div className="mt-1">
                          <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-md font-bold font-mono tracking-tight inline-flex items-center">
                            {a.asset_tag}
                          </span>
                        </div>
                      </div>

                      {/* 3-Dot Action Menu */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveActionMenuId(activeActionMenuId === a.id ? null : a.id)}
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                          aria-label={t('actions') || 'Actions'}
                          title={t('actions') || 'Actions'}
                        >
                          <MoreVertical size={14} />
                        </button>

                        {activeActionMenuId === a.id && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setActiveActionMenuId(null)}
                            />
                            <div className="absolute right-0 top-full mt-1.5 w-40 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                              <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  openViewDetails(a);
                                }}
                              >
                                <Eye size={13.5} className="text-slate-400" />
                                <span>{t('view') || 'View Details'}</span>
                              </button>

                              {canEdit && (
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    openEdit(a);
                                  }}
                                >
                                  <Pencil size={13.5} className="text-slate-400" />
                                  <span>{t('edit') || 'Edit'}</span>
                                </button>
                              )}

                              {canAllocate && a.status === 'available' && (
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    openAllocate(a);
                                  }}
                                >
                                  <UserPlus size={13.5} className="text-emerald-600" />
                                  <span>{t('allocate') || 'Allocate'}</span>
                                </button>
                              )}

                              {canReturn && a.status === 'allocated' && (
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    handleReturnAsset(a);
                                  }}
                                >
                                  <UserMinus size={13.5} className="text-amber-600" />
                                  <span>{t('return') || 'Return'}</span>
                                </button>
                              )}

                              {canDelete && (
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors border-t border-slate-100"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    handleDelete(a.id, a.asset_tag);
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
                      {/* Row 1: Brand & Category */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                            {t('brand')}
                          </span>
                          <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                            {a.brand || '—'}
                          </span>
                        </div>
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                            {t('category')}
                          </span>
                          <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                            {t(a.type) || '—'}
                          </span>
                        </div>
                      </div>

                      {/* Row 2: Location & Allocated To */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                            {t('location')}
                          </span>
                          <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                            {a.location?.name || '—'}
                          </span>
                        </div>
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                            {t('allocatedTo')}
                          </span>
                          <span className="text-[11.5px] truncate block leading-tight">
                            {a.allocated_user_name ? (
                              <span className="text-slate-800 font-semibold">{a.allocated_user_name}</span>
                            ) : (
                              <span className="text-slate-400 italic font-normal">{t('unassigned')}</span>
                            )}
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
            itemLabel="assets"
            className="mt-auto"
          />
        </div>
      ) : (
        <div key="requests" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs animate-tab-in">
          {loadingRequests ? (
            <TableSkeleton rows={5} cols={5} />
          ) : requests.length === 0 ? (
            <div className="text-center py-15 px-5 text-slate-400 flex flex-col items-center justify-center">
              <Package size={48} className="mb-3 opacity-40" />
              <p className="text-sm">No asset requests found</p>
              {isLocAdmin && (
                <button
                  onClick={() => setShowRequestModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                >
                  Raise First Request
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('id')}</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('requestedAsset')}</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('category')}</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('location')}</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('requestedBy')}</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('status')}</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('remarks')}</th>
                      {isItOrGlobalAdmin && (
                        <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('actions')}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map(req => (
                      <tr key={req.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-3.5 text-sm font-semibold text-slate-800 font-mono">#{req.id}</td>
                        <td className="px-4 py-3.5 text-sm text-slate-700 font-semibold">{req.asset_name}</td>
                        <td className="px-4 py-3.5 text-sm text-slate-500">{t(req.asset_type)}</td>
                        <td className="px-4 py-3.5 text-sm text-slate-500">{req.location?.name || '—'}</td>
                        <td className="px-4 py-3.5 text-sm text-slate-700">
                          {req.requester?.name || '—'}{' '}
                          <span className="text-[10px] text-slate-400 block font-normal font-sans">({req.requester?.email})</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border ${req.status === 'completed' ? 'bg-emerald-100 text-emerald-700 border-emerald-250' :
                            req.status === 'purchased' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                              'bg-amber-100 text-amber-800 border-amber-200'
                            }`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {t(req.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[200px] truncate" title={req.notes || ''}>{req.notes || '—'}</td>
                        {isItOrGlobalAdmin && (
                          <td className="px-4 py-3.5 text-sm">
                            <div className="flex gap-2">
                              {req.status === 'pending' && (
                                <button
                                  onClick={() => handlePurchaseRequest(req.id)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border-none bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                                >
                                  {t('markPurchased')}
                                </button>
                              )}
                              {req.status === 'purchased' && (
                                <button
                                  onClick={() => openCompleteModal(req)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                                >
                                  {t('addAndAllocate')}
                                </button>
                              )}
                              {req.status === 'completed' && (
                                <span className="text-xs text-slate-400 italic font-medium">{t('noActionRequired')}</span>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards View */}
              <div className="block md:hidden space-y-4">
                {requests.map(req => (
                  <div key={req.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col gap-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs text-slate-400 font-semibold font-mono">#{req.id}</span>
                        <h4 className="text-sm font-bold text-slate-800 mt-0.5">{req.asset_name}</h4>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border ${req.status === 'completed' ? 'bg-emerald-100 text-emerald-700 border-emerald-250' :
                        req.status === 'purchased' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                          'bg-amber-100 text-amber-800 border-amber-200'
                        }`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {t(req.status)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 border-t border-b border-slate-100 py-2">
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold uppercase">{t('category')}</span>
                        <span className="font-semibold text-slate-700">{t(req.asset_type)}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold uppercase">{t('location')}</span>
                        <span className="font-semibold text-slate-700">{req.location?.name || '—'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="block text-[10px] text-slate-400 font-bold uppercase">{t('requestedBy')}</span>
                        <span className="font-semibold text-slate-700 block">
                          {req.requester?.name || '—'}{' '}
                          <span className="text-[10px] text-slate-400 font-normal font-sans">({req.requester?.email})</span>
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="block text-[10px] text-slate-400 font-bold uppercase">{t('remarks')}</span>
                        <span className="font-semibold text-slate-700 block whitespace-pre-wrap">{req.notes || '—'}</span>
                      </div>
                    </div>

                    {isItOrGlobalAdmin && (
                      <div className="flex justify-end gap-1.5 pt-1">
                        {req.status === 'pending' && (
                          <button
                            onClick={() => handlePurchaseRequest(req.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border-none bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                          >
                            {t('markPurchased')}
                          </button>
                        )}
                        {req.status === 'purchased' && (
                          <button
                            onClick={() => openCompleteModal(req)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                          >
                            {t('addAndAllocate')}
                          </button>
                        )}
                        {req.status === 'completed' && (
                          <span className="text-xs text-slate-400 italic font-medium">{t('noActionRequired')}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingAsset ? 'Edit Asset' : 'Add Asset'}
        footer={<>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => setShowModal(false)}>Cancel</button>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        </>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Location *</label>
            <SearchableSelect
              options={locations.map(l => ({ value: l.id, label: l.name }))}
              value={form.location_id || ''}
              placeholder="Select Location"
              onChange={val => handleLocationChange(val)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Code (Auto-generated) *</label>
            <input
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.asset_tag || ''}
              maxLength={50}
              onChange={(e) => setForm({ ...form, asset_tag: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '') })}
              placeholder="Select location or enter code"
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Name *</label>
            <input
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.name || ''}
              maxLength={50}
              onChange={(e) => setForm({ ...form, name: e.target.value.replace(/[^a-zA-Z0-9\s.\-_]/g, '') })}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Type *</label>
            <SearchableSelect
              options={[
                { value: "Laptop", label: "Laptop" },
                { value: "Mobile", label: "Mobile" },
                { value: "Desktop", label: "Desktop" },
                { value: "Accessories", label: "Accessories" },
                { value: "Monitor", label: "Monitor" },
                { value: "Mobile Device", label: "Mobile Device" },
                { value: "Other", label: "Other" }
              ]}
              value={form.type || ''}
              placeholder="Select Type"
              onChange={val => setForm({ ...form, type: val })}
            />
            {form.type === 'Other' && (
              <div className="mt-2">
                <input
                  type="text"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                  placeholder="Specify custom asset type..."
                  value={form.custom_type || ''}
                  maxLength={50}
                  onChange={e => setForm({ ...form, custom_type: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') })}
                  required
                />
              </div>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Brand</label>
            <input
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.brand || ''}
              maxLength={50}
              onChange={(e) => setForm({ ...form, brand: e.target.value.replace(/[^a-zA-Z0-9\s-]/g, '') })}
              placeholder="e.g. Apple, Dell, Lenovo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Serial Number</label>
            <input
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.serial_number || ''}
              maxLength={100}
              onChange={(e) => setForm({ ...form, serial_number: e.target.value.replace(/[^a-zA-Z0-9\s\-_/.]/g, '') })}
              placeholder="e.g. SN-123456"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">MAC Address</label>
            <input
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.mac_address || ''}
              maxLength={50}
              onChange={(e) => setForm({ ...form, mac_address: e.target.value.replace(/[^a-zA-Z0-9:-]/g, '') })}
              placeholder="e.g. 00:1A:2B:3C:4D:5E"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Warranty</label>
            <input
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.warranty || ''}
              maxLength={50}
              onChange={(e) => setForm({ ...form, warranty: e.target.value.replace(/[^a-zA-Z0-9\s-]/g, '') })}
              placeholder="e.g. 1 Year, 3 Years"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Status</label>
            <SearchableSelect
              options={[
                { value: "available", label: "Available" },
                { value: "allocated", label: "Allocated" },
                { value: "maintenance", label: "Maintenance" },
                { value: "retired", label: "Retired" }
              ]}
              value={form.status || 'available'}
              onChange={val => setForm({ ...form, status: val })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Remarks</label>
            <textarea
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
              value={form.remarks || ''}
              maxLength={500}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              rows={2}
              placeholder="Optional remarks..."
            />
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Specification</label>
          <textarea
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
            value={form.specification || ''}
            maxLength={500}
            onChange={(e) => setForm({ ...form, specification: e.target.value })}
            rows={2}
            placeholder="e.g. 16GB RAM, 512GB SSD, Intel i7"
          />
        </div>
      </Modal>

      <Modal isOpen={showImportModal} onClose={() => { setShowImportModal(false); setImportFile(null); }} title="Import Assets from Excel"
        footer={<>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => { setShowImportModal(false); setImportFile(null); }}>Cancel</button>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors" onClick={handleImportSubmit} disabled={importing}>{importing ? 'Importing...' : 'Import'}</button>
        </>}>
        <div className="mb-4 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <span className="block text-xs font-semibold text-slate-700 mb-1">Import Template Guide</span>
          <span className="block text-xs text-slate-500 mb-2.5">Use our predefined format with columns: Location, Asset Code, Asset Name, Asset Type, Brand, Specification, Serial Number, MAC Address, Warranty, Status, Remarks, Assigned.</span>
          <button
            type="button"
            onClick={downloadSampleCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            Download Sample CSV
          </button>
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Target Location *</label>
          <SearchableSelect
            options={locations.map(l => ({ value: l.id, label: l.name }))}
            value={importLocationId}
            placeholder="Select Location"
            onChange={val => setImportLocationId(val)}
          />
          <p className="block text-xs text-slate-400 mt-1">
            All imported assets will be registered under this selected location.
          </p>
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Excel File (.xlsx, .xls) *</label>
          <input type="file" accept=".xlsx, .xls" className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors" onChange={(e) => setImportFile(e.target.files[0])} required />
        </div>
      </Modal>

      {/* Allocate Asset Modal */}
      <Modal isOpen={showAllocateModal} onClose={() => setShowAllocateModal(false)} title={`Allocate Asset: ${allocatingAsset?.asset_tag}`}
        footer={<>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => setShowAllocateModal(false)}>Cancel</button>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors" onClick={handleAllocateSubmit} disabled={allocating}>{allocating ? 'Allocating...' : 'Allocate'}</button>
        </>}>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Detail</label>
          <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-700 border border-slate-200">
            <span className="font-semibold text-emerald-600">{allocatingAsset?.asset_tag}</span> - {allocatingAsset?.name} ({allocatingAsset?.type})
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Employee / User *</label>
          <SearchableSelect
            options={users.map(u => ({ value: u.id, label: `${u.name} (${u.email})` }))}
            value={allocateForm.user_id}
            placeholder="Select Employee"
            onChange={val => setAllocateForm({ ...allocateForm, user_id: val })}
          />
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Allocation Notes</label>
          <textarea className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors" value={allocateForm.notes} onChange={(e) => setAllocateForm({ ...allocateForm, notes: e.target.value })} rows={3} placeholder="Add optional instructions, accessories provided, etc..." />
        </div>
      </Modal>

      {/* Mobile Filter Bottom Sheet */}
      {showMobileFilterSheet && (
        <div className="fixed inset-0 z-[500] md:hidden" onClick={() => setShowMobileFilterSheet(false)}>
          {/* Backdrop */}
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-sheet-fade-in" />

          {/* Bottom Sheet Drawer */}
          <div
            className="fixed inset-x-0 bottom-0 max-h-[85vh] bg-white rounded-t-3xl shadow-2xl z-[501] flex flex-col animate-sheet-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-3 shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between px-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={18} className="text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Filter & Sort Assets</h3>
                {(statusFilter || typeFilter || (limit && limit !== 10)) && (
                  <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-full">
                    {(statusFilter ? 1 : 0) + (typeFilter ? 1 : 0) + (limit && limit !== 10 ? 1 : 0)} active
                  </span>
                )}
              </div>
              <button
                onClick={() => setShowMobileFilterSheet(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center cursor-pointer border-none"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Search input */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Search Query</label>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  <Search size={16} className="text-slate-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Search by asset name, tag, or brand..."
                    value={searchInput}
                    maxLength={100}
                    onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                    className="w-full bg-transparent border-none outline-none text-sm text-slate-800 placeholder-slate-400"
                  />
                  {searchInput && (
                    <button
                      onClick={() => handleSearchInputChange('')}
                      className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Category</label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Categories" },
                    ...types.map(t => ({ value: t, label: t }))
                  ]}
                  value={typeFilter}
                  onChange={val => { setTypeFilter(val); setPage(1); }}
                  className="w-full"
                />
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Asset Status</label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Status" },
                    { value: "available", label: "Available" },
                    { value: "allocated", label: "In Use" },
                    { value: "maintenance", label: "Under Repair" }
                  ]}
                  value={statusFilter}
                  onChange={val => { setStatusFilter(val); setPage(1); }}
                  className="w-full"
                />
              </div>

              {/* Limit */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Assets Per Page</label>
                <SearchableSelect
                  options={[
                    { value: 5, label: "5 per page" },
                    { value: 10, label: "10 per page" },
                    { value: 20, label: "20 per page" },
                    { value: 50, label: "50 per page" }
                  ]}
                  value={limit}
                  onChange={val => { setLimit(val); setPage(1); }}
                  className="w-full"
                />
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="p-4 border-t border-slate-100 flex gap-3 bg-white shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSearchInput('');
                  setTypeFilter('');
                  setStatusFilter('');
                  setLimit(10);
                  setPage(1);
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw size={14} /> Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearch(searchInput);
                  setPage(1);
                  setShowMobileFilterSheet(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-xs"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Asset Details Modal */}
      <div className="hidden md:block">
        <Modal isOpen={showDetailsModal} onClose={() => setShowDetailsModal(false)} title="Asset Details"
          footer={<>
            <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => setShowDetailsModal(false)}>Close</button>
          </>}>
          <div className="space-y-4">
            <div className="flex justify-between items-start pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-800">{viewingAsset?.name}</h3>
                  <StatusBadge status={viewingAsset?.status} />
                </div>
                <p className="text-xs text-slate-400 mt-1">Tag: <span className="font-semibold text-emerald-600">{viewingAsset?.asset_tag}</span></p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-sm">
              <div>
                <span className="block text-xs font-medium text-slate-400">Category</span>
                <span className="text-slate-700 font-medium">{viewingAsset?.type || '—'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-slate-400">Brand / Manufacturer</span>
                <span className="text-slate-700 font-medium">{viewingAsset?.brand || '—'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-slate-400">Serial Number</span>
                <span className="text-slate-700 font-mono text-xs">{viewingAsset?.serial_number || '—'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-slate-400">MAC Address</span>
                <span className="text-slate-700 font-mono text-xs">{viewingAsset?.mac_address || '—'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-slate-400">Location</span>
                <span className="text-slate-700 font-medium">{viewingAsset?.location?.name || '—'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-slate-400">Warranty</span>
                <span className="text-slate-700 font-medium">{viewingAsset?.warranty || '—'}</span>
              </div>
            </div>

            <div className="pt-2">
              <span className="block text-xs font-medium text-slate-400 mb-1">Specifications</span>
              <div className="bg-slate-50 border border-slate-150 rounded-lg p-2.5 text-xs text-slate-700 font-mono whitespace-pre-wrap">
                {viewingAsset?.specification || 'No specifications provided.'}
              </div>
            </div>

            {viewingAsset?.status === 'allocated' && (
              <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
                <span className="block text-xs font-semibold text-blue-800 mb-1">Current Assignment</span>
                <div className="text-xs text-blue-700 space-y-1">
                  <p><strong>Assigned To:</strong> {viewingAsset?.allocated_user_name}</p>
                  {viewingAsset?.allocations && viewingAsset.allocations[0] && (
                    <>
                      <p><strong>Assigned On:</strong> {new Date(viewingAsset.allocations[0].createdAt || viewingAsset.allocations[0].created_at || viewingAsset.allocations[0].allocated_at).toLocaleDateString()}</p>
                      {viewingAsset.allocations[0].notes && <p><strong>Notes:</strong> {viewingAsset.allocations[0].notes}</p>}
                    </>
                  )}
                </div>
              </div>
            )}

            {viewingAsset?.remarks && (
              <div className="pt-2">
                <span className="block text-xs font-medium text-slate-400 mb-1">Remarks</span>
                <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-150 italic">{viewingAsset.remarks}</p>
              </div>
            )}
          </div>
        </Modal>
      </div>

      {/* Mobile Asset Details Bottom Sheet */}
      {showDetailsModal && viewingAsset && (
        <div className="fixed inset-0 z-[500] md:hidden" onClick={() => setShowDetailsModal(false)}>
          {/* Backdrop */}
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-sheet-fade-in" />

          {/* Bottom Sheet Drawer */}
          <div
            className="fixed inset-x-0 bottom-0 max-h-[88vh] bg-white rounded-t-3xl shadow-2xl z-[501] flex flex-col animate-sheet-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-3 shrink-0" />

            {/* Header */}
            <div className="flex justify-between items-start px-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="min-w-0 flex-1 pr-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{viewingAsset.name}</h3>
                  <StatusBadge status={viewingAsset.status} />
                </div>
                <div className="mt-1">
                  <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded font-bold font-mono tracking-tight inline-block">
                    {viewingAsset.asset_tag}
                  </span>
                </div>
              </div>
              <div className="flex items-center shrink-0">
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center cursor-pointer border-none"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Metadata 2x3 Grid */}
              <div className="grid grid-cols-2 gap-x-3.5 gap-y-2.5 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/70 text-xs">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Category</span>
                  <span className="text-slate-800 font-semibold">{viewingAsset.type || '—'}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Brand</span>
                  <span className="text-slate-800 font-semibold">{viewingAsset.brand || '—'}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Serial Number</span>
                  <span className="text-slate-800 font-mono font-medium truncate block">{viewingAsset.serial_number || '—'}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">MAC Address</span>
                  <span className="text-slate-800 font-mono font-medium truncate block">{viewingAsset.mac_address || '—'}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Location</span>
                  <span className="text-slate-800 font-semibold truncate block">{viewingAsset.location?.name || '—'}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Warranty</span>
                  <span className="text-slate-800 font-semibold">{viewingAsset.warranty || '—'}</span>
                </div>
              </div>

              {/* Specifications */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">Specifications</span>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs text-slate-700 font-mono whitespace-pre-wrap">
                  {viewingAsset.specification || 'No specifications provided.'}
                </div>
              </div>

              {/* Current Assignment */}
              {viewingAsset.status === 'allocated' && (
                <div className="p-3.5 bg-blue-50/80 border border-blue-100 rounded-xl">
                  <span className="block text-xs font-bold text-blue-900 mb-1.5">Current Assignment</span>
                  <div className="text-xs text-blue-800 space-y-1">
                    <p><strong>Assigned To:</strong> {viewingAsset.allocated_user_name}</p>
                    {viewingAsset.allocations && viewingAsset.allocations[0] && (
                      <>
                        <p><strong>Assigned On:</strong> {new Date(viewingAsset.allocations[0].createdAt || viewingAsset.allocations[0].created_at || viewingAsset.allocations[0].allocated_at).toLocaleDateString()}</p>
                        {viewingAsset.allocations[0].notes && <p><strong>Notes:</strong> {viewingAsset.allocations[0].notes}</p>}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Remarks */}
              {viewingAsset.remarks && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">Remarks</span>
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/80 italic">{viewingAsset.remarks}</p>
                </div>
              )}
            </div>

            {/* Footer Quick Actions */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-white shrink-0">
              {canEdit && (
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    openEdit(viewingAsset);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-semibold text-xs hover:bg-slate-100 cursor-pointer"
                >
                  <Pencil size={14} /> Edit
                </button>
              )}
              {canAllocate && viewingAsset.status === 'available' && (
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    openAllocate(viewingAsset);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 cursor-pointer shadow-xs"
                >
                  <UserPlus size={14} /> Allocate
                </button>
              )}
              {canReturn && viewingAsset.status === 'allocated' && (
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleReturnAsset(viewingAsset);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white font-semibold text-xs hover:bg-amber-700 cursor-pointer shadow-xs"
                >
                  <UserMinus size={14} /> Return
                </button>
              )}
              <button
                onClick={() => setShowDetailsModal(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-semibold text-xs hover:bg-slate-100 text-center cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Raise Asset Request Modal */}
      <Modal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        title="Raise Hardware Asset Request"
        footer={<>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => setShowRequestModal(false)}>Cancel</button>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors" onClick={handleRaiseRequest}>Submit Request</button>
        </>}
      >
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Name *</label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
            placeholder="e.g. ThinkPad T14, MacBook Pro"
            value={requestForm.asset_name}
            maxLength={50}
            onChange={(e) => setRequestForm({ ...requestForm, asset_name: e.target.value.replace(/[^a-zA-Z0-9\s.\-_]/g, '') })}
            required
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Type *</label>
            <SearchableSelect
              options={[
                { value: "Laptop", label: "Laptop" },
                { value: "Mobile", label: "Mobile" },
                { value: "Desktop", label: "Desktop" },
                { value: "Accessories", label: "Accessories" },
                { value: "Monitor", label: "Monitor" },
                { value: "Other", label: "Other" }
              ]}
              value={requestForm.asset_type}
              onChange={val => setRequestForm({ ...requestForm, asset_type: val })}
            />
            {requestForm.asset_type === 'Other' && (
              <div className="mt-2">
                <input
                  type="text"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                  placeholder="Specify custom asset type..."
                  value={requestForm.custom_type || ''}
                  maxLength={50}
                  onChange={e => setRequestForm({ ...requestForm, custom_type: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') })}
                  required
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Quantity</label>
            <input
              type="number"
              min={1}
              max={999}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 transition-colors"
              value={requestForm.quantity}
              onChange={(e) => setRequestForm({ ...requestForm, quantity: Math.max(1, Math.min(999, parseInt(e.target.value) || 1)) })}
            />
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Reason / Notes</label>
          <textarea
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors h-24 resize-none"
            placeholder="Please specify the reason for request..."
            value={requestForm.notes}
            maxLength={500}
            onChange={(e) => setRequestForm({ ...requestForm, notes: e.target.value })}
          />
        </div>
      </Modal>

      {/* Complete Request and Allocate Modal */}
      {selectedRequest && (
        <Modal
          isOpen={showCompleteModal}
          onClose={() => setShowCompleteModal(false)}
          title="Add Purchased Asset to Inventory & Allocate"
          footer={<>
            <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => setShowCompleteModal(false)}>Cancel</button>
            <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors" onClick={handleCompleteRequest}>Complete Allocation</button>
          </>}
        >
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4 text-xs space-y-1">
            <div><strong>Request Detail:</strong> {selectedRequest.asset_name} ({selectedRequest.asset_type})</div>
            <div><strong>Requested By:</strong> {selectedRequest.requester?.name} ({selectedRequest.requester?.email})</div>
            <div><strong>Target Location:</strong> {selectedRequest.location?.name}</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Code / Tag *</label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                placeholder="e.g. AST-10023"
                value={completeForm.asset_tag}
                maxLength={50}
                onChange={(e) => setCompleteForm({ ...completeForm, asset_tag: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '') })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Brand</label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                placeholder="e.g. Apple, Dell"
                value={completeForm.brand}
                maxLength={50}
                onChange={(e) => setCompleteForm({ ...completeForm, brand: e.target.value.replace(/[^a-zA-Z0-9\s-]/g, '') })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Serial Number</label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                placeholder="e.g. SN-98765"
                value={completeForm.serial_number}
                maxLength={100}
                onChange={(e) => setCompleteForm({ ...completeForm, serial_number: e.target.value.replace(/[^a-zA-Z0-9\s\-_/.]/g, '') })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">MAC Address</label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                placeholder="e.g. 00:1A:2B:3C:4D:5E"
                value={completeForm.mac_address}
                maxLength={50}
                onChange={(e) => setCompleteForm({ ...completeForm, mac_address: e.target.value.replace(/[^a-zA-Z0-9:-]/g, '') })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Warranty</label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                placeholder="e.g. 3 Years"
                value={completeForm.warranty}
                maxLength={50}
                onChange={(e) => setCompleteForm({ ...completeForm, warranty: e.target.value.replace(/[^a-zA-Z0-9\s-]/g, '') })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Specification</label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors"
                placeholder="e.g. 16GB RAM, 512GB SSD"
                value={completeForm.specification}
                maxLength={500}
                onChange={(e) => setCompleteForm({ ...completeForm, specification: e.target.value })}
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Remarks</label>
            <textarea
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 placeholder-slate-400 transition-colors h-16 resize-none"
              placeholder="Optional remarks..."
              value={completeForm.remarks}
              maxLength={500}
              onChange={(e) => setCompleteForm({ ...completeForm, remarks: e.target.value })}
            />
          </div>
        </Modal>
      )}

      {/* Slide-Over Asset Details Drawer */}
      {renderDrawerAsset && typeof document !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[500] flex justify-end ${drawerVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}>
          <div
            onClick={() => setDrawerAsset(null)}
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
              <h3 className="text-sm font-bold text-slate-900">Asset Details</h3>
              <button
                type="button"
                onClick={() => setDrawerAsset(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/80">
                  <Package size={22} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-900">{renderDrawerAsset.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {renderDrawerAsset.asset_tag}
                    </span>
                    <StatusBadge status={renderDrawerAsset.status} />
                  </div>
                </div>
              </div>
              <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Brand</span>
                  <span className="font-semibold text-slate-800">{renderDrawerAsset.brand || '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Category</span>
                  <span className="font-semibold text-slate-800">{t(renderDrawerAsset.type) || '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Location</span>
                  <span className="font-semibold text-slate-800">{renderDrawerAsset.location?.name || '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Allocated To</span>
                  <span className="font-semibold text-slate-800">{renderDrawerAsset.allocated_user_name || 'Unassigned'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Serial Number</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!renderDrawerAsset.serial_number) return;
                      navigator.clipboard?.writeText(renderDrawerAsset.serial_number);
                      showToast('Serial number copied', 'success');
                    }}
                    className="flex items-center gap-1.5 font-mono font-semibold text-slate-800 hover:text-emerald-600 border-none bg-transparent p-0 cursor-pointer"
                  >
                    <span>{renderDrawerAsset.serial_number || '—'}</span>
                    {renderDrawerAsset.serial_number && <Copy size={12} className="text-slate-400" />}
                  </button>
                </div>
                {renderDrawerAsset.warranty && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Warranty</span>
                    <span className="font-semibold text-slate-800">{renderDrawerAsset.warranty}</span>
                  </div>
                )}
                {renderDrawerAsset.specification && (
                  <div className="pt-2 border-t border-slate-200/70">
                    <span className="block text-slate-500 mb-1">Specification</span>
                    <p className="text-slate-700 leading-relaxed">{renderDrawerAsset.specification}</p>
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerAsset;
                    setDrawerAsset(null);
                    openEdit(target);
                  }}
                  className="flex-1 rounded-xl bg-[#0B1730] px-3 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                >
                  Edit Asset
                </button>
              )}
              {canAllocate && renderDrawerAsset.status === 'available' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerAsset;
                    setDrawerAsset(null);
                    openAllocate(target);
                  }}
                  className="flex-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  Allocate
                </button>
              )}
              {canReturn && renderDrawerAsset.status === 'allocated' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerAsset;
                    setDrawerAsset(null);
                    handleReturnAsset(target);
                  }}
                  className="flex-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer"
                >
                  Return Asset
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerAsset;
                    setDrawerAsset(null);
                    handleDelete(target.id, target.asset_tag);
                  }}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  Delete Asset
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
