'use client';
import { useState, useEffect, useCallback } from 'react';
import Modal from '@/components/Modal';
import SmoothTabs from '@/components/SmoothTabs';
import ViewModeSwitcher from '@/components/ViewModeSwitcher';
import PaginationBar from '@/components/PaginationBar';
import { RolesListSkeleton } from '@/components/ListSkeleton';
import SearchableSelect from '@/components/SearchableSelect';
import { rolesApi } from '@/lib/api';
import {
  Shield, Key, CheckSquare, Square, Save, RefreshCw, Plus, Pencil, Trash2, Search, X,
  Box, Users, MapPin, LifeBuoy, UserPlus, FileText, Bell, Activity, Settings, Cpu,
  ChevronRight, ChevronDown, ArrowLeft, Info, Lock, SlidersHorizontal, RotateCcw, Check
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

const getCategoryMeta = (prefix) => {
  const meta = {
    asset: { title: 'Asset Management', color: 'emerald', icon: Box },
    user: { title: 'User Management', color: 'blue', icon: Users },
    location: { title: 'Location Setup', color: 'amber', icon: MapPin },
    role: { title: 'Roles & Security', color: 'indigo', icon: Shield },
    permission: { title: 'System Permissions', color: 'purple', icon: Key },
    ticket: { title: 'Support & Helpdesk', color: 'rose', icon: LifeBuoy },
    onboarding: { title: 'Employee Onboarding', color: 'cyan', icon: UserPlus },
    license: { title: 'Software & Licensing', color: 'violet', icon: FileText },
    notification: { title: 'Notification Channels', color: 'teal', icon: Bell },
    audit: { title: 'Audit & Compliance', color: 'slate', icon: Activity },
    general: { title: 'General Operations', color: 'slate', icon: Settings }
  };
  return meta[prefix.toLowerCase()] || { title: `${prefix.charAt(0).toUpperCase() + prefix.slice(1)} Module`, color: 'slate', icon: Cpu };
};

const getCategoryColor = (colorName) => {
  const colors = {
    emerald: 'text-emerald-600 bg-emerald-500/10 border-emerald-100',
    blue: 'text-blue-600 bg-blue-500/10 border-blue-100',
    amber: 'text-amber-600 bg-amber-500/10 border-amber-100',
    indigo: 'text-indigo-600 bg-indigo-500/10 border-indigo-100',
    purple: 'text-purple-600 bg-purple-500/10 border-purple-100',
    rose: 'text-rose-600 bg-rose-500/10 border-rose-100',
    cyan: 'text-cyan-600 bg-cyan-500/10 border-cyan-100',
    violet: 'text-violet-600 bg-violet-500/10 border-violet-100',
    teal: 'text-teal-600 bg-teal-500/10 border-teal-100',
    slate: 'text-slate-600 bg-slate-500/10 border-slate-100'
  };
  return colors[colorName] || colors.slate;
};

const getCategoryBadgeClass = (name) => {
  const match = name.match(/^([a-zA-Z0-9_-]+)[.:_]/);
  const prefix = match ? match[1].toLowerCase() : 'general';
  const styles = {
    asset: 'bg-emerald-50 text-emerald-700 border-emerald-250/60',
    user: 'bg-blue-50 text-blue-700 border-blue-250/60',
    location: 'bg-amber-50 text-amber-700 border-amber-250/60',
    role: 'bg-indigo-50 text-indigo-700 border-indigo-250/60',
    permission: 'bg-purple-50 text-purple-700 border-purple-250/60',
    ticket: 'bg-rose-50 text-rose-700 border-rose-250/60',
    onboarding: 'bg-cyan-50 text-cyan-700 border-cyan-250/60',
    license: 'bg-violet-50 text-violet-700 border-violet-250/60',
    notification: 'bg-teal-50 text-teal-700 border-teal-250/60',
    audit: 'bg-slate-50 text-slate-700 border-slate-200',
    general: 'bg-slate-100 text-slate-600 border-slate-250'
  };
  return styles[prefix] || 'bg-slate-50 text-slate-700 border-slate-200';
};

const groupPermissions = (perms) => {
  const groups = {};
  perms.forEach(perm => {
    const match = perm.name.match(/^([a-zA-Z0-9_-]+)[.:_]/);
    const prefix = match ? match[1].toLowerCase() : 'general';
    if (!groups[prefix]) {
      groups[prefix] = [];
    }
    groups[prefix].push(perm);
  });
  return groups;
};

export default function RolesPermissionsPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { user } = useAuth();
  const permissions = user?.permissions || [];
  const canAdd = permissions.includes('role.add');
  const canEdit = permissions.includes('role.edit');
  const canDelete = permissions.includes('role.delete');

  const [activeTab, setActiveTab] = useState('roles'); // 'roles' or 'permissions'
  const [rolesViewMode, setRolesViewMode] = useState('table'); // 'table' | 'cards' | 'split'
  const [roles, setRoles] = useState([]);
  const [allPermissions, setAllPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingRoleId, setSavingRoleId] = useState(null);

  // Track selected role in Master-Detail view
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  // Search & filter input states
  const [roleSearch, setRoleSearch] = useState('');
  const [rolePermSearch, setRolePermSearch] = useState('');
  const [rolePermFilter, setRolePermFilter] = useState('all'); // 'all' | 'enabled' | 'disabled'
  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [modalRoleSearch, setModalRoleSearch] = useState('');

  // Track modified permissions locally per roleId: { roleId: [permissionIds] }
  const [rolePermissionsState, setRolePermissionsState] = useState({});

  // Permissions tab search, view mode & pagination states
  const [permSearch, setPermSearch] = useState('');
  const [permsViewMode, setPermsViewMode] = useState('table'); // 'table' | 'cards' | 'split'
  const [splitSelectedPermId, setSplitSelectedPermId] = useState(null);
  const [permPage, setPermPage] = useState(1);
  const [permLimit, setPermLimit] = useState(10);

  const handlePermsViewModeChange = (mode) => {
    setPermsViewMode(mode);
    setPermLimit(mode === 'cards' ? 8 : 10);
    setPermPage(1);
  };

  // Role Modal states
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '' });
  const [savingRole, setSavingRole] = useState(false);

  // Permission Modal states
  const [showPermModal, setShowPermModal] = useState(false);
  const [editingPerm, setEditingPerm] = useState(null);
  const [permForm, setPermForm] = useState({ name: '', description: '', roleIds: [] });
  const [savingPerm, setSavingPerm] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await rolesApi.list({}); // Get all roles and permissions without pagination
      const fetchedRoles = data.roles || [];
      setRoles(fetchedRoles);
      setAllPermissions(data.permissions || []);

      // Initialize local state mapping roleId to array of its permission IDs
      const stateMap = {};
      fetchedRoles.forEach(role => {
        stateMap[role.id] = role.permissions.map(p => p.id);
      });
      setRolePermissionsState(stateMap);

      // Do not auto-select role on load (show full-width table by default)
      if (fetchedRoles.length > 0) {
        setSelectedRoleId(prev => (prev && fetchedRoles.some(r => r.id === prev)) ? prev : null);
      }
    } catch (e) {
      console.error('Error loading roles & permissions:', e);
    }
    setLoading(false);
  }, []);

  // Load data once on mount (fetches both roles and permissions in one call)
  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleTogglePermission = (roleId, permissionId) => {
    setRolePermissionsState(prev => {
      const currentPerms = prev[roleId] || [];
      const updatedPerms = currentPerms.includes(permissionId)
        ? currentPerms.filter(id => id !== permissionId)
        : [...currentPerms, permissionId];

      return {
        ...prev,
        [roleId]: updatedPerms
      };
    });
  };

  const handleToggleCategory = (roleId, categoryPermIds, selectAll) => {
    setRolePermissionsState(prev => {
      const currentPerms = new Set(prev[roleId] || []);
      if (selectAll) {
        categoryPermIds.forEach(id => currentPerms.add(id));
      } else {
        categoryPermIds.forEach(id => currentPerms.delete(id));
      }
      return {
        ...prev,
        [roleId]: Array.from(currentPerms)
      };
    });
  };

  const handleDiscardChanges = (roleId) => {
    const originalRole = roles.find(r => r.id === roleId);
    if (!originalRole) return;
    setRolePermissionsState(prev => ({
      ...prev,
      [roleId]: originalRole.permissions.map(p => p.id)
    }));
  };

  const handleSavePermissions = async (roleId, roleName) => {
    setSavingRoleId(roleId);
    try {
      const permissionIds = rolePermissionsState[roleId] || [];
      await rolesApi.updatePermissions(roleId, permissionIds);
      showToast(`Permissions for "${roleName}" updated successfully.`, 'success');
      await loadData();
    } catch (e) {
      showToast(e.data?.error || 'Failed to update permissions', 'error');
    }
    setSavingRoleId(null);
  };

  const getRolePermissionDiff = (roleId) => {
    const originalRole = roles.find(r => r.id === roleId);
    if (!originalRole) return { added: 0, removed: 0 };
    const originalSet = new Set(originalRole.permissions.map(p => p.id));
    const currentSet = new Set(rolePermissionsState[roleId] || []);
    let added = 0;
    let removed = 0;
    currentSet.forEach(id => { if (!originalSet.has(id)) added++; });
    originalSet.forEach(id => { if (!currentSet.has(id)) removed++; });
    return { added, removed };
  };

  const hasChanges = (roleId) => {
    const { added, removed } = getRolePermissionDiff(roleId);
    return added > 0 || removed > 0;
  };

  // Roles CRUD Handlers
  const openAddRole = () => {
    setEditingRole(null);
    setRoleForm({ name: '', description: '' });
    setShowRoleModal(true);
  };

  const openEditRole = (role) => {
    setEditingRole(role);
    setRoleForm({ name: role.name, description: role.description || '' });
    setShowRoleModal(true);
  };

  const handleSaveRole = async () => {
    if (!roleForm.name) {
      showToast('Role Name is required.', 'error');
      return;
    }
    if (/[^a-zA-Z0-9\s]/.test(roleForm.name)) {
      showToast('Role Name cannot contain special characters.', 'error');
      return;
    }
    if (roleForm.description && /[^a-zA-Z0-9\s]/.test(roleForm.description)) {
      showToast('Description cannot contain special characters.', 'error');
      return;
    }

    setSavingRole(true);
    try {
      if (editingRole) {
        await rolesApi.editRole({ id: editingRole.id, ...roleForm });
        showToast('Role updated successfully!', 'success');
      } else {
        await rolesApi.addRole(roleForm);
        showToast('Role created successfully!', 'success');
      }
      setShowRoleModal(false);
      await loadData();
    } catch (e) {
      showToast(e.data?.error || 'Failed to save role', 'error');
    }
    setSavingRole(false);
  };

  const handleDeleteRole = async (id, name) => {
    if (!await confirm('Delete Role', `Are you sure you want to delete role "${name}"?`)) return;
    try {
      await rolesApi.deleteRole(id);
      showToast(`Role "${name}" deleted successfully!`, 'success');
      await loadData();
    } catch (e) {
      showToast(e.data?.error || 'Failed to delete role', 'error');
    }
  };

  // Permissions CRUD Handlers
  const openAddPerm = () => {
    setEditingPerm(null);
    setPermForm({ name: '', description: '', roleIds: [] });
    setModalRoleSearch('');
    setShowPermModal(true);
  };

  const openEditPerm = (perm) => {
    setEditingPerm(perm);
    setPermForm({ name: perm.name, description: perm.description || '', roleIds: [] });
    setShowPermModal(true);
  };

  const handleSavePermission = async () => {
    if (!permForm.name) {
      showToast('Permission Name is required.', 'error');
      return;
    }
    if (/[^a-zA-Z0-9\s:\.]/.test(permForm.name)) {
      showToast('Permission Name cannot contain special characters except colons and dots.', 'error');
      return;
    }
    if (permForm.description && /[^a-zA-Z0-9\s]/.test(permForm.description)) {
      showToast('Description cannot contain special characters.', 'error');
      return;
    }

    setSavingPerm(true);
    try {
      if (editingPerm) {
        await rolesApi.editPermission({
          id: editingPerm.id,
          name: permForm.name,
          description: permForm.description
        });
        showToast('Permission updated successfully!', 'success');
      } else {
        const res = await rolesApi.addPermission({
          name: permForm.name,
          description: permForm.description
        });
        const newPerm = res.permission;

        if (newPerm && permForm.roleIds && permForm.roleIds.length > 0) {
          await Promise.all(
            permForm.roleIds.map(async (roleId) => {
              const role = roles.find(r => r.id === roleId);
              if (role) {
                const currentPermIds = role.permissions.map(p => p.id);
                await rolesApi.updatePermissions(roleId, [...currentPermIds, newPerm.id]);
              }
            })
          );
        }

        showToast('Permission created successfully!', 'success');
      }
      setShowPermModal(false);
      await loadData();
    } catch (e) {
      showToast(e.data?.error || 'Failed to save permission', 'error');
    }
    setSavingPerm(false);
  };

  const handleDeletePermission = async (id, name) => {
    if (!await confirm('Delete Permission', `Are you sure you want to delete permission "${name}"?`)) return;
    try {
      await rolesApi.deletePermission(id);
      showToast(`Permission "${name}" deleted successfully!`, 'success');
      await loadData();
    } catch (e) {
      showToast(e.data?.error || 'Failed to delete permission', 'error');
    }
  };

  const rolesByPermissionId = roles.reduce((acc, role) => {
    (role.permissions || []).forEach(p => {
      if (!acc[p.id]) acc[p.id] = [];
      acc[p.id].push(role);
    });
    return acc;
  }, {});

  const filteredPerms = allPermissions.filter(p =>
    p.name.toLowerCase().includes(permSearch.toLowerCase()) ||
    (p.description || '').toLowerCase().includes(permSearch.toLowerCase())
  );

  const totalPermPages = Math.ceil(filteredPerms.length / permLimit);

  const displayedPerms = filteredPerms.slice(
    (permPage - 1) * permLimit,
    permPage * permLimit
  );

  // Filters for role sidebar
  const filteredRoles = roles.filter(role =>
    role.name.toLowerCase().includes(roleSearch.toLowerCase()) ||
    (role.description || '').toLowerCase().includes(roleSearch.toLowerCase())
  );

  // Filters for roles checkboxes in modal
  const filteredModalRoles = roles.filter(role =>
    role.name.toLowerCase().includes(modalRoleSearch.toLowerCase()) ||
    (role.description || '').toLowerCase().includes(modalRoleSearch.toLowerCase())
  );

  return (
    <>
      {/* 4-Card KPI Strip matching Users page */}
      {(() => {
        const coveragePct = roles.length > 0 && allPermissions.length > 0
          ? Math.round((roles.reduce((acc, r) => acc + (rolePermissionsState[r.id]?.length || 0), 0) / (roles.length * allPermissions.length)) * 100)
          : 0;
        const fullAccessCount = roles.filter(
          (r) => allPermissions.length > 0 && (rolePermissionsState[r.id]?.length || 0) === allPermissions.length
        ).length;
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            {/* KPI 1: Total Roles */}
            <button
              type="button"
              onClick={() => { setActiveTab('roles'); setSelectedRoleId(null); }}
              className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
                activeTab === 'roles' ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200/90 hover:border-blue-300 hover:shadow-sm'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Total Roles</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">{roles.length}</p>
                  <span className="hidden sm:inline text-[11px] font-medium text-slate-400">Access groups</span>
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white shrink-0">
                <Shield size={19} strokeWidth={2.2} />
              </div>
            </button>

            {/* KPI 2: Total Permissions */}
            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
                activeTab === 'permissions' ? 'border-emerald-400 ring-1 ring-emerald-100' : 'border-slate-200/90 hover:border-emerald-300 hover:shadow-sm'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Total Permissions</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">{allPermissions.length}</p>
                  <span className="hidden sm:inline text-[11px] font-medium text-slate-400">Capabilities</span>
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition group-hover:bg-emerald-600 group-hover:text-white shrink-0">
                <Key size={19} strokeWidth={2.2} />
              </div>
            </button>

            {/* KPI 3: Access Coverage */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left shadow-xs">
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Access Coverage</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">{coveragePct}%</p>
                  </div>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 shrink-0">
                  <Lock size={18} strokeWidth={2.2} />
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all duration-300" style={{ width: `${coveragePct}%` }} />
              </div>
            </div>

            {/* KPI 4: Full Access Roles */}
            <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left shadow-xs">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Full Access</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <p className="text-xl sm:text-2xl font-bold leading-none text-amber-600 font-mono">{fullAccessCount}</p>
                  <span className="hidden sm:inline text-[11px] font-medium text-slate-400">Admin roles</span>
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
                <Shield size={19} strokeWidth={2.2} />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Main Unified Card matching Users page */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-xs flex-1 flex flex-col">
        <SmoothTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          className="mb-3"
          tabs={[
            { id: 'roles', label: 'Roles', count: roles.length },
            { id: 'permissions', label: 'Permissions', count: allPermissions.length },
          ]}
          rightContent={
            <div className="flex items-center gap-2">
              {activeTab === 'roles' && !selectedRoleId && (
                <div className="hidden md:flex items-center gap-2 bg-white border border-slate-200 rounded-xl h-9 px-3 w-56 lg:w-64 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
                  <Search size={15} className="text-slate-400 shrink-0" />
                  <input
                    placeholder="Search roles..."
                    value={roleSearch}
                    maxLength={100}
                    onChange={(e) => setRoleSearch(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                    className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                  />
                  {roleSearch && (
                    <button
                      type="button"
                      onClick={() => setRoleSearch('')}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent p-0"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              )}
              {activeTab === 'permissions' && (
                <div className="hidden md:flex items-center gap-2 bg-white border border-slate-200 rounded-xl h-9 px-3 w-56 lg:w-64 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
                  <Search size={15} className="text-slate-400 shrink-0" />
                  <input
                    placeholder="Search permissions..."
                    value={permSearch}
                    maxLength={100}
                    onChange={(e) => {
                      setPermSearch(e.target.value.replace(/[^a-zA-Z0-9\s:._-]/g, ''));
                      setPermPage(1);
                    }}
                    className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                  />
                  {permSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setPermSearch('');
                        setPermPage(1);
                      }}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent p-0"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              )}
              {activeTab === 'roles' && !selectedRoleId && (
                <ViewModeSwitcher viewMode={rolesViewMode} onChange={setRolesViewMode} />
              )}
              {activeTab === 'permissions' && (
                <ViewModeSwitcher viewMode={permsViewMode} onChange={handlePermsViewModeChange} />
              )}
              {canAdd && (
                <button
                  className="group inline-flex items-center justify-center h-9 px-2.5 hover:px-3.5 rounded-xl text-xs font-semibold cursor-pointer border-none bg-[#0B1730] hover:bg-[#17284d] text-white transition-all duration-300 ease-out shrink-0 whitespace-nowrap overflow-hidden shadow-xs"
                  onClick={activeTab === 'roles' ? openAddRole : openAddPerm}
                  aria-label={activeTab === 'roles' ? 'Add Role' : 'Add Permission'}
                >
                  <Plus size={17} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                  <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[140px] group-hover:opacity-100 group-hover:ml-1.5">
                    {activeTab === 'roles' ? 'Add Role' : 'Add Permission'}
                  </span>
                </button>
              )}
            </div>
          }
        />

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <RolesListSkeleton rows={5} />
        </div>
      ) : activeTab === 'roles' ? (
        !selectedRoleId ? (
          /* Default State: Full-Width Table matching Permissions tab */
          <div key="roles-table" className="bg-white border border-slate-200 rounded-2xl p-2.5 sm:p-5 shadow-3xs mb-6 sm:mb-10 animate-tab-in">
            <div className="flex md:hidden flex-col gap-2.5 items-center justify-between mb-2.5">
              <div className="w-full relative">
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl h-9 px-3.5">
                  <Search size={16} className="text-slate-400 shrink-0" />
                  <input
                    placeholder="Search roles by name or description..."
                    value={roleSearch}
                    maxLength={100}
                    onChange={(e) => setRoleSearch(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                    className="border-none bg-transparent outline-none text-sm text-slate-800 w-full placeholder-slate-400"
                  />
                  {roleSearch && (
                    <button
                      onClick={() => setRoleSearch('')}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Desktop Table View */}
            {rolesViewMode === 'table' && (
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Role Name</th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Description</th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Permission Count</th>
                    <th className="text-right px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoles.map(role => {
                    const isModified = hasChanges(role.id);
                    const assignedCount = rolePermissionsState[role.id]?.length || 0;
                    const totalPermsCount = allPermissions.length || 0;
                    const pct = totalPermsCount > 0 ? Math.round((assignedCount / totalPermsCount) * 100) : 0;
                    const coverageStyle = pct === 100
                      ? { pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-500' }
                      : pct >= 50
                        ? { pill: 'bg-blue-50 text-blue-700 border-blue-200', bar: 'bg-blue-500' }
                        : pct > 0
                          ? { pill: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-amber-500' }
                          : { pill: 'bg-slate-50 text-slate-500 border-slate-200', bar: 'bg-slate-300' };

                    return (
                      <tr
                        key={role.id}
                        onClick={() => {
                          setSelectedRoleId(role.id);
                          setShowMobileDetail(true);
                        }}
                        className="group hover:bg-emerald-50/30 border-b border-slate-100 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                              <Shield size={16} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs sm:text-sm font-semibold text-slate-800 group-hover:text-emerald-800 transition-colors">{role.name}</span>
                                {isModified && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                    Unsaved
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-medium text-slate-400 block">ID: {role.id}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 align-middle leading-relaxed max-w-md">
                          {role.description || '—'}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-2.5">
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 font-mono ${coverageStyle.pill}`}>
                              <Key size={10} />
                              {assignedCount} / {totalPermsCount}
                            </span>
                            <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden lg:block">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${coverageStyle.bar}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-medium text-slate-400 font-mono hidden xl:inline">{pct}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-semibold cursor-pointer transition-all shadow-2xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRoleId(role.id);
                                setShowMobileDetail(true);
                              }}
                              title="Configure Permissions"
                              aria-label="Configure Permissions"
                            >
                              <SlidersHorizontal size={13} />
                              <span>Manage</span>
                            </button>
                            {canEdit && (
                              <button
                                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-450 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditRole(role);
                                }}
                                title="Edit Role"
                              >
                                <Pencil size={15} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteRole(role.id, role.name);
                                }}
                                title="Delete Role"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRoles.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center py-10 text-xs text-slate-400">
                        <div className="flex flex-col items-center gap-2">
                          <span>No roles found matching &quot;{roleSearch}&quot;</span>
                          {roleSearch && (
                            <button
                              type="button"
                              onClick={() => setRoleSearch('')}
                              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer border-none transition-colors"
                            >
                              Clear search
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            )}

            {/* Desktop Cards View */}
            {rolesViewMode === 'cards' && (
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 py-1">
                {filteredRoles.map((role) => {
                  const assignedCount = rolePermissionsState[role.id]?.length || 0;
                  const totalPermsCount = allPermissions.length || 0;
                  const pct = totalPermsCount > 0 ? Math.round((assignedCount / totalPermsCount) * 100) : 0;
                  return (
                    <div
                      key={role.id}
                      onClick={() => {
                        setSelectedRoleId(role.id);
                        setShowMobileDetail(true);
                      }}
                      className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
                          <Shield size={16} />
                        </div>
                        <span className="text-[10.5px] font-bold font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {assignedCount} / {totalPermsCount}
                        </span>
                      </div>
                      <h4 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-[#059669] truncate">
                        {role.name}
                      </h4>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2 flex-1">
                        {role.description || '—'}
                      </p>
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 mb-1">
                          <span>Coverage</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Desktop Split View */}
            {rolesViewMode === 'split' && (() => {
              const activeRole = filteredRoles.find((r) => r.id === selectedRoleId) || filteredRoles[0];
              const assignedCount = activeRole ? (rolePermissionsState[activeRole.id]?.length || 0) : 0;
              const totalPermsCount = allPermissions.length || 0;
              const pct = totalPermsCount > 0 ? Math.round((assignedCount / totalPermsCount) * 100) : 0;
              return (
                <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden bg-white min-h-[380px]">
                  <div className="col-span-5 xl:col-span-4 divide-y divide-slate-100 overflow-y-auto">
                    {filteredRoles.map((role) => {
                      const isSel = activeRole?.id === role.id;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => setSelectedRoleId(role.id)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                            isSel
                              ? 'bg-emerald-50/70 border-l-[3px] border-l-[#059669]'
                              : 'bg-white border-l-[3px] border-l-transparent hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="truncate block text-xs font-bold text-slate-900">{role.name}</span>
                            <p className="truncate text-[11px] text-slate-500 mt-0.5">{role.description || '—'}</p>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-slate-500 shrink-0">
                            {rolePermissionsState[role.id]?.length || 0}/{totalPermsCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5">
                    {activeRole && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs flex items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">{activeRole.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">{activeRole.description || 'No description'}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRoleId(activeRole.id);
                              setRolesViewMode('table');
                            }}
                            className="rounded-xl bg-[#0B1730] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                          >
                            Manage Permissions
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned Permissions</span>
                            <p className="mt-1 text-lg font-bold font-mono text-slate-900">{assignedCount} / {totalPermsCount}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Access Coverage</span>
                            <p className="mt-1 text-lg font-bold font-mono text-emerald-600">{pct}%</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Mobile Cards View */}
            <div className="block md:hidden space-y-2.5">
              {filteredRoles.map(role => {
                const isModified = hasChanges(role.id);
                const assignedCount = rolePermissionsState[role.id]?.length || 0;

                return (
                  <div
                    key={role.id}
                    onClick={() => {
                      setSelectedRoleId(role.id);
                      setShowMobileDetail(true);
                    }}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-3xs flex flex-col gap-3 cursor-pointer hover:border-slate-300 transition-all"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                          <Shield size={16} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-semibold text-slate-800">{role.name}</h4>
                            {isModified && (
                              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" title="Unsaved changes" />
                            )}
                          </div>
                          <span className="text-[10px] font-medium text-slate-400">ID: {role.id}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRoleId(role.id);
                            setShowMobileDetail(true);
                          }}
                          title="Permissions"
                          aria-label="Permissions"
                        >
                          <SlidersHorizontal size={14} />
                        </button>
                        {canEdit && (
                          <button
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 cursor-pointer text-slate-600 hover:bg-slate-100 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditRole(role);
                            }}
                            title="Edit"
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 cursor-pointer text-rose-600 hover:bg-rose-100 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRole(role.id, role.name);
                            }}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {role.description || 'No description provided.'}
                    </p>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px] text-slate-400">
                      <span>Permissions:</span>
                      <span className="font-bold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-250/60">
                        {assignedCount} / {allPermissions.length}
                      </span>
                    </div>
                  </div>
                );
              })}
              {filteredRoles.length === 0 && (
                <div className="text-center py-6 text-xs text-slate-400">
                  No roles found matching &quot;{roleSearch}&quot;
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Split View when role is selected */
          <div className="mb-8 sm:mb-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 items-stretch">
              {/* Left Column: Roles Master List (Role Side) */}
              <div className={`lg:col-span-4 flex flex-col ${showMobileDetail ? 'hidden lg:flex' : 'flex'}`}>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-3xs flex flex-col flex-1 h-full">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Available Roles</span>
                    {canAdd && (
                      <button className="flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 bg-transparent border-none cursor-pointer transition-colors" onClick={openAddRole}>
                        <Plus size={14} /> Add Role
                      </button>
                    )}
                  </div>

                  {/* Role Side Search Option */}
                  <div className="relative mb-3 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
                    <Search size={14} className="text-slate-400 shrink-0" />
                    <input
                      placeholder="Search roles..."
                      value={roleSearch}
                      maxLength={100}
                      onChange={(e) => setRoleSearch(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                      className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                    />
                    {roleSearch && (
                      <button onClick={() => setRoleSearch('')} className="text-slate-400 hover:text-slate-600 cursor-pointer border-none bg-transparent flex items-center">
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1 custom-scrollbar flex-1">
                    {filteredRoles.map(role => {
                      const isActive = selectedRoleId === role.id;
                      const isModified = hasChanges(role.id);
                      const assignedCount = rolePermissionsState[role.id]?.length || 0;

                      return (
                        <div
                          key={role.id}
                          onClick={() => {
                            setSelectedRoleId(role.id);
                            setShowMobileDetail(true);
                          }}
                          className={`relative p-3.5 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[88px] ${isActive
                            ? 'border-emerald-600 bg-emerald-50/15 shadow-3xs ring-1 ring-emerald-500/10'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 bg-white'
                            }`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-emerald-500/10 text-emerald-600' : 'bg-slate-100 text-slate-500'
                                }`}>
                                <Shield size={16} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-semibold text-slate-900 truncate">{role.name}</h3>
                                <span className="text-[10px] font-medium text-slate-400 block">ID: {role.id}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isModified && (
                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" title="Unsaved changes" />
                              )}
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isActive
                                ? 'bg-emerald-100/60 text-emerald-700 border-emerald-250'
                                : 'bg-slate-50 text-slate-500 border-slate-200'
                                }`}>
                                {assignedCount} / {allPermissions.length}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-slate-500 mt-2 line-clamp-1 leading-normal">
                            {role.description || 'No description provided.'}
                          </p>
                        </div>
                      );
                    })}
                    {filteredRoles.length === 0 && (
                      <div className="text-center py-6 text-xs text-slate-400">
                        No roles found matching &quot;{roleSearch}&quot;
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Scopes & Permissions Manager (Assign Permission Side) */}
              {(() => {
                const role = roles.find(r => r.id === selectedRoleId);
                if (!role) return null;

                const isModified = hasChanges(role.id);
                const { added, removed } = getRolePermissionDiff(role.id);
                const isSaving = savingRoleId === role.id;
                const currentPerms = rolePermissionsState[role.id] || [];
                const enabledTotal = currentPerms.length;
                const disabledTotal = Math.max(allPermissions.length - enabledTotal, 0);

                // Filter permissions to assign on this side
                const filteredAllPermissionsForRole = allPermissions.filter(p => {
                  const matchesSearch =
                    p.name.toLowerCase().includes(rolePermSearch.toLowerCase()) ||
                    (p.description || '').toLowerCase().includes(rolePermSearch.toLowerCase());
                  if (!matchesSearch) return false;
                  const isAssigned = currentPerms.includes(p.id);
                  if (rolePermFilter === 'enabled') return isAssigned;
                  if (rolePermFilter === 'disabled') return !isAssigned;
                  return true;
                });

                // Group filtered permissions by prefix
                const grouped = groupPermissions(filteredAllPermissionsForRole);

                return (
                  <div className={`lg:col-span-8 flex flex-col bg-white border border-slate-200 rounded-2xl shadow-3xs h-full ${showMobileDetail ? 'flex' : 'hidden lg:flex'
                    }`}>
                    {/* Header */}
                    <div className="flex items-center justify-between p-3.5 sm:p-5 border-b border-slate-100 gap-2 sm:gap-4">
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <button
                          onClick={() => {
                            setSelectedRoleId(null);
                            setShowMobileDetail(false);
                          }}
                          className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer shrink-0 transition-colors shadow-2xs"
                          title="Back to roles table"
                        >
                          <ArrowLeft size={16} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">{role.name}</h2>
                            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 font-mono shrink-0">
                              {enabledTotal} / {allPermissions.length}
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {canEdit && (
                                <button className="w-7 h-7 flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors" onClick={() => openEditRole(role)} title="Edit Role Name/Desc">
                                  <Pencil size={13} />
                                </button>
                              )}
                              {canDelete && (
                                <button className="w-7 h-7 flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors" onClick={() => handleDeleteRole(role.id, role.name)} title="Delete Role">
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed line-clamp-1 sm:line-clamp-2">{role.description || 'No description provided.'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {canEdit && isModified && (
                          <button
                            type="button"
                            onClick={() => handleDiscardChanges(role.id)}
                            disabled={isSaving}
                            title="Discard unsaved changes"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-colors shrink-0"
                          >
                            <RotateCcw size={13} className="shrink-0" />
                            <span className="hidden sm:inline">Discard</span>
                          </button>
                        )}
                        {canEdit && (
                          <button
                            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-semibold border transition-all duration-200 shrink-0 whitespace-nowrap ${isModified
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-none cursor-pointer shadow-xs'
                              : 'bg-slate-50 text-slate-400 border-slate-205 cursor-not-allowed'
                              }`}
                            disabled={!isModified || isSaving}
                            onClick={() => handleSavePermissions(role.id, role.name)}
                          >
                            <Save size={14} className="shrink-0" />
                            <span className="hidden sm:inline">{isSaving ? 'Saving...' : 'Save Changes'}</span>
                            <span className="sm:hidden">{isSaving ? 'Saving...' : 'Save'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Scopes Section */}
                    <div className="p-3.5 sm:p-5 overflow-y-auto max-h-[580px] space-y-4 flex-1 custom-scrollbar">

                      {/* Assign Permission Search & Filter Bar */}
                      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                        <div className="flex-1 relative flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
                          <Search size={16} className="text-slate-450 shrink-0" />
                          <input
                            placeholder="Search permissions (e.g. asset.add, role)..."
                            value={rolePermSearch}
                            maxLength={100}
                            onChange={(e) => setRolePermSearch(e.target.value.replace(/[^a-zA-Z0-9\s:._-]/g, ''))}
                            className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                          />
                          {rolePermSearch && (
                            <button onClick={() => setRolePermSearch('')} className="text-slate-400 hover:text-slate-650 cursor-pointer border-none bg-transparent flex items-center">
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/70 shrink-0 self-start sm:self-auto">
                          {[
                            { id: 'all', label: `All (${allPermissions.length})` },
                            { id: 'enabled', label: `Enabled (${enabledTotal})` },
                            { id: 'disabled', label: `Disabled (${disabledTotal})` }
                          ].map(tab => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setRolePermFilter(tab.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border-none transition-all whitespace-nowrap ${rolePermFilter === tab.id
                                ? 'bg-white text-emerald-700 shadow-2xs'
                                : 'bg-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {isModified && (
                        <div className="bg-amber-50/70 border border-amber-200/70 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                          <div className="flex items-center gap-2">
                            <Info className="shrink-0 text-amber-600" size={15} />
                            <span>
                              <span className="font-semibold">Unsaved changes:</span>{' '}
                              {added > 0 && <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[11px] font-semibold mr-1">+{added} added</span>}
                              {removed > 0 && <span className="inline-block px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-mono text-[11px] font-semibold">-{removed} removed</span>}
                            </span>
                          </div>
                          <span className="text-[11px] text-amber-700">Click <strong>Save Changes</strong> to apply.</span>
                        </div>
                      )}

                      {Object.keys(grouped).map(prefix => {
                        const category = getCategoryMeta(prefix);
                        const CategoryIcon = category.icon;
                        const perms = grouped[prefix];
                        const colorClasses = getCategoryColor(category.color);
                        const categoryPermIds = perms.map(p => p.id);
                        const categoryEnabledCount = perms.filter(p => currentPerms.includes(p.id)).length;
                        const allCategorySelected = perms.length > 0 && categoryEnabledCount === perms.length;
                        const isCollapsed = !!collapsedCategories[prefix];

                        return (
                          <div key={prefix} className="border border-slate-200/80 rounded-xl p-3 sm:p-4 bg-slate-50/30">
                            <div className={`flex items-center justify-between gap-2 ${isCollapsed ? '' : 'mb-3 pb-2.5 border-b border-slate-200/60'}`}>
                              <button
                                type="button"
                                onClick={() => setCollapsedCategories(prev => ({ ...prev, [prefix]: !prev[prefix] }))}
                                className="flex items-center gap-2.5 bg-transparent border-none p-0 cursor-pointer text-left min-w-0 flex-1"
                              >
                                <div className={`p-1.5 rounded-lg border shrink-0 ${colorClasses}`}>
                                  <CategoryIcon size={16} />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-xs font-bold text-slate-900 truncate">{category.title}</h4>
                                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${allCategorySelected
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : categoryEnabledCount > 0
                                        ? 'bg-blue-100 text-blue-700'
                                        : 'bg-slate-200/70 text-slate-500'
                                      }`}>
                                      {categoryEnabledCount} / {perms.length}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-400 block">Prefix: <span className="font-mono text-slate-500">{prefix}</span></span>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCategory(role.id, categoryPermIds, !allCategorySelected)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${allCategorySelected
                                      ? 'bg-white border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                                      : 'bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                      }`}
                                  >
                                    {allCategorySelected ? (
                                      <>
                                        <X size={12} />
                                        <span>Clear</span>
                                      </>
                                    ) : (
                                      <>
                                        <Check size={12} />
                                        <span>Select all</span>
                                      </>
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setCollapsedCategories(prev => ({ ...prev, [prefix]: !prev[prefix] }))}
                                  className="w-7 h-7 rounded-lg border border-transparent hover:bg-slate-200/60 flex items-center justify-center text-slate-500 cursor-pointer bg-transparent transition-colors"
                                  title={isCollapsed ? 'Expand module' : 'Collapse module'}
                                >
                                  {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                                </button>
                              </div>
                            </div>

                            {!isCollapsed && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                                {perms.map(perm => {
                                  const isAssigned = currentPerms.includes(perm.id);
                                  return (
                                    <div
                                      key={perm.id}
                                      onClick={() => canEdit && handleTogglePermission(role.id, perm.id)}
                                      className={`flex items-center justify-between p-2.5 sm:p-3 rounded-xl border transition-all duration-150 cursor-pointer select-none ${isAssigned
                                        ? 'bg-white border-[#181236]/20 shadow-3xs ring-1 ring-[#181236]/5'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                      <div className="flex flex-col gap-0.5 pr-2 min-w-0 flex-1">
                                        <span className="text-xs font-semibold text-slate-800 font-mono tracking-tight truncate">{perm.name}</span>
                                        <span className="text-[10px] text-slate-500 truncate">{perm.description || 'No description'}</span>
                                      </div>
                                      <div
                                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out ${isAssigned
                                          ? 'bg-[#181236]'
                                          : 'bg-slate-200 hover:bg-slate-300'
                                          }`}
                                      >
                                        <span
                                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-200 ease-in-out ${isAssigned ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {Object.keys(grouped).length === 0 && (
                        <div className="text-center py-10 text-xs text-slate-400 flex flex-col items-center gap-2">
                          <span>No permissions match your current filter.</span>
                          {(rolePermSearch || rolePermFilter !== 'all') && (
                            <button
                              type="button"
                              onClick={() => {
                                setRolePermSearch('');
                                setRolePermFilter('all');
                              }}
                              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer border-none transition-colors"
                            >
                              Reset filters
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-2.5 sm:p-5 shadow-3xs flex-1 flex flex-col">
          {/* Mobile Search Bar */}
          <div className="block md:hidden mb-3">
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl h-9 px-3 shadow-2xs">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                placeholder="Search permissions..."
                value={permSearch}
                maxLength={100}
                onChange={(e) => {
                  setPermSearch(e.target.value.replace(/[^a-zA-Z0-9\s:._-]/g, ''));
                  setPermPage(1);
                }}
                className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
              />
              {permSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setPermSearch('');
                    setPermPage(1);
                  }}
                  className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent p-0.5 rounded"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Desktop Table View */}
          {permsViewMode === 'table' && (
          <div className="hidden md:block overflow-x-auto flex-1">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Permission Scope Name</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Description</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Assigned Roles</th>
                  <th className="text-right px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedPerms.map(perm => {
                  const assignedRoles = rolesByPermissionId[perm.id] || [];
                  return (
                    <tr key={perm.id} className="hover:bg-slate-50/50 border-b border-slate-100">
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-2.5">
                          <span className={`inline-block px-2.5 py-0.5 rounded-md text-[9px] font-bold uppercase border tracking-wider ${getCategoryBadgeClass(perm.name)}`}>
                            {perm.name.match(/^([a-zA-Z0-9_-]+)[.:_]/)?.[1] || 'general'}
                          </span>
                          <span className="text-xs font-semibold text-slate-800 font-mono">{perm.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 align-middle leading-relaxed">{perm.description || '—'}</td>
                      <td className="px-4 py-3.5 align-middle">
                        {assignedRoles.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1">
                            {assignedRoles.slice(0, 2).map(r => (
                              <span key={r.id} className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                                {r.name}
                              </span>
                            ))}
                            {assignedRoles.length > 2 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70" title={assignedRoles.slice(2).map(r => r.name).join(', ')}>
                                +{assignedRoles.length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs align-middle text-right space-x-1">
                        {canEdit && (
                          <button className="w-8 h-8 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-450 hover:bg-slate-100 hover:text-slate-800 transition-colors" onClick={() => openEditPerm(perm)} title="Edit"><Pencil size={15} /></button>
                        )}
                        {canDelete && (
                          <button className="w-8 h-8 inline-flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors" onClick={() => handleDeletePermission(perm.id, perm.name)} title="Delete"><Trash2 size={15} /></button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {displayedPerms.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-xs text-slate-400">
                      <div className="flex flex-col items-center gap-2">
                        <span>No permissions found matching your search.</span>
                        {permSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setPermSearch('');
                              setPermPage(1);
                            }}
                            className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer border-none transition-colors"
                          >
                            Reset search
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          )}

          {/* Desktop Cards View */}
          {permsViewMode === 'cards' && (
            <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 py-1 flex-1 content-start">
              {displayedPerms.map((perm) => {
                const assignedRoles = rolesByPermissionId[perm.id] || [];
                return (
                  <div
                    key={perm.id}
                    className="group flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={`inline-block px-2.5 py-0.5 rounded-md text-[9px] font-bold uppercase border tracking-wider ${getCategoryBadgeClass(perm.name)}`}>
                        {perm.name.match(/^([a-zA-Z0-9_-]+)[.:_]/)?.[1] || 'general'}
                      </span>
                      <div className="flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditPerm(perm)}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800 cursor-pointer transition-colors"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeletePermission(perm.id, perm.name)}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-rose-100 bg-rose-50/60 text-rose-500 hover:bg-rose-100 hover:text-rose-700 cursor-pointer transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                    <h4 className="mt-2.5 text-xs font-bold text-slate-900 font-mono truncate">{perm.name}</h4>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2 flex-1 leading-relaxed">{perm.description || '—'}</p>
                    <div className="mt-3 pt-2.5 border-t border-slate-100">
                      {assignedRoles.length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1">
                          {assignedRoles.slice(0, 2).map(r => (
                            <span key={r.id} className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                              {r.name}
                            </span>
                          ))}
                          {assignedRoles.length > 2 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                              +{assignedRoles.length - 2} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {displayedPerms.length === 0 && (
                <div className="col-span-full text-center py-10 text-xs text-slate-400">
                  No permissions found matching &quot;{permSearch}&quot;
                </div>
              )}
            </div>
          )}

          {/* Desktop Split View */}
          {permsViewMode === 'split' && (() => {
            const activePerm = displayedPerms.find((p) => p.id === splitSelectedPermId) || displayedPerms[0];
            const activeAssignedRoles = activePerm ? (rolesByPermissionId[activePerm.id] || []) : [];
            return (
              <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden bg-white flex-1 min-h-[380px]">
                <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto">
                  {displayedPerms.map((perm) => {
                    const isSel = activePerm?.id === perm.id;
                    return (
                      <button
                        key={perm.id}
                        type="button"
                        onClick={() => setSplitSelectedPermId(perm.id)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                          isSel
                            ? 'bg-emerald-50/70 border-l-[3px] border-l-[#059669]'
                            : 'bg-white border-l-[3px] border-l-transparent hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="truncate block text-xs font-bold font-mono text-slate-900">{perm.name}</span>
                          <p className="truncate text-[11px] text-slate-500 mt-0.5">{perm.description || '—'}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase border tracking-wider shrink-0 ${getCategoryBadgeClass(perm.name)}`}>
                          {perm.name.match(/^([a-zA-Z0-9_-]+)[.:_]/)?.[1] || 'general'}
                        </span>
                      </button>
                    );
                  })}
                  {displayedPerms.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-400">No permissions found</div>
                  )}
                </div>
                <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5">
                  {activePerm ? (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className={`inline-block px-2.5 py-0.5 rounded-md text-[9px] font-bold uppercase border tracking-wider ${getCategoryBadgeClass(activePerm.name)}`}>
                            {activePerm.name.match(/^([a-zA-Z0-9_-]+)[.:_]/)?.[1] || 'general'}
                          </span>
                          <h3 className="text-base font-bold font-mono text-slate-900 mt-2">{activePerm.name}</h3>
                          <p className="text-xs text-slate-500 mt-1">{activePerm.description || 'No description provided'}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditPerm(activePerm)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Pencil size={13} /> Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeletePermission(activePerm.id, activePerm.name)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                          Assigned Roles ({activeAssignedRoles.length})
                        </h4>
                        {activeAssignedRoles.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">This permission is currently unassigned.</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {activeAssignedRoles.map((r) => (
                              <span key={r.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                <Shield size={12} /> {r.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Select a permission to inspect
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Mobile Cards View */}
          <div className="block md:hidden space-y-2.5">
            {displayedPerms.map(perm => (
              <div key={perm.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-3xs flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <div className="flex flex-col gap-1.5">
                    <span className={`w-fit px-2 py-0.5 rounded-md text-[8px] font-bold uppercase border tracking-wider ${getCategoryBadgeClass(perm.name)}`}>
                      {perm.name.match(/^([a-zA-Z0-9_-]+)[.:_]/)?.[1] || 'general'}
                    </span>
                    <span className="text-xs text-slate-850 font-semibold font-mono">{perm.name}</span>
                  </div>
                  <div className="flex gap-1">
                    {canEdit && (
                      <button className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 cursor-pointer text-slate-600 hover:bg-slate-100 transition-colors" onClick={() => openEditPerm(perm)} title="Edit"><Pencil size={14} /></button>
                    )}
                    {canDelete && (
                      <button className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-rose-100 bg-rose-50 cursor-pointer text-rose-600 hover:bg-rose-100 transition-colors" onClick={() => handleDeletePermission(perm.id, perm.name)} title="Delete"><Trash2 size={14} /></button>
                    )}
                  </div>
                </div>
                <div className="text-xs text-slate-500 border-t border-slate-100 pt-2.5">
                  <span className="block text-[9px] text-slate-400 font-bold uppercase mb-1">Description</span>
                  <span className="text-xs text-slate-700 leading-relaxed">{perm.description || '—'}</span>
                </div>
              </div>
            ))}
            {displayedPerms.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400">
                No permissions found matching &quot;{permSearch}&quot;
              </div>
            )}
          </div>

          <PaginationBar
            page={permPage}
            totalPages={totalPermPages}
            total={filteredPerms.length}
            limit={permLimit}
            onPageChange={setPermPage}
            onLimitChange={(val) => {
              setPermLimit(val);
              setPermPage(1);
            }}
            itemLabel="permissions"
            limitOptions={permsViewMode === 'cards' ? [4, 8, 12, 16] : [5, 10, 15, 20]}
          />
        </div>
      )}
      </div>

      {/* Add/Edit Role Modal */}
      <Modal isOpen={showRoleModal} onClose={() => setShowRoleModal(false)} title={editingRole ? 'Edit Role' : 'Add Role'}
        footer={<>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors" onClick={() => setShowRoleModal(false)}>Cancel</button>
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors" onClick={handleSaveRole} disabled={savingRole}>{savingRole ? 'Saving...' : 'Save'}</button>
        </>}>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Role Name *</label>
          <input className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 placeholder-slate-400 transition-all" placeholder="e.g. Finance Admin" maxLength={50} value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') })} required />
        </div>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Description</label>
          <input className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 placeholder-slate-400 transition-all" placeholder="Role description..." maxLength={255} value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') })} />
        </div>
      </Modal>

      {/* Add/Edit Permission Modal */}
      <Modal
        isOpen={showPermModal}
        onClose={() => setShowPermModal(false)}
        title={editingPerm ? 'Edit Permission' : 'Add Permission'}
        footer={
          <>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
              onClick={() => setShowPermModal(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
              onClick={handleSavePermission}
              disabled={savingPerm}
            >
              {savingPerm ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      >
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Permission Scope Name *</label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 placeholder-slate-400 transition-all"
            placeholder="e.g. process:payroll"
            maxLength={60}
            value={permForm.name}
            onChange={(e) => setPermForm({ ...permForm, name: e.target.value.replace(/[^a-zA-Z0-9\s:\.]/g, '') })}
            required
          />
        </div>

        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Description</label>
          <textarea
            rows={3}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 placeholder-slate-400 transition-all resize-none"
            placeholder="Permission scope description..."
            maxLength={255}
            value={permForm.description}
            onChange={(e) => setPermForm({ ...permForm, description: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') })}
          />
        </div>

        {!editingPerm && roles.length > 0 && (
          <div className="mb-2">
            <label className="block text-xs font-medium text-slate-500 mb-2">{t('assignDirectlyToRoles') || 'Assign Directly to Roles'}</label>
            <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
              {roles.map(role => {
                const isChecked = permForm.roleIds?.includes(role.id);
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => {
                      const updatedIds = isChecked
                        ? permForm.roleIds.filter(id => id !== role.id)
                        : [...(permForm.roleIds || []), role.id];
                      setPermForm({ ...permForm, roleIds: updatedIds });
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all duration-200 ${isChecked
                      ? 'border-emerald-600 bg-emerald-50/10 text-emerald-700 shadow-3xs ring-1 ring-emerald-500/10 font-bold'
                      : 'border-slate-200 bg-white text-slate-650 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                  >
                    <div className={`shrink-0 w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${isChecked
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white'
                      }`}>
                      {isChecked && (
                        <svg className="w-2.5 h-2.5 stroke-[3] text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <span>{role.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
