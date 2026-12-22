"use client";
import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import Modal from "@/components/Modal";
import PaginationBar from "@/components/PaginationBar";
import SmoothTabs from "@/components/SmoothTabs";
import ViewModeSwitcher from "@/components/ViewModeSwitcher";
import { UsersListSkeleton, CardGridSkeleton, TableSkeleton } from "@/components/ListSkeleton";
import StatusBadge from "@/components/StatusBadge";
import SearchableSelect from "@/components/SearchableSelect";
import { userApi } from "@/lib/api";
import { isValidEmail, sanitizeEmailInput } from "@/lib/validation";
import {
  Search,
  Plus,
  Mail,
  Phone,
  MoreVertical,
  Users as UsersIcon,
  Check,
  AlertCircle,
  ShieldAlert,
  X,
  UserCheck,
  ShieldCheck,
  MapPin,
  SlidersHorizontal,
  RotateCcw,
  Pencil,
  Trash2,
  Copy,
  Eye,
  Download,
  LayoutGrid,
  List,
  Columns2,
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { useConfirm } from "@/context/ConfirmContext";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

export default function UsersPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'Super Admin' || currentUser?.role_name === 'Super Admin';
  const isLocationAdmin = currentUser?.role_name === 'Location Admin';
  const permissions = currentUser?.permissions || [];
  const canAdd = permissions.includes("user.add");
  const canEdit = permissions.includes("user.edit");
  const canDelete = permissions.includes("user.delete");
  const canResign = permissions.includes("user.resign");

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [locations, setLocations] = useState([]);
  const [managers, setManagers] = useState([]);
  const adminUser = managers.find((m) => m.role?.name === "Admin" || m.role?.name === "Super Admin");

  const loadManagers = useCallback(async () => {
    try {
      const data = await userApi.managers();
      setManagers(data.managers || []);
    } catch (e) {
      console.error("Failed to load managers:", e);
    }
  }, []);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);
  const [activeActionMenuId, setActiveActionMenuId] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [locationFilter, setLocationFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table"); // "table" | "cards" | "split"
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [splitSelectedId, setSplitSelectedId] = useState(null);
  const [offboardSearch, setOffboardSearch] = useState("");
  const [offboardLocFilter, setOffboardLocFilter] = useState("");
  const [userStats, setUserStats] = useState(null);
  const [drawerUser, setDrawerUser] = useState(null);
  const [renderDrawerUser, setRenderDrawerUser] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [openActionMenu, setOpenActionMenu] = useState(null);
  const [renderActionMenu, setRenderActionMenu] = useState(null);
  const [actionMenuVisible, setActionMenuVisible] = useState(false);

  useEffect(() => {
    if (openActionMenu) {
      setRenderActionMenu(openActionMenu);
      const openTimer = setTimeout(() => setActionMenuVisible(true), 16);
      return () => clearTimeout(openTimer);
    }
    setActionMenuVisible(false);
    const closeTimer = setTimeout(() => setRenderActionMenu(null), 180);
    return () => clearTimeout(closeTimer);
  }, [openActionMenu]);

  useEffect(() => {
    if (drawerUser) {
      setRenderDrawerUser(drawerUser);
      const openTimer = setTimeout(() => setDrawerVisible(true), 20);
      return () => clearTimeout(openTimer);
    }
    setDrawerVisible(false);
    const closeTimer = setTimeout(() => setRenderDrawerUser(null), 380);
    return () => clearTimeout(closeTimer);
  }, [drawerUser]);

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied`, "success");
  };

  const handleViewModeChange = (nextMode) => {
    setViewMode(nextMode);
    if (nextMode === "cards" && ![4, 8, 12, 16].includes(limit)) {
      setLimit(8);
      setPage(1);
    } else if (nextMode !== "cards" && ![5, 10, 15, 20].includes(limit)) {
      setLimit(10);
      setPage(1);
    }
  };

  const toggleRowSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (filtered.length === 0) return;
    const allSelected = filtered.every((u) => selectedIds.has(u.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        filtered.forEach((u) => next.delete(u.id));
      } else {
        filtered.forEach((u) => next.add(u.id));
      }
      return next;
    });
  };

  const handleBulkMfa = async (action) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const label = action === "enable" ? "Enable" : "Disable";
    if (
      !(await confirm(
        `${label} MFA for ${ids.length} user${ids.length > 1 ? "s" : ""}`,
        `Are you sure you want to ${action} MFA for the ${ids.length} selected user${ids.length > 1 ? "s" : ""}?`,
        { type: action === "disable" ? "danger" : "warning", confirmText: label }
      ))
    ) {
      return;
    }
    try {
      await Promise.all(ids.map((userId) => userApi.toggleMfa({ userId, action })));
      showToast(`MFA ${action}d for ${ids.length} user${ids.length > 1 ? "s" : ""}.`, "success");
      setSelectedIds(new Set());
      await loadUsers();
    } catch (e) {
      showToast(e.data?.error || "Failed to update bulk MFA settings", "error");
    }
  };

  const exportUsersCsv = () => {
    const rows = [
      ["ID", "Name", "Email", "Phone", "Role", "Department", "Location", "Status", "MFA"],
      ...filtered.map((u) => [
        u.id,
        u.name || "",
        u.email || "",
        u.phone || "",
        u.role?.name || "User",
        u.department || "",
        u.location?.name || "",
        u.status || "",
        u.mfa_enabled ? (u.mfa_configured ? "Active" : "Pending") : "Disabled",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "assetcare_users.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Exported assetcare_users.csv", "success");
  };

  // Offboarding states
  const [activeTab, setActiveTab] = useState("users"); // 'users' or 'offboarding'
  const [offboardQueue, setOffboardQueue] = useState([]);
  const [loadingOffboard, setLoadingOffboard] = useState(false);

  const loadOffboardQueue = useCallback(async () => {
    setLoadingOffboard(true);
    try {
      const data = await userApi.offboardList();
      setOffboardQueue(data.queue || []);
    } catch (e) {
      showToast(e.data?.error || "Failed to load offboarding queue", "error");
    }
    setLoadingOffboard(false);
  }, [showToast]);

  const handleVerifyReturn = async (allocationId) => {
    try {
      await userApi.verifyReturn(allocationId);
      showToast("Asset return verification recorded successfully.", "success");
      await loadOffboardQueue();
      await loadUsers();
    } catch (e) {
      showToast(e.data?.error || "Failed to verify asset return", "error");
    }
  };

  // Pagination states
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadUsers = useCallback(async () => {
    try {
      const data = await userApi.list({
        page,
        limit,
        search,
        location_id: locationFilter || undefined,
        role_id: roleFilter || undefined,
        status: statusFilter !== "All" ? statusFilter : undefined,
      });
      setUsers(data.users || []);
      setRoles(data.roles || []);
      setLocations(data.locations || []);
      if (data.stats) {
        setUserStats(data.stats);
      }
      if (data.pagination) {
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [page, limit, search, locationFilter, roleFilter, statusFilter]);

  // Fetch suggestions based on searchInput
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchInput.trim()) {
        setSuggestions([]);
        return;
      }
      try {
        const data = await userApi.list({
          page: 1,
          limit: 10,
          search: searchInput,
          location_id: locationFilter || undefined,
        });
        const results = [];
        const seen = new Set();
        (data.users || []).forEach((u) => {
          if (
            u.name &&
            u.name.toLowerCase().includes(searchInput.toLowerCase()) &&
            !seen.has(`name:${u.name}`)
          ) {
            seen.add(`name:${u.name}`);
            results.push({ type: "name", value: u.name, label: u.name });
          }
          if (
            u.email &&
            u.email.toLowerCase().includes(searchInput.toLowerCase()) &&
            !seen.has(`email:${u.email}`)
          ) {
            seen.add(`email:${u.email}`);
            results.push({ type: "email", value: u.email, label: u.email });
          }
          if (
            u.department &&
            u.department.toLowerCase().includes(searchInput.toLowerCase()) &&
            !seen.has(`dept:${u.department}`)
          ) {
            seen.add(`dept:${u.department}`);
            results.push({
              type: "department",
              value: u.department,
              label: u.department,
            });
          }
        });
        setSuggestions(results);
      } catch (e) {
        console.error(e);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [searchInput, locationFilter]);

  const handleSearchInputChange = (val) => {
    setSearchInput(val);
    if (val === "") {
      setSearch("");
      setPage(1);
    }
  };

  // Load managers once on mount for add/edit user modals
  useEffect(() => {
    loadManagers();
  }, [loadManagers]);

  // Load only the active tab's data
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === "users") {
        loadUsers();
      } else if (activeTab === "offboarding") {
        loadOffboardQueue();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [activeTab, loadUsers, loadOffboardQueue]);

  const totalUsersCount = userStats?.totalUsers ?? (total || users.length);
  const activeCount = userStats?.activeUsers ?? users.filter((u) => u.status === "active").length;
  const mfaProtectedCount = userStats?.mfaProtected ?? users.filter((u) => u.mfa_enabled && u.mfa_configured).length;
  const mfaPct = userStats?.mfaPct ?? (totalUsersCount > 0 ? Math.round((mfaProtectedCount / totalUsersCount) * 100) : 0);
  const resignedCount = userStats?.resignedUsers ?? users.filter((u) => u.status === "resigned").length;

  const filtered = users;

  const applyRoleLocationDefaults = (roleId, locationId, currentForm) => {
    const selectedRole = roles.find((r) => String(r.id) === String(roleId));
    const roleName = selectedRole?.name || "";

    const adminUser = managers.find(
      (m) => m.role?.name === "Admin" || m.role?.name === "Super Admin",
    );
    const isLocationAdmin = currentUser?.role_name === 'Location Admin';
    const locAdminUser = locationId
      ? managers.find(
        (m) =>
          m.role?.name === "Location Admin" &&
          String(m.location_id) === String(locationId),
      )
      : null;

    let updatedReportingManager = "";
    let updatedGeneralManager = adminUser ? adminUser.id : "";

    if (isLocationAdmin && currentUser?.id) {
      updatedReportingManager = currentUser.id;
    } else if (roleName === "Location Admin") {
      updatedReportingManager = editingUser ? editingUser.id : "self";
    } else {
      if (locAdminUser) {
        updatedReportingManager = locAdminUser.id;
      }
    }

    if (adminUser) {
      updatedGeneralManager = adminUser.id;
    }

    return {
      reporting_manager_id: updatedReportingManager,
      general_manager_id: updatedGeneralManager,
    };
  };

  const openAdd = () => {
    setEditingUser(null);
    const isLocationAdmin = currentUser?.role_name === 'Location Admin';
    const defaultLocId = isLocationAdmin ? currentUser?.location_id : "";
    const userRole = roles.find((r) => r.name === "User");
    const adminUser = managers.find(
      (m) => m.role?.name === "Admin" || m.role?.name === "Super Admin",
    );
    const defaults = applyRoleLocationDefaults(userRole?.id, defaultLocId, {});

    setForm({
      name: "",
      email: "",
      phone: "",
      password: "",
      role_id: userRole ? userRole.id : "",
      location_id: defaultLocId || "",
      department: "",
      designation: "",
      employee_id: "",
      reporting_manager_id: isLocationAdmin && currentUser?.id ? currentUser.id : (defaults.reporting_manager_id || ""),
      general_manager_id: defaults.general_manager_id || (adminUser ? adminUser.id : ""),
    });
    setShowModal(true);
  };

  const openEdit = (user) => {
    setEditingUser(user);
    let displayPhone = user.phone || "";
    if (user.location_id) {
      const loc = locations.find(
        (l) => String(l.id) === String(user.location_id),
      );
      if (
        loc &&
        loc.country_code &&
        displayPhone.startsWith(loc.country_code)
      ) {
        displayPhone = displayPhone.substring(loc.country_code.length).trim();
      }
    }
    setForm({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: displayPhone,
      role_id: user.role_id,
      location_id: user.location_id || "",
      department: user.department || "",
      designation: user.designation || "",
      employee_id: user.employee_id || "",
      reporting_manager_id: user.reporting_manager_id || "",
      general_manager_id: user.general_manager_id || "",
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    // 1. Validate Full Name (max 30 chars, letters/spaces/hyphens/apostrophes)
    if (!form.name || !form.name.trim()) {
      showToast("Full Name is required.", "error");
      return;
    }
    if (form.name.trim().length > 30) {
      showToast("Full Name cannot exceed 30 characters.", "error");
      return;
    }
    if (!/^[a-zA-Z\s'-]+$/.test(form.name.trim())) {
      showToast("Full Name can only contain letters, spaces, hyphens, and apostrophes.", "error");
      return;
    }

    // 2. Validate Employee ID
    if (form.employee_id) {
      if (form.employee_id.length > 30) {
        showToast("Employee ID cannot exceed 30 characters.", "error");
        return;
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(form.employee_id)) {
        showToast("Employee ID can only contain letters, numbers, hyphens, and underscores.", "error");
        return;
      }
    }

    // 3. Validate email (strict standard format)
    if (!form.email || !form.email.trim()) {
      showToast("Email is required.", "error");
      return;
    }
    if (form.email.length > 100) {
      showToast("Email cannot exceed 100 characters.", "error");
      return;
    }
    if (!isValidEmail(form.email.trim())) {
      showToast("Please enter a valid email address (e.g. name@domain.com).", "error");
      return;
    }

    // 4. Validate Password on creation
    if (!editingUser) {
      if (!form.password) {
        showToast("Password is required.", "error");
        return;
      }
      if (form.password.length < 6) {
        showToast("Password must be at least 6 characters.", "error");
        return;
      }
      if (form.password.length > 100) {
        showToast("Password cannot exceed 100 characters.", "error");
        return;
      }
    }

    // 5. Phone number validation & prepending country code
    let phoneWithCountryCode = form.phone;
    if (form.phone) {
      const selectedLoc = locations.find(
        (l) => String(l.id) === String(form.location_id),
      );
      const cCode = selectedLoc?.country_code || "";

      const phoneDigits = form.phone.replace(/\D/g, "");
      if (cCode === "+91") {
        if (phoneDigits.length !== 10) {
          showToast("Phone number must be exactly 10 digits.", "error");
          return;
        }
        if (parseInt(phoneDigits[0]) < 6) {
          showToast(
            "Phone number must start with a digit greater than or equal to 6 (6, 7, 8, or 9).",
            "error",
          );
          return;
        }
      } else {
        if (phoneDigits.length < 7 || phoneDigits.length > 12) {
          showToast("Phone number must be between 7 and 12 digits.", "error");
          return;
        }
      }

      if (cCode) {
        phoneWithCountryCode = `${cCode} ${phoneDigits}`;
      }
    }

    // 6. Department and Designation validation
    if (form.department) {
      if (form.department.length > 50) {
        showToast("Department cannot exceed 50 characters.", "error");
        return;
      }
      if (/[^a-zA-Z0-9\s-]/.test(form.department)) {
        showToast("Department cannot contain special characters.", "error");
        return;
      }
    }

    if (form.designation) {
      if (form.designation.length > 50) {
        showToast("Designation cannot exceed 50 characters.", "error");
        return;
      }
      if (/[^a-zA-Z0-9\s-]/.test(form.designation)) {
        showToast("Designation cannot contain special characters.", "error");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = { ...form, phone: phoneWithCountryCode || null };
      if (editingUser) {
        await userApi.edit(payload);
        showToast("User updated successfully!", "success");
      } else {
        await userApi.add(payload);
        showToast("User added successfully!", "success");
      }
      setShowModal(false);
      await loadUsers();
    } catch (e) {
      showToast(e.data?.error || "Failed to save", "error");
    }
    setSaving(false);
  };

  const handleDelete = async (id, name) => {
    if (
      !(await confirm(
        "Delete User",
        `Are you sure you want to delete user "${name}"?`,
      ))
    )
      return;
    try {
      await userApi.delete(id);
      showToast(`User "${name}" deleted successfully!`, "success");
      await loadUsers();
    } catch (e) {
      showToast(e.data?.error || "Failed to delete", "error");
    }
  };

  const handleResign = async (id, name) => {
    if (
      !(await confirm(
        "Resign User",
        `Are you sure you want to mark user "${name}" as Resigned? This will place them in the offboarding queue for dual-admin asset return verification.`,
        { type: "warning", confirmText: "Resign" },
      ))
    )
      return;
    try {
      await userApi.resign(id);
      showToast(
        `User "${name}" has been marked as resigned. Assets are now pending dual-admin return verification.`,
        "success",
      );
      await loadUsers();
    } catch (e) {
      showToast(e.data?.error || "Failed to process resignation", "error");
    }
  };

  const handleToggleMfa = async (userId, name, action) => {
    let actionLabel = action === 'enable' ? 'enable' : action === 'disable' ? 'disable' : 'reset';
    if (
      !(await confirm(
        `${actionLabel.charAt(0).toUpperCase() + actionLabel.slice(1)} MFA`,
        `Are you sure you want to ${actionLabel} MFA for user "${name}"?`,
        { type: action === 'disable' ? 'danger' : 'warning', confirmText: actionLabel.charAt(0).toUpperCase() + actionLabel.slice(1) }
      ))
    )
      return;
    try {
      await userApi.toggleMfa({ userId, action });
      showToast(`MFA successfully ${action}d for ${name}!`, "success");
      await loadUsers();
    } catch (e) {
      showToast(e.data?.error || "Failed to update MFA settings", "error");
    }
  };

  const getInitials = (name) =>
    name
      ? name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
      : "??";
  const getRoleBadgeClass = (role) => {
    if (!role) return "bg-slate-100 text-slate-600";
    const n = role.toLowerCase();
    if (n.includes("admin")) return "bg-amber-100 text-amber-800";
    if (n.includes("manager") || n.includes("it"))
      return "bg-blue-100 text-blue-805";
    return "bg-slate-100 text-slate-600";
  };

  const selectedLocation = locations.find(
    (l) => String(l.id) === String(form.location_id),
  );
  const countryCode = selectedLocation?.country_code || "";

  return (
    <>
      {/* Stats Strip: Balanced 4-Card KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        {/* KPI 1: Total Users */}
        <button
          type="button"
          onClick={() => {
            setActiveTab("users");
            setStatusFilter("All");
            setRoleFilter("");
            setPage(1);
          }}
          className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
            activeTab === "users" && statusFilter === "All" && !roleFilter
              ? "border-blue-300 ring-1 ring-blue-100"
              : "border-slate-200/90 hover:border-blue-300 hover:shadow-sm"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Total Users</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">
                {totalUsersCount.toLocaleString()}
              </p>
              <span className="hidden sm:inline text-[11px] font-medium text-slate-400">
                {locations.length} locations
              </span>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white shrink-0">
            <UsersIcon size={19} strokeWidth={2.2} />
          </div>
        </button>

        {/* KPI 2: Active Users */}
        <button
          type="button"
          onClick={() => {
            setActiveTab("users");
            setStatusFilter((prev) => (prev === "Active" ? "All" : "Active"));
            setPage(1);
          }}
          className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
            activeTab === "users" && statusFilter === "Active"
              ? "border-emerald-400 ring-1 ring-emerald-100"
              : "border-slate-200/90 hover:border-emerald-300 hover:shadow-sm"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Active Users</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">
                {activeCount.toLocaleString()}
              </p>
              <span className="hidden sm:inline text-[11px] font-semibold text-emerald-600 font-mono">
                {totalUsersCount > 0 ? Math.round((activeCount / totalUsersCount) * 100) : 0}%
              </span>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition group-hover:bg-emerald-600 group-hover:text-white shrink-0">
            <UserCheck size={19} strokeWidth={2.2} />
          </div>
        </button>

        {/* KPI 3: MFA Protected with Progress Bar */}
        <button
          type="button"
          onClick={() => {
            setActiveTab("users");
            setStatusFilter((prev) => (prev === "MFA Pending" ? "All" : "MFA Pending"));
            setPage(1);
          }}
          className={`group flex flex-col justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
            activeTab === "users" && statusFilter === "MFA Pending"
              ? "border-violet-400 ring-1 ring-violet-100"
              : "border-slate-200/90 hover:border-violet-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">MFA Protected</p>
              <div className="mt-1 flex items-baseline gap-2">
                <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 font-mono">
                  {mfaProtectedCount.toLocaleString()}
                </p>
                <span className="text-[11px] font-semibold text-violet-600 font-mono">{mfaPct}%</span>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition group-hover:bg-violet-600 group-hover:text-white shrink-0">
              <ShieldCheck size={18} strokeWidth={2.2} />
            </div>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${mfaPct}%` }}
            />
          </div>
        </button>

        {/* KPI 4: Resigned */}
        <button
          type="button"
          onClick={() => {
            setActiveTab("users");
            setStatusFilter((prev) => (prev === "Resigned" ? "All" : "Resigned"));
            setPage(1);
          }}
          className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition cursor-pointer ${
            activeTab === "users" && statusFilter === "Resigned"
              ? "border-amber-400 ring-1 ring-amber-100"
              : "border-slate-200/90 hover:border-amber-300 hover:shadow-sm"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Resigned</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="text-xl sm:text-2xl font-bold leading-none text-amber-600 font-mono">
                {resignedCount.toLocaleString()}
              </p>
              <span className="hidden sm:inline text-[11px] font-medium text-amber-600/80">Filter resigned</span>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition group-hover:bg-amber-500 group-hover:text-white shrink-0">
            <ShieldAlert size={19} strokeWidth={2.2} />
          </div>
        </button>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && isSuperAdmin && activeTab === "users" && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/60 bg-[#0B1730] px-4 py-2.5 text-white shadow-lg animate-tab-in">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#00B86B] px-1.5 text-[11px] font-bold text-white">
              {selectedIds.size}
            </span>
            <span>user{selectedIds.size > 1 ? "s" : ""} selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkMfa("enable")}
              className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30 border-none cursor-pointer"
            >
              Enable MFA
            </button>
            <button
              type="button"
              onClick={() => handleBulkMfa("disable")}
              className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30 border-none cursor-pointer"
            >
              Disable MFA
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg border border-white/20 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-xs flex-1 flex flex-col">
        {/* Navigation Tabs + View Switcher + Export CSV + Add User */}
        <SmoothTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          className="mb-3"
          tabs={[
            { id: "users", label: "All Users", count: totalUsersCount },
            { id: "offboarding", label: "Offboarding Queue", count: offboardQueue.length || resignedCount },
          ]}
          rightContent={
            <div className="flex items-center gap-2">
              <ViewModeSwitcher viewMode={viewMode} onChange={handleViewModeChange} />
              <button
                type="button"
                onClick={exportUsersCsv}
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                <Download size={14} className="text-slate-500" />
                Export CSV
              </button>
              {canAdd && (
                <button
                  className="group inline-flex items-center justify-center h-9 px-2.5 hover:px-3.5 rounded-xl text-xs font-semibold cursor-pointer border-none bg-[#0B1730] hover:bg-[#17284d] text-white transition-all duration-300 ease-out shrink-0 whitespace-nowrap overflow-hidden shadow-xs"
                  onClick={openAdd}
                  aria-label="Add User"
                >
                  <Plus size={17} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                  <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[110px] group-hover:opacity-100 group-hover:ml-1.5">
                    Add User
                  </span>
                </button>
              )}
            </div>
          }
        />

        {activeTab === "users" ? (
          <>
            {/* Desktop Filters Row */}
            <div className="hidden md:flex flex-wrap gap-2.5 items-center justify-between mb-3">
              {/* Search + Location + Role Filters */}
              <div className="flex items-center gap-2.5 flex-1">
                <div className="flex-1 max-w-md relative">
                  <div className="flex items-center gap-2 bg-slate-50/70 border border-slate-200 rounded-xl h-9 px-3 focus-within:bg-white focus-within:border-emerald-500 transition-colors">
                    <Search size={15} className="text-slate-400 shrink-0" />
                    <input
                      placeholder="Search users by name, email, or department..."
                      value={searchInput}
                      maxLength={100}
                      onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          setSearch(searchInput);
                          setPage(1);
                          setShowSuggestions(false);
                        }
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() =>
                        setTimeout(() => setShowSuggestions(false), 200)
                      }
                      className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                    />
                    {searchInput && (
                      <button
                        onClick={() => {
                          handleSearchInputChange("");
                        }}
                        className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer border-none bg-transparent"
                      >
                        <X size={14} />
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
                          <span className="text-[10px] text-emerald-600 font-bold tracking-wider uppercase">
                            {item.type}
                          </span>
                          <span className="text-sm text-slate-700 font-medium">
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {currentUser?.role?.name !== "Location Admin" && (
                  <SearchableSelect
                    options={[
                      { value: "", label: "All Locations" },
                      ...locations.map((l) => ({ value: l.id, label: l.name }))
                    ]}
                    value={locationFilter}
                    onChange={(val) => {
                      setLocationFilter(val);
                      setPage(1);
                    }}
                    className="w-[150px]"
                  />
                )}

                <SearchableSelect
                  options={[
                    { value: "", label: "All Roles" },
                    ...roles.map((r) => ({ value: r.id, label: r.name }))
                  ]}
                  value={roleFilter}
                  onChange={(val) => {
                    setRoleFilter(val);
                    setPage(1);
                  }}
                  className="w-[140px]"
                />
                {statusFilter !== "All" && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("All");
                      setPage(1);
                    }}
                    className="h-9 px-3 rounded-xl text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                  >
                    <span>{statusFilter}</span>
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Search & Filter Bar */}
            <div className="block md:hidden mb-4">
              <div className="flex items-center gap-2">
                <div className="flex-1 relative">
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs">
                    <Search size={16} className="text-slate-400 shrink-0" />
                    <input
                      placeholder="Search users..."
                      value={searchInput}
                      maxLength={100}
                      onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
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
                  className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border transition-all cursor-pointer shrink-0 text-xs font-semibold ${Boolean(locationFilter) || limit !== 10 || Boolean(search)
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
                    }`}
                  aria-label="Filter Users"
                  title="Filter Users"
                >
                  <SlidersHorizontal size={15} />
                  <span>Filter</span>
                  {(Boolean(locationFilter) || limit !== 10 || Boolean(search)) && (
                    <span className="w-4 h-4 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                      {(locationFilter ? 1 : 0) + (limit !== 10 ? 1 : 0) + (search ? 1 : 0)}
                    </span>
                  )}
                </button>
              </div>

              {/* Active Filter Badges on Mobile */}
              {(Boolean(locationFilter) || limit !== 10 || Boolean(search)) && (
                <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-0.5 text-xs">
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0">Filters:</span>
                  {search && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-medium shrink-0">
                      &quot;{search}&quot;
                      <button
                        onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }}
                        className="hover:text-emerald-950 border-none bg-transparent cursor-pointer p-0"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                  {locationFilter && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-medium shrink-0">
                      {locations.find(l => String(l.id) === String(locationFilter))?.name || 'Location'}
                      <button
                        onClick={() => { setLocationFilter(''); setPage(1); }}
                        className="hover:text-emerald-950 border-none bg-transparent cursor-pointer p-0"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                  {limit !== 10 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium shrink-0">
                      {limit} per page
                      <button
                        onClick={() => { setLimit(10); setPage(1); }}
                        className="hover:text-slate-900 border-none bg-transparent cursor-pointer p-0"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setSearch('');
                      setSearchInput('');
                      setLocationFilter('');
                      setLimit(10);
                      setPage(1);
                    }}
                    className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold underline shrink-0 border-none bg-transparent cursor-pointer ml-1"
                  >
                    Reset all
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              viewMode === "cards" ? <CardGridSkeleton cards={limit || 8} /> : <UsersListSkeleton rows={limit || 10} />
            ) : filtered.length === 0 ? (
              <div className="text-center py-14 px-5 text-slate-400 flex flex-col items-center justify-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <UsersIcon size={24} />
                </div>
                <p className="text-sm font-bold text-slate-800">No matching users found</p>
                <p className="mt-1 text-xs text-slate-500">Try adjusting your search query or filters.</p>
                {(search || locationFilter || roleFilter || statusFilter !== "All") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setSearchInput("");
                      setLocationFilter("");
                      setRoleFilter("");
                      setStatusFilter("All");
                      setPage(1);
                    }}
                    className="mt-3 rounded-lg bg-[#0D9488] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F766E] border-none cursor-pointer transition-colors"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* DESKTOP VIEW 1: Enterprise Table */}
                {viewMode === "table" && (
                <div className="hidden md:flex flex-col flex-1 min-h-0 overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="h-9 border-b border-slate-100 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                        {isSuperAdmin && (
                          <th className="w-9 pl-3 pr-1 py-2">
                            <input
                              type="checkbox"
                              checked={filtered.length > 0 && filtered.every((u) => selectedIds.has(u.id))}
                              onChange={toggleSelectAll}
                              aria-label="Select all users"
                              className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-[#059669]"
                            />
                          </th>
                        )}
                        <th className="px-3 py-2">User & Contact</th>
                        <th className="px-3 py-2">Department / Location</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">MFA Security</th>
                        <th className="px-3 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => setDrawerUser(u)}
                          className={`group cursor-pointer transition-colors duration-150 hover:bg-slate-50/90 ${
                            selectedIds.has(u.id) ? "bg-emerald-50/40" : ""
                          }`}
                        >
                          {isSuperAdmin && (
                            <td className="pl-3 pr-1 py-2.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={selectedIds.has(u.id)}
                                onChange={() => toggleRowSelect(u.id)}
                                aria-label={`Select ${u.name}`}
                                className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-[#059669]"
                              />
                            </td>
                          )}
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8.5 h-8.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-xs font-bold shrink-0">
                                {getInitials(u.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[13px] font-semibold text-slate-800 truncate">
                                    {u.name}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getRoleBadgeClass(u.role?.name)}`}
                                  >
                                    {u.role?.name || "User"}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap mt-0.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyToClipboard(u.email, "Email");
                                    }}
                                    className="inline-flex items-center gap-1 bg-transparent border-none p-0 text-slate-400 hover:text-emerald-600 cursor-pointer transition-colors"
                                  >
                                    <Mail size={12} className="shrink-0" /> {u.email}
                                  </button>
                                  {u.phone && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        copyToClipboard(u.phone, "Phone");
                                      }}
                                      className="inline-flex items-center gap-1 bg-transparent border-none p-0 text-slate-400 hover:text-emerald-600 cursor-pointer transition-colors"
                                    >
                                      <Phone size={12} className="shrink-0" /> {u.phone}
                                    </button>
                                  )}
                                  {u.reportingManager && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-50 text-slate-600 border border-slate-200/80">
                                      Mgr: {u.reportingManager.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="text-xs font-semibold text-slate-700">
                              {u.department || "—"}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {u.location?.name || "—"}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <StatusBadge status={u.status} />
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            {u.mfa_enabled ? (
                              u.mfa_configured ? (
                                <button
                                  type="button"
                                  disabled={!isSuperAdmin}
                                  onClick={() => isSuperAdmin && handleToggleMfa(u.id, u.name, 'disable')}
                                  className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80 transition border-none ${isSuperAdmin ? "cursor-pointer hover:bg-emerald-100" : "cursor-default"}`}
                                >
                                  <ShieldCheck size={13} />
                                  MFA Active
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!isSuperAdmin}
                                  onClick={() => isSuperAdmin && handleToggleMfa(u.id, u.name, 'disable')}
                                  className={`inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200/80 transition border-none animate-pulse ${isSuperAdmin ? "cursor-pointer hover:bg-amber-100" : "cursor-default"}`}
                                >
                                  <ShieldAlert size={13} />
                                  MFA Pending
                                </button>
                              )
                            ) : isSuperAdmin ? (
                              <button
                                type="button"
                                onClick={() => handleToggleMfa(u.id, u.name, 'enable')}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                              >
                                <ShieldCheck size={13} className="text-slate-400" />
                                Enable MFA
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                                Disabled
                              </span>
                            )}
                          </td>
                          <td className="relative px-3 py-2.5 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (openActionMenu?.user?.id === u.id) {
                                  setOpenActionMenu(null);
                                  return;
                                }
                                const rect = e.currentTarget.getBoundingClientRect();
                                const openUp = rect.bottom + 210 > window.innerHeight;
                                setOpenActionMenu({
                                  user: u,
                                  top: openUp ? undefined : rect.bottom + 4,
                                  bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
                                  right: window.innerWidth - rect.right,
                                });
                              }}
                              aria-label="User actions"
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

                {/* DESKTOP VIEW 2: Modern Card Grid */}
                {viewMode === "cards" && (
                  <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 py-1">
                    {filtered.map((u) => {
                      const checked = selectedIds.has(u.id);
                      return (
                        <div
                          key={u.id}
                          onClick={() => setDrawerUser(u)}
                          className={`group flex cursor-pointer flex-col rounded-2xl border p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md ${
                            checked
                              ? "border-[#059669] bg-emerald-50/20 ring-1 ring-emerald-400/40"
                              : "border-slate-200/90 bg-white"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            {isSuperAdmin ? (
                              <input
                                type="checkbox"
                                checked={checked}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleRowSelect(u.id)}
                                className="mt-0.5 h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-[#059669]"
                              />
                            ) : <span />}
                            <StatusBadge status={u.status} />
                          </div>

                          <div className="mt-3 flex flex-col items-center text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-sm font-bold ring-4 ring-slate-50">
                              {getInitials(u.name)}
                            </div>
                            <h4 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-[#059669] truncate max-w-full">
                              {u.name}
                            </h4>
                            <div className="mt-1">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getRoleBadgeClass(u.role?.name)}`}>
                                {u.role?.name || "User"}
                              </span>
                            </div>
                            <p className="mt-1.5 truncate max-w-full text-[11px] text-slate-500">{u.email}</p>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-center text-[11px]">
                            <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                              <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Dept</span>
                              <span className="truncate block font-semibold text-slate-700">{u.department || "—"}</span>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                              <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Location</span>
                              <span className="truncate block font-semibold text-slate-700">{u.location?.name || "—"}</span>
                            </div>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                            {isSuperAdmin ? (
                              <button
                                type="button"
                                onClick={() => handleToggleMfa(u.id, u.name, u.mfa_enabled ? "disable" : "enable")}
                                className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                                  u.mfa_enabled
                                    ? "border-emerald-200 bg-emerald-50 text-[#059669] hover:bg-emerald-100"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-[#059669]"
                                }`}
                              >
                                {u.mfa_enabled ? (u.mfa_configured ? "MFA Active" : "MFA Pending") : "Enable MFA"}
                              </button>
                            ) : (
                              <span className="flex-1 text-center text-[11px] font-medium text-slate-400">
                                {u.mfa_enabled ? "MFA Enabled" : "MFA Off"}
                              </span>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(u)}
                                aria-label="Edit user"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                              >
                                <Pencil size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* DESKTOP VIEW 3: Split Directory (Master-Detail) */}
                {viewMode === "split" && (() => {
                  const activeSplitUser =
                    filtered.find((u) => u.id === splitSelectedId) || filtered[0];
                  return (
                    <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden flex-1 min-h-[420px]">
                      <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto bg-white">
                        {filtered.map((u) => {
                          const isSelected = activeSplitUser?.id === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setSplitSelectedId(u.id)}
                              className={`flex w-full items-center gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-50/70 border-l-[3px] border-l-[#059669]"
                                  : "bg-white border-l-[3px] border-l-transparent hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-bold">
                                {getInitials(u.name)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-xs font-bold text-slate-900">{u.name}</span>
                                  <span
                                    className={`h-2 w-2 shrink-0 rounded-full ${
                                      u.status === "active" ? "bg-[#00B86B]" : "bg-amber-500"
                                    }`}
                                  />
                                </div>
                                <p className="truncate text-[11px] text-slate-500">
                                  {u.department || "—"} • {u.location?.name || "—"}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5 overflow-y-auto">
                        {activeSplitUser && (
                          <div className="flex flex-col gap-4">
                            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                              <div className="flex items-center gap-3.5">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-base font-bold">
                                  {getInitials(activeSplitUser.name)}
                                </div>
                                <div>
                                  <h3 className="text-base font-bold text-slate-900">{activeSplitUser.name}</h3>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getRoleBadgeClass(activeSplitUser.role?.name)}`}>
                                      {activeSplitUser.role?.name || "User"}
                                    </span>
                                    <StatusBadge status={activeSplitUser.status} />
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => openEdit(activeSplitUser)}
                                    className="rounded-xl bg-[#0B1730] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#17284d] border-none cursor-pointer"
                                  >
                                    Edit Profile
                                  </button>
                                )}
                                {activeSplitUser.status === "active" && canResign && (
                                  <button
                                    type="button"
                                    onClick={() => handleResign(activeSplitUser.id, activeSplitUser.name)}
                                    className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 cursor-pointer"
                                  >
                                    Resign
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Email Address</span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(activeSplitUser.email, "Email")}
                                    className="text-[11px] font-semibold text-[#059669] hover:underline border-none bg-transparent cursor-pointer"
                                  >
                                    Copy
                                  </button>
                                </div>
                                <p className="mt-1 text-xs font-semibold text-slate-800 truncate">{activeSplitUser.email}</p>
                              </div>
                              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Phone Number</span>
                                  {activeSplitUser.phone && (
                                    <button
                                      type="button"
                                      onClick={() => copyToClipboard(activeSplitUser.phone, "Phone")}
                                      className="text-[11px] font-semibold text-[#059669] hover:underline border-none bg-transparent cursor-pointer"
                                    >
                                      Copy
                                    </button>
                                  )}
                                </div>
                                <p className="mt-1 text-xs font-semibold text-slate-800">{activeSplitUser.phone || "—"}</p>
                              </div>
                              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Department</span>
                                <p className="mt-1 text-xs font-semibold text-slate-800">{activeSplitUser.department || "—"}</p>
                              </div>
                              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Office Location</span>
                                <p className="mt-1 text-xs font-semibold text-slate-800">{activeSplitUser.location?.name || "—"}</p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4">
                              <div>
                                <p className="text-xs font-bold text-slate-900">Multi-Factor Authentication (MFA)</p>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  {activeSplitUser.mfa_enabled
                                    ? activeSplitUser.mfa_configured
                                      ? "Account is protected with 2FA verification."
                                      : "MFA enabled — pending user setup."
                                    : "MFA is currently disabled."}
                                </p>
                              </div>
                              {isSuperAdmin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleMfa(
                                      activeSplitUser.id,
                                      activeSplitUser.name,
                                      activeSplitUser.mfa_enabled ? "disable" : "enable"
                                    )
                                  }
                                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                                    activeSplitUser.mfa_enabled
                                      ? "border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                                      : "border-none bg-[#059669] text-white hover:bg-[#047857]"
                                  }`}
                                >
                                  {activeSplitUser.mfa_enabled ? "Disable MFA" : "Enable MFA"}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Mobile Users Cards View */}
                <div className="block md:hidden space-y-2.5">
                  {filtered.map((u) => (
                    <div
                      key={u.id}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3 py-2.5 shadow-2xs flex flex-col transition-all"
                    >
                      {/* 1. Top Row: Avatar + Name + Status Badge & 3-Dot Action Menu */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <div className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {getInitials(u.name)}
                            </div>
                            <h4 className="text-[13.5px] font-bold text-slate-900 leading-snug tracking-tight truncate" title={u.name}>
                              {u.name}
                            </h4>
                            <StatusBadge status={u.status} className="!text-[10px] !px-1.5 !py-0.5 shrink-0" />
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold leading-none border inline-flex items-center ${getRoleBadgeClass(u.role?.name)}`}>
                              {u.role?.name || "User"}
                            </span>
                            {u.mfa_enabled ? (
                              u.mfa_configured ? (
                                <span className="text-[9.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-1.5 py-0.5 rounded-md leading-none inline-flex items-center">
                                  MFA Active
                                </span>
                              ) : (
                                <span className="text-[9.5px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 px-1.5 py-0.5 rounded-md leading-none inline-flex items-center animate-pulse">
                                  MFA Pending
                                </span>
                              )
                            ) : null}
                          </div>
                        </div>

                        {/* 3-Dot Action Menu */}
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() => setActiveActionMenuId(activeActionMenuId === u.id ? null : u.id)}
                            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                            aria-label="Actions"
                            title="Actions"
                          >
                            <MoreVertical size={14} />
                          </button>

                          {activeActionMenuId === u.id && (
                            <>
                              <div
                                className="fixed inset-0 z-40"
                                onClick={() => setActiveActionMenuId(null)}
                              />
                              <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                                {canEdit && (
                                  <button
                                    type="button"
                                    className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      openEdit(u);
                                    }}
                                  >
                                    <Pencil size={13.5} className="text-slate-400" />
                                    <span>Edit User</span>
                                  </button>
                                )}

                                {u.status === "active" && canResign && (
                                  <button
                                    type="button"
                                    className="w-full px-3 py-2 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      handleResign(u.id, u.name);
                                    }}
                                  >
                                    <AlertCircle size={13.5} className="text-amber-600" />
                                    <span>Resign User</span>
                                  </button>
                                )}

                                {isSuperAdmin && (
                                  <>
                                    {u.mfa_enabled ? (
                                      <>
                                        <button
                                          type="button"
                                          className="w-full px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors border-t border-slate-100"
                                          onClick={() => {
                                            setActiveActionMenuId(null);
                                            handleToggleMfa(u.id, u.name, 'disable');
                                          }}
                                        >
                                          <ShieldAlert size={13.5} className="text-rose-500" />
                                          <span>Disable MFA</span>
                                        </button>
                                        {u.mfa_configured && (
                                          <button
                                            type="button"
                                            className="w-full px-3 py-2 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors"
                                            onClick={() => {
                                              setActiveActionMenuId(null);
                                              handleToggleMfa(u.id, u.name, 'reset');
                                            }}
                                          >
                                            <RotateCcw size={13.5} className="text-amber-600" />
                                            <span>Reset MFA</span>
                                          </button>
                                        )}
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        className="w-full px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors border-t border-slate-100"
                                        onClick={() => {
                                          setActiveActionMenuId(null);
                                          handleToggleMfa(u.id, u.name, 'enable');
                                        }}
                                      >
                                        <ShieldCheck size={13.5} className="text-emerald-600" />
                                        <span>Enable MFA</span>
                                      </button>
                                    )}
                                  </>
                                )}

                                {canDelete && (
                                  <button
                                    type="button"
                                    className="w-full px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-none bg-transparent transition-colors border-t border-slate-100"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      handleDelete(u.id, u.name);
                                    }}
                                  >
                                    <Trash2 size={13.5} className="text-rose-500" />
                                    <span>Delete User</span>
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Contact identity sub-row (Email + Phone) */}
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                        <Mail size={12} className="text-slate-400 shrink-0" />
                        <span className="truncate">{u.email}</span>
                        {u.phone && (
                          <>
                            <span className="text-slate-300 shrink-0">•</span>
                            <Phone size={11} className="text-slate-400 shrink-0" />
                            <span className="shrink-0">{u.phone}</span>
                          </>
                        )}
                      </div>

                      {/* 2. Metadata Info Block: 2x2 Structured Grid */}
                      <div className="mt-2 pt-2 border-t border-slate-100/90 flex flex-col gap-1.5">
                        {/* Row 1: Department & Location */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                              Department
                            </span>
                            <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                              {u.department || '—'}
                            </span>
                          </div>
                          <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                              Location
                            </span>
                            <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                              {u.location?.name || '—'}
                            </span>
                          </div>
                        </div>

                        {/* Row 2: Manager & Phone */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                              Manager
                            </span>
                            <span className="text-[11.5px] truncate block leading-tight">
                              {u.reportingManager ? (
                                <span className="text-slate-800 font-semibold">{u.reportingManager.name}</span>
                              ) : (
                                <span className="text-slate-400 italic font-normal">None</span>
                              )}
                            </span>
                          </div>
                          <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                              Phone
                            </span>
                            <span className="text-[11.5px] truncate block leading-tight">
                              {u.phone ? (
                                <span className="text-slate-800 font-semibold">{u.phone}</span>
                              ) : (
                                <span className="text-slate-400 italic font-normal">—</span>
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
              limitOptions={viewMode === "cards" ? [4, 8, 12, 16] : [5, 10, 15, 20]}
              itemLabel="users"
              className="mt-auto"
            />
          </>
        ) : (() => {
          const isLocAdmin = currentUser?.role_name === "Location Admin";
          const isGenAdmin =
            currentUser?.role_name === "Admin" ||
            currentUser?.role_name === "Super Admin" ||
            currentUser?.role_name === "General Admin";
          const filteredOffboard = offboardQueue.filter((item) => {
            if (offboardLocFilter && String(item.location_id) !== String(offboardLocFilter) && String(item.location?.id) !== String(offboardLocFilter)) {
              return false;
            }
            if (offboardSearch.trim()) {
              const q = offboardSearch.trim().toLowerCase();
              const hay = `${item.name || ""} ${item.employee_id || ""} ${item.department || ""} ${item.location?.name || ""}`.toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          });

          return (
            <div className="flex flex-col flex-1">
              {/* Offboarding Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
                <p className="text-xs text-slate-500">
                  Dual-admin asset return verification for <strong>resigned</strong> employees.
                </p>
                <div className="flex items-center gap-2 flex-1 justify-end max-w-xl">
                  <div className="flex-1 max-w-xs flex items-center gap-2 bg-slate-50/70 border border-slate-200 rounded-xl h-9 px-3 focus-within:bg-white focus-within:border-emerald-500 transition-colors">
                    <Search size={15} className="text-slate-400 shrink-0" />
                    <input
                      placeholder="Search offboarding queue..."
                      value={offboardSearch}
                      onChange={(e) => setOffboardSearch(e.target.value)}
                      className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                    />
                    {offboardSearch && (
                      <button
                        type="button"
                        onClick={() => setOffboardSearch("")}
                        className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  {!isLocAdmin && (
                    <SearchableSelect
                      options={[
                        { value: "", label: "All Locations" },
                        ...locations.map((l) => ({ value: l.id, label: l.name })),
                      ]}
                      value={offboardLocFilter}
                      onChange={setOffboardLocFilter}
                      className="w-[150px]"
                    />
                  )}
                </div>
              </div>

              {loadingOffboard ? (
                viewMode === "cards" ? <CardGridSkeleton cards={4} /> : <UsersListSkeleton rows={5} />
              ) : filteredOffboard.length === 0 ? (
                <div className="text-center py-14 px-5 text-slate-400 flex flex-col items-center justify-center">
                  <ShieldAlert size={44} className="mb-3 opacity-40" />
                  <p className="text-sm font-semibold text-slate-700">No pending exit clearances</p>
                  <p className="text-xs text-slate-400 mt-1">All resigned users have completed their asset returns.</p>
                </div>
              ) : (
                <>
                  {/* DESKTOP TABLE VIEW */}
                  {viewMode === "table" && (
                    <div className="hidden md:flex flex-col flex-1 overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="h-9 border-b border-slate-100 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-3 py-2">Employee</th>
                            <th className="px-3 py-2">Department / Location</th>
                            <th className="px-3 py-2">Pending Assets</th>
                            <th className="px-3 py-2">Clearance Status</th>
                            <th className="px-3 py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredOffboard.map((item) => {
                            const pendingAllocs = item.allocations || [];
                            const firstPending = pendingAllocs.find((a) =>
                              isLocAdmin ? !a.verified_by_location_admin : !a.verified_by_general_admin
                            );
                            return (
                              <tr
                                key={item.id}
                                onClick={() => setDrawerUser(item)}
                                className="group cursor-pointer hover:bg-slate-50/90 transition-colors"
                              >
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8.5 h-8.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center text-xs font-bold shrink-0">
                                      {getInitials(item.name)}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[13px] font-semibold text-slate-900 truncate">{item.name}</span>
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                          Resigned
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                        ID: {item.employee_id || "—"}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap">
                                  <div className="text-xs font-semibold text-slate-700">{item.department || "—"}</div>
                                  <div className="text-[11px] text-slate-400">{item.location?.name || "Global"}</div>
                                </td>
                                <td className="px-3 py-2.5">
                                  {pendingAllocs.length > 0 ? (
                                    <div className="flex flex-col gap-1">
                                      {pendingAllocs.map((alloc) => (
                                        <div key={alloc.id} className="flex items-center gap-2 text-xs">
                                          <span className="font-semibold text-slate-800">{alloc.asset?.name}</span>
                                          <span className="text-[10.5px] font-mono text-slate-400">({alloc.asset?.asset_tag})</span>
                                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${alloc.verified_by_location_admin ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                            Loc: {alloc.verified_by_location_admin ? "✓" : "Pending"}
                                          </span>
                                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${alloc.verified_by_general_admin ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                            Gen: {alloc.verified_by_general_admin ? "✓" : "Pending"}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-400 italic">No pending assets</span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap">
                                  {pendingAllocs.length === 0 ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      ✓ Ready for Clearance
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                      {pendingAllocs.length} asset{pendingAllocs.length > 1 ? "s" : ""} pending
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                                  {firstPending && (isLocAdmin || isGenAdmin) ? (
                                    <button
                                      type="button"
                                      onClick={() => handleVerifyReturn(firstPending.id)}
                                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white border-none cursor-pointer transition-colors"
                                    >
                                      Verify Return
                                    </button>
                                  ) : pendingAllocs.length > 0 ? (
                                    <span className="text-[11px] font-semibold text-slate-400">Verified by You</span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setDrawerUser(item)}
                                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border-none cursor-pointer transition-colors"
                                    >
                                      View
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* DESKTOP CARDS VIEW */}
                  {viewMode === "cards" && (
                    <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 py-1">
                      {filteredOffboard.map((item) => {
                        const pendingAllocs = item.allocations || [];
                        const firstPending = pendingAllocs.find((a) =>
                          isLocAdmin ? !a.verified_by_location_admin : !a.verified_by_general_admin
                        );
                        return (
                          <div
                            key={item.id}
                            onClick={() => setDrawerUser(item)}
                            className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center text-xs font-bold shrink-0">
                                {getInitials(item.name)}
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                pendingAllocs.length === 0
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}>
                                {pendingAllocs.length === 0 ? "Ready for Clearance" : `${pendingAllocs.length} Pending`}
                              </span>
                            </div>
                            <h4 className="mt-3 text-sm font-bold text-slate-900 truncate">{item.name}</h4>
                            <p className="mt-0.5 text-[11px] text-slate-500 font-mono">ID: {item.employee_id || "—"}</p>
                            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                              <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                                <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Dept</span>
                                <span className="truncate block font-semibold text-slate-700">{item.department || "—"}</span>
                              </div>
                              <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                                <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Location</span>
                                <span className="truncate block font-semibold text-slate-700">{item.location?.name || "Global"}</span>
                              </div>
                            </div>
                            {firstPending && (isLocAdmin || isGenAdmin) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleVerifyReturn(firstPending.id);
                                }}
                                className="mt-3 w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold border-none cursor-pointer transition-colors"
                              >
                                Verify Return ({firstPending.asset?.asset_tag})
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* DESKTOP SPLIT VIEW */}
                  {viewMode === "split" && (() => {
                    const activeItem = filteredOffboard.find((i) => i.id === splitSelectedId) || filteredOffboard[0];
                    const activeAllocs = activeItem?.allocations || [];
                    return (
                      <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden flex-1 min-h-[420px]">
                        <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto bg-white">
                          {filteredOffboard.map((item) => {
                            const isSelected = activeItem?.id === item.id;
                            const count = item.allocations?.length || 0;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setSplitSelectedId(item.id)}
                                className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                                  isSelected
                                    ? "bg-emerald-50/70 border-l-[3px] border-l-[#059669]"
                                    : "bg-white border-l-[3px] border-l-transparent hover:bg-slate-50"
                                }`}
                              >
                                <div className="min-w-0">
                                  <span className="truncate block text-xs font-bold text-slate-900">{item.name}</span>
                                  <p className="truncate text-[11px] text-slate-500 mt-0.5">
                                    {item.department || "—"} • {item.location?.name || "Global"}
                                  </p>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                  count === 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                                }`}>
                                  {count === 0 ? "Cleared" : `${count} pending`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5 overflow-y-auto">
                          {activeItem && (
                            <div className="space-y-4">
                              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs flex items-center justify-between gap-3">
                                <div>
                                  <h3 className="text-base font-bold text-slate-900">{activeItem.name}</h3>
                                  <p className="text-xs text-slate-500 mt-0.5">
                                    Emp ID: {activeItem.employee_id || "—"} • {activeItem.department || "—"} • {activeItem.location?.name || "Global"}
                                  </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  Resigned
                                </span>
                              </div>
                              {activeAllocs.length > 0 ? (
                                <div className="space-y-2.5">
                                  {activeAllocs.map((alloc) => {
                                    const alreadyVerified = isLocAdmin ? alloc.verified_by_location_admin : alloc.verified_by_general_admin;
                                    const canVerify = (isLocAdmin && !alloc.verified_by_location_admin) || (isGenAdmin && !alloc.verified_by_general_admin);
                                    return (
                                      <div key={alloc.id} className="rounded-xl border border-slate-200/80 bg-white p-4 flex items-center justify-between gap-3">
                                        <div>
                                          <div className="text-sm font-bold text-slate-800">{alloc.asset?.name}</div>
                                          <div className="text-xs text-slate-400 font-mono">{alloc.asset?.asset_tag} • {alloc.asset?.brand}</div>
                                          <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                                            <span className={alloc.verified_by_location_admin ? "text-emerald-600 font-semibold" : "text-slate-400"}>
                                              Location Admin: {alloc.verified_by_location_admin ? "✓ Verified" : "Pending"}
                                            </span>
                                            <span>•</span>
                                            <span className={alloc.verified_by_general_admin ? "text-emerald-600 font-semibold" : "text-slate-400"}>
                                              General Admin: {alloc.verified_by_general_admin ? "✓ Verified" : "Pending"}
                                            </span>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          disabled={!canVerify}
                                          onClick={() => handleVerifyReturn(alloc.id)}
                                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                            alreadyVerified
                                              ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                                              : canVerify
                                                ? "bg-emerald-600 hover:bg-emerald-700 text-white border-none cursor-pointer"
                                                : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                                          }`}
                                        >
                                          {alreadyVerified ? "Verified by You" : "Verify Return"}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-700">
                                  All assigned assets have been returned and verified. Ready for clearance.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* MOBILE VIEW */}
                  <div className="block md:hidden space-y-2.5">
                    {filteredOffboard.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setDrawerUser(item)}
                        className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 text-sm">{item.name}</div>
                          <div className="text-xs text-slate-400">{item.department || "—"} • {item.location?.name || "Global"}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {item.allocations?.length || 0} pending
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </div>

      {/* Mobile Filter Drawer Sheet Modal */}
      <Modal
        isOpen={showMobileFilterSheet}
        onClose={() => setShowMobileFilterSheet(false)}
        title="Filter Users"
        size="md"
        overflowVisible={true}
        footer={
          <div className="flex gap-2 w-full">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSearchInput('');
                setLocationFilter('');
                setLimit(10);
                setPage(1);
                setShowMobileFilterSheet(false);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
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
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border-none bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors cursor-pointer shadow-xs"
            >
              Apply Filters
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Search input */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Search User</label>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search by name, email, department..."
                value={searchInput}
                maxLength={100}
                onChange={(e) => handleSearchInputChange(e.target.value.replace(/[^a-zA-Z0-9\s]/g, ''))}
                className="w-full bg-transparent border-none outline-none text-xs sm:text-sm text-slate-800 placeholder-slate-400"
              />
              {searchInput && (
                <button
                  onClick={() => handleSearchInputChange('')}
                  className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer p-0.5"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Location Filter */}
          {currentUser?.role?.name !== "Location Admin" && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Location</label>
              <SearchableSelect
                options={[
                  { value: "", label: "All Locations" },
                  ...locations.map((l) => ({ value: l.id, label: l.name }))
                ]}
                value={locationFilter}
                onChange={(val) => {
                  setLocationFilter(val);
                  setPage(1);
                }}
                className="w-full"
              />
            </div>
          )}

          {/* Per Page Limit */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Users Per Page</label>
            <SearchableSelect
              options={[
                { value: 5, label: "5 per page" },
                { value: 10, label: "10 per page" },
                { value: 20, label: "20 per page" },
                { value: 50, label: "50 per page" }
              ]}
              value={limit}
              onChange={(val) => {
                setLimit(val);
                setPage(1);
              }}
              className="w-full"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingUser ? "Edit User" : "Add User"}
        size="lg"
        footer={
          <div className="flex justify-end gap-2 sm:gap-2.5 w-full sm:w-auto">
            <button
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
              onClick={() => setShowModal(false)}
            >
              Cancel
            </button>
            <button
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-xs"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        }
      >
        <div className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Employee ID
              </label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                value={form.employee_id || ""}
                maxLength={30}
                onChange={(e) =>
                  setForm({
                    ...form,
                    employee_id: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""),
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Full Name *
              </label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                value={form.name || ""}
                maxLength={30}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value.replace(/[^a-zA-Z\s'-]/g, ""),
                  })
                }
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Email *
              </label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                type="email"
                placeholder="name@company.com"
                maxLength={100}
                value={form.email || ""}
                onChange={(e) => setForm({ ...form, email: sanitizeEmailInput(e.target.value) })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Phone
              </label>
              <div className="flex gap-2">
                {countryCode && (
                  <span className="inline-flex items-center px-3.5 border border-slate-200 bg-slate-50 text-slate-600 rounded-xl text-xs sm:text-sm font-semibold select-none">
                    {countryCode}
                  </span>
                )}
                <input
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                  placeholder={
                    countryCode === "+91" ? "e.g. 9876543210" : "e.g. 567361461"
                  }
                  value={form.phone || ""}
                  onChange={(e) => {
                    let cleaned = e.target.value.replace(/\D/g, "");
                    if (countryCode === "+91") {
                      cleaned = cleaned.slice(0, 10);
                      if (cleaned.length > 0 && parseInt(cleaned[0]) < 6) return;
                    } else {
                      cleaned = cleaned.slice(0, 12);
                    }
                    setForm({ ...form, phone: cleaned });
                  }}
                />
              </div>
            </div>
          </div>

          {!editingUser && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Password *
              </label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                type="password"
                maxLength={100}
                value={form.password || ""}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Role *
              </label>
              <SearchableSelect
                options={roles.map((r) => ({ value: r.id, label: r.name }))}
                value={form.role_id || ""}
                placeholder="Select Role"
                onChange={(val) => {
                  const defaults = applyRoleLocationDefaults(
                    val,
                    form.location_id,
                    form,
                  );
                  setForm({
                    ...form,
                    role_id: val,
                    ...defaults,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Location
              </label>
              <SearchableSelect
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                value={form.location_id || ""}
                placeholder="Select Location"
                onChange={(val) => {
                  const defaults = applyRoleLocationDefaults(
                    form.role_id,
                    val,
                    form,
                  );
                  setForm({
                    ...form,
                    location_id: val,
                    ...defaults,
                  });
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Department
              </label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                value={form.department || ""}
                maxLength={50}
                onChange={(e) =>
                  setForm({
                    ...form,
                    department: e.target.value.replace(/[^a-zA-Z0-9\s-]/g, ""),
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Designation
              </label>
              <input
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder-slate-400 transition-all"
                value={form.designation || ""}
                maxLength={50}
                onChange={(e) =>
                  setForm({
                    ...form,
                    designation: e.target.value.replace(/[^a-zA-Z0-9\s-]/g, ""),
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Reporting Manager
              </label>
              <SearchableSelect
                options={
                  isLocationAdmin && currentUser?.id
                    ? [{ value: currentUser.id, label: `${currentUser.name} (${currentUser.role_name || "Location Admin"}) - ${currentUser.email}` }]
                    : roles.find((r) => String(r.id) === String(form.role_id))?.name === "Location Admin"
                      ? [{ value: editingUser ? editingUser.id : "self", label: editingUser ? `${editingUser.name} (Self)` : "Self (Same User)" }]
                      : managers
                        .filter((m) => String(m.id) !== String(editingUser?.id))
                        .map((m) => ({
                          value: m.id,
                          label: `${m.name} (${m.role?.name || m.designation || "No Designation"}) - ${m.email}`,
                        }))
                }
                value={form.reporting_manager_id || ""}
                disabled={isLocationAdmin || roles.find((r) => String(r.id) === String(form.role_id))?.name === "Location Admin"}
                placeholder="Select Reporting Manager"
                onChange={(val) =>
                  setForm({ ...form, reporting_manager_id: val })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                General Manager
              </label>
              <SearchableSelect
                options={
                  adminUser
                    ? [{ value: adminUser.id, label: `${adminUser.name} (${adminUser.role?.name || "Admin"}) - ${adminUser.email}` }]
                    : managers.map((m) => ({
                      value: m.id,
                      label: `${m.name} (${m.role?.name || m.designation || "No Designation"}) - ${m.email}`,
                    }))
                }
                value={form.general_manager_id || (adminUser ? adminUser.id : "")}
                disabled={true}
                placeholder="Select General Manager"
                onChange={(val) => setForm({ ...form, general_manager_id: val })}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Desktop Row Action Menu Portal */}
      {renderActionMenu?.user && typeof document !== "undefined" && createPortal(
        <div
          className={`fixed inset-0 z-[500] ${actionMenuVisible ? "pointer-events-auto" : "pointer-events-none"}`}
          onClick={() => setOpenActionMenu(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              top: renderActionMenu.top !== undefined ? `${renderActionMenu.top}px` : undefined,
              bottom: renderActionMenu.bottom !== undefined ? `${renderActionMenu.bottom}px` : undefined,
              right: `${renderActionMenu.right}px`,
            }}
            className={`fixed z-[501] w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl origin-top-right transform transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              actionMenuVisible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                const target = renderActionMenu.user;
                setOpenActionMenu(null);
                setDrawerUser(target);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
            >
              <Eye size={13} className="text-slate-400" />
              View Profile
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const target = renderActionMenu.user;
                  setOpenActionMenu(null);
                  openEdit(target);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
              >
                <Pencil size={13} className="text-slate-400" />
                Edit User
              </button>
            )}
            {isSuperAdmin && renderActionMenu.user.mfa_enabled && renderActionMenu.user.mfa_configured && (
              <button
                type="button"
                onClick={() => {
                  const target = renderActionMenu.user;
                  setOpenActionMenu(null);
                  handleToggleMfa(target.id, target.name, 'reset');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
              >
                <RotateCcw size={13} className="text-slate-400" />
                Reset MFA
              </button>
            )}
            {renderActionMenu.user.status === "active" && canResign && (
              <button
                type="button"
                onClick={() => {
                  const target = renderActionMenu.user;
                  setOpenActionMenu(null);
                  handleResign(target.id, target.name);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 border-none bg-transparent cursor-pointer"
              >
                <ShieldAlert size={13} className="text-amber-500" />
                Resign / Offboard
              </button>
            )}
            {canDelete && (
              <>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    const target = renderActionMenu.user;
                    setOpenActionMenu(null);
                    handleDelete(target.id, target.name);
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

      {/* Slide-Over User Profile Drawer (View Page) */}
      {renderDrawerUser && typeof document !== "undefined" && createPortal(
        <div className={`fixed inset-0 z-[500] flex justify-end ${drawerVisible ? "pointer-events-auto" : "pointer-events-none"}`}>
          <div
            onClick={() => setDrawerUser(null)}
            className={`fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-[380ms] ease-out ${
              drawerVisible ? "opacity-100" : "opacity-0"
            }`}
          />
          <aside
            className={`relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl transform transition-transform duration-[380ms] ease-[cubic-bezier(0.16,1,0.36,1)] ${
              drawerVisible ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-sm font-bold text-slate-900">User Profile</h3>
              <button
                type="button"
                onClick={() => setDrawerUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-lg font-bold">
                  {getInitials(renderDrawerUser.name)}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-900">{renderDrawerUser.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getRoleBadgeClass(renderDrawerUser.role?.name)}`}>
                      {renderDrawerUser.role?.name || "User"}
                    </span>
                    <StatusBadge status={renderDrawerUser.status} />
                  </div>
                </div>
              </div>

              {/* Contact & Organization Details */}
              <div className="mt-5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(renderDrawerUser.email, "Email")}
                    className="flex items-center gap-1.5 font-semibold text-slate-800 hover:text-emerald-600 border-none bg-transparent p-0 cursor-pointer"
                  >
                    <span className="truncate">{renderDrawerUser.email}</span>
                    <Copy size={12} className="shrink-0 text-slate-400" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Phone</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(renderDrawerUser.phone, "Phone")}
                    className="flex items-center gap-1.5 font-semibold text-slate-800 hover:text-emerald-600 border-none bg-transparent p-0 cursor-pointer"
                  >
                    <span>{renderDrawerUser.phone || "—"}</span>
                    {renderDrawerUser.phone && <Copy size={12} className="shrink-0 text-slate-400" />}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Employee ID</span>
                  <span className="font-semibold text-slate-800">{renderDrawerUser.employee_id || "—"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Department</span>
                  <span className="font-semibold text-slate-800">{renderDrawerUser.department || "—"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Designation</span>
                  <span className="font-semibold text-slate-800">{renderDrawerUser.designation || "—"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Location</span>
                  <span className="font-semibold text-slate-800">{renderDrawerUser.location?.name || "—"}</span>
                </div>
                {renderDrawerUser.reportingManager && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Reporting Manager</span>
                    <span className="font-semibold text-slate-800">{renderDrawerUser.reportingManager.name}</span>
                  </div>
                )}
                {renderDrawerUser.generalManager && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">General Manager</span>
                    <span className="font-semibold text-slate-800">{renderDrawerUser.generalManager.name}</span>
                  </div>
                )}
              </div>

              {/* MFA Security Card */}
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${renderDrawerUser.mfa_enabled ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Two-Factor Auth (MFA)</p>
                    <p className="text-[11px] text-slate-500">
                      {renderDrawerUser.mfa_enabled
                        ? renderDrawerUser.mfa_configured
                          ? "Protected by authenticator app"
                          : "Enabled — pending user setup"
                        : "Not enabled"}
                    </p>
                  </div>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = renderDrawerUser;
                      setDrawerUser(null);
                      handleToggleMfa(target.id, target.name, target.mfa_enabled ? "disable" : "enable");
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 border-none ${
                      renderDrawerUser.mfa_enabled ? "bg-[#059669]" : "bg-slate-300"
                    }`}
                    aria-label="Toggle MFA"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                        renderDrawerUser.mfa_enabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                )}
              </div>

              {/* Assigned Assets */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Assigned Assets
                  </h4>
                  {renderDrawerUser.allocations?.length > 0 && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {renderDrawerUser.allocations.length}
                    </span>
                  )}
                </div>
                {renderDrawerUser.allocations && renderDrawerUser.allocations.length > 0 ? (
                  <div className="space-y-2">
                    {renderDrawerUser.allocations.map((alloc) => (
                      <div
                        key={alloc.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">
                            {alloc.asset?.name || "Asset"}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate">
                            {alloc.asset?.asset_tag || "—"}
                            {alloc.asset?.type ? ` • ${alloc.asset.type}` : ""}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            renderDrawerUser.status === "resigned"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {renderDrawerUser.status === "resigned" ? "Pending Return" : "Assigned"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-3 py-3 text-center text-xs italic text-slate-400">
                    No assets assigned
                  </p>
                )}
              </div>
            </div>

            {/* Footer Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerUser;
                    setDrawerUser(null);
                    openEdit(target);
                  }}
                  className="flex-1 rounded-xl bg-[#0B1730] px-3 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                >
                  Edit User
                </button>
              )}
              {isSuperAdmin && renderDrawerUser.mfa_enabled && renderDrawerUser.mfa_configured && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerUser;
                    setDrawerUser(null);
                    handleToggleMfa(target.id, target.name, "reset");
                  }}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Reset MFA
                </button>
              )}
              {renderDrawerUser.status === "active" && canResign && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerUser;
                    setDrawerUser(null);
                    handleResign(target.id, target.name);
                  }}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer"
                >
                  Move to Offboarding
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
