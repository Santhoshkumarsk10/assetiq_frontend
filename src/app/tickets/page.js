'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import Modal from '@/components/Modal';
import ViewModeSwitcher from '@/components/ViewModeSwitcher';
import PaginationBar from '@/components/PaginationBar';
import { TicketsListSkeleton, CardGridSkeleton } from '@/components/ListSkeleton';
import StatusBadge from '@/components/StatusBadge';
import SearchableSelect from '@/components/SearchableSelect';
import { ticketApi } from '@/lib/api';
import { socket } from '@/lib/socket';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import {
  Search,
  Plus,
  Eye,
  UserCheck,
  UserPlus,
  CheckCircle,
  XCircle,
  X,
  User,
  MessageSquare,
  Send,
  AlertTriangle,
  ShieldAlert,
  Zap,
  FileText,
  Layers,
  Filter,
  SlidersHorizontal,
  ChevronDown,
  Download,
  MoreVertical,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

const CATEGORIES = [
  { value: 'hardware_malfunction', label: 'Hardware Malfunction' },
  { value: 'software_issue', label: 'Software Issue' },
  { value: 'lost_stolen', label: 'Lost / Stolen' },
  { value: 'physical_damage', label: 'Physical Damage' },
  { value: 'general_it', label: 'General IT' },
  { value: 'other', label: 'Other' }
];

const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' }
];

const RESOLUTION_TYPES = [
  { value: 'repaired', label: 'Repaired (Returned to active use)' },
  { value: 'replaced', label: 'Replaced (Old retired, new allocated)' },
  { value: 'retired', label: 'Retired (Old retired, allocation ended)' },
  { value: 'no_issue_found', label: 'No Issue Found' },
  { value: 'rejected', label: 'Rejected / Invalid Ticket' }
];

function PageSizeSelect({ value, onChange }) {
  return (
    <div className="relative inline-flex items-center shrink-0">
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Rows per page"
        className="appearance-none bg-slate-50 hover:bg-slate-100/90 text-slate-700 text-xs font-semibold rounded-xl pl-3 pr-7 py-1.5 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer transition-colors shadow-2xs"
      >
        <option value={5}>5 / page</option>
        <option value={10}>10 / page</option>
        <option value={25}>25 / page</option>
        <option value={50}>50 / page</option>
      </select>
      <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </div>
  );
}

function TablePagination({ currentPage, totalItems, limit, onPageChange, onLimitChange, currentItemsCount = 0 }) {
  const effectiveTotal = Math.max(Number(totalItems) || 0, Number(currentItemsCount) || 0);
  if (effectiveTotal === 0) return null;
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / limit));

  const getVisiblePages = (current, total) => {
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (current <= 3) {
      return [1, 2, 3, 4, 5];
    }
    if (current >= total - 2) {
      return [total - 4, total - 3, total - 2, total - 1, total];
    }
    return [current - 2, current - 1, current, current + 1, current + 2];
  };

  const visiblePages = getVisiblePages(currentPage, totalPages);

  return (
    <div className="border-t border-slate-100 p-3 sm:p-4 bg-white">
      {/* Desktop Pagination */}
      <div className="hidden sm:flex justify-between items-center gap-4">
        <div className="text-xs text-slate-500 font-medium">
          Showing <span className="font-semibold text-slate-700">{Math.min((currentPage - 1) * limit + 1, effectiveTotal)}</span> to{" "}
          <span className="font-semibold text-slate-700">{Math.min(currentPage * limit, effectiveTotal)}</span> of{" "}
          <span className="font-semibold text-slate-700">{effectiveTotal}</span> tickets
        </div>
        <div className="flex items-center gap-3">
          <PageSizeSelect
            value={limit}
            onChange={(newLimit) => {
              onLimitChange(newLimit);
              onPageChange(1);
            }}
          />
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button 
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors" 
                onClick={() => onPageChange(Math.max(currentPage - 1, 1))} 
                disabled={currentPage === 1}
              >
                Prev
              </button>
              {visiblePages.map(p => (
                <button 
                  key={p} 
                  type="button"
                  className={currentPage === p 
                    ? "px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white cursor-pointer shadow-2xs" 
                    : "px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors"
                  } 
                  onClick={() => onPageChange(p)}
                >
                  {p}
                </button>
              ))}
              <button 
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors" 
                onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))} 
                disabled={currentPage === totalPages}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Pagination */}
      <div className="flex sm:hidden flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
          <span>
            {Math.min((currentPage - 1) * limit + 1, effectiveTotal)}-{Math.min(currentPage * limit, effectiveTotal)} of {effectiveTotal}
          </span>
          <PageSizeSelect
            value={limit}
            onChange={(newLimit) => {
              onLimitChange(newLimit);
              onPageChange(1);
            }}
          />
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <button 
              type="button"
              className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-center" 
              onClick={() => onPageChange(Math.max(currentPage - 1, 1))} 
              disabled={currentPage === 1}
            >
              Prev
            </button>
            <span className="text-xs font-semibold text-slate-600 px-2 whitespace-nowrap">
              {currentPage} / {totalPages}
            </span>
            <button 
              type="button"
              className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-center" 
              onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))} 
              disabled={currentPage === totalPages}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TicketsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  const permissions = user?.permissions || [];
  const canList = permissions.includes('ticket.list');
  const canAdd = permissions.includes('ticket.add');
  const canEdit = permissions.includes('ticket.edit');

  const userRole = user?.role || user?.role_name;
  const isSuperAdminOrAdmin = ['Super Admin', 'Admin'].includes(userRole);
  const isLocationAdmin = userRole === 'Location Admin';
  const isITAdmin = userRole === 'IT Admin';
  const isRegularUser = userRole === 'User';

  // List State
  const [tickets, setTickets] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [summary, setSummary] = useState(null);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [viewMode, setViewMode] = useState('table');
  const [splitSelectedId, setSplitSelectedId] = useState(null);
  const [drawerTicket, setDrawerTicket] = useState(null);
  const [renderDrawerTicket, setRenderDrawerTicket] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [openDesktopMenu, setOpenDesktopMenu] = useState(null);
  const [renderDesktopMenu, setRenderDesktopMenu] = useState(null);
  const [desktopMenuVisible, setDesktopMenuVisible] = useState(false);

  useEffect(() => {
    if (drawerTicket) {
      setRenderDrawerTicket(drawerTicket);
      setComments(drawerTicket.comments || []);
      const t1 = setTimeout(() => setDrawerVisible(true), 20);
      ticketApi.details(drawerTicket.id)
        .then((res) => {
          if (res?.ticket) {
            setRenderDrawerTicket(res.ticket);
            setComments(res.ticket.comments || []);
          }
        })
        .catch(() => {});
      return () => clearTimeout(t1);
    }
    setDrawerVisible(false);
    const t2 = setTimeout(() => setRenderDrawerTicket(null), 380);
    return () => clearTimeout(t2);
  }, [drawerTicket]);

  useEffect(() => {
    if (openDesktopMenu) {
      setRenderDesktopMenu(openDesktopMenu);
      const t1 = setTimeout(() => setDesktopMenuVisible(true), 16);
      return () => clearTimeout(t1);
    }
    setDesktopMenuVisible(false);
    const t2 = setTimeout(() => setRenderDesktopMenu(null), 180);
    return () => clearTimeout(t2);
  }, [openDesktopMenu]);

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

  const exportTicketsCsv = () => {
    const rows = [
      ['Ticket ID', 'Subject', 'Category', 'Priority', 'Status', 'Raised By', 'Assignee', 'Created'],
      ...tickets.map((tkt) => [
        tkt.ticket_no || '',
        tkt.title || '',
        getCategoryLabel(tkt.category) || '',
        tkt.priority || '',
        tkt.status || '',
        tkt.reporter?.name || '',
        tkt.assignee?.name || 'Unassigned',
        new Date(tkt.createdAt || tkt.created_at).toLocaleDateString(),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetcare_tickets.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported assetcare_tickets.csv', 'success');
  };

  // Modals
  const [showRaiseModal, setShowRaiseModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Focus Tickets & Data
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [myAssets, setMyAssets] = useState([]);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [availableReplacements, setAvailableReplacements] = useState([]);
  
  // Forms
  const [raiseForm, setRaiseForm] = useState({
    asset_id: '',
    category: 'general_it',
    priority: 'medium',
    title: '',
    description: ''
  });

  const [assignForm, setAssignForm] = useState({
    assigned_to: ''
  });

  const [resolveForm, setResolveForm] = useState({
    resolution_type: 'repaired',
    resolution_notes: '',
    replacement_asset_id: ''
  });

  const [cancelForm, setCancelForm] = useState({
    reason: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [otherCategory, setOtherCategory] = useState('');
  const commentsEndRef = useRef(null);

  // Scroll locking for modals & filter drawer
  useEffect(() => {
    if (showFilterSheet || showRaiseModal || showDetailsModal || showAssignModal || showResolveModal || showCancelModal) {
      lockScroll();
    } else {
      unlockScroll();
    }
    return () => unlockScroll();
  }, [showFilterSheet, showRaiseModal, showDetailsModal, showAssignModal, showResolveModal, showCancelModal]);

  // Load Tickets
  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ticketApi.list({
        page,
        limit,
        search: search || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        category: categoryFilter || undefined
      });
      setTickets(data.tickets || []);
      setAdmins(data.admins || []);
      setSummary(data.summary || null);
      if (data.pagination) {
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to load support tickets.', 'error');
    }
    setLoading(false);
  }, [page, limit, search, statusFilter, priorityFilter, categoryFilter, showToast]);

  const initialized = useRef(false);

  // Initial & Filter load
  useEffect(() => {
    const stored = sessionStorage.getItem("ticket_list_filters");
    if (stored) {
      try {
        const filters = JSON.parse(stored);
        if (filters.search !== undefined) {
          setSearch(filters.search);
          setSearchInput(filters.search);
        }
        if (filters.statusFilter !== undefined) setStatusFilter(filters.statusFilter);
        if (filters.priorityFilter !== undefined) setPriorityFilter(filters.priorityFilter);
        if (filters.categoryFilter !== undefined) setCategoryFilter(filters.categoryFilter);
        if (filters.page !== undefined) setPage(filters.page);
      } catch (e) {
        console.error(e);
      }
    }
    initialized.current = true;
  }, []);

  useEffect(() => {
    if (!initialized.current) return;
    const filters = {
      search,
      statusFilter,
      priorityFilter,
      categoryFilter,
      page
    };
    sessionStorage.setItem("ticket_list_filters", JSON.stringify(filters));
  }, [search, statusFilter, priorityFilter, categoryFilter, page]);

  useEffect(() => {
    loadTickets();
  }, [page, limit, search, statusFilter, priorityFilter, categoryFilter, loadTickets]);

  // Socket sync
  useEffect(() => {
    const handleTicketChange = () => {
      setTimeout(() => {
        loadTickets();
        if (selectedTicket) {
          refreshTicketDetails(selectedTicket.id);
        }
      }, 50);
    };

    socket.on('ticket_change', handleTicketChange);
    return () => {
      socket.off('ticket_change', handleTicketChange);
    };
  }, [loadTickets, selectedTicket]);

  // Load User Assets for Raise Modal
  const loadMyAssets = async () => {
    try {
      const data = await ticketApi.myAssets();
      setMyAssets(data.assets || []);
    } catch (e) {
      console.error(e);
      showToast('Failed to load eligible assets.', 'error');
    }
  };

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

  const handleResetFilters = () => {
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('');
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  const activeFilterCount = [statusFilter, priorityFilter, categoryFilter].filter(Boolean).length;

  // Open Raise Modal
  const openRaiseTicket = () => {
    loadMyAssets();
    setRaiseForm({
      asset_id: '',
      category: 'general_it',
      priority: 'medium',
      title: '',
      description: ''
    });
    setOtherCategory('');
    setShowRaiseModal(true);
  };

  const handleRaiseSubmit = async (e) => {
    e.preventDefault();
    if (!raiseForm.title.trim()) {
      showToast('Title is required.', 'error');
      return;
    }
    if (!raiseForm.description.trim()) {
      showToast('Description is required.', 'error');
      return;
    }
    if (raiseForm.category === 'other' && !otherCategory.trim()) {
      showToast('Please specify the category.', 'error');
      return;
    }

    const categoryValue = raiseForm.category === 'other'
      ? otherCategory.trim()
      : raiseForm.category;

    setSubmitting(true);
    try {
      await ticketApi.raise({
        asset_id: raiseForm.asset_id || null,
        category: categoryValue,
        priority: raiseForm.priority,
        title: raiseForm.title,
        description: raiseForm.description
      });
      showToast('Ticket raised successfully!', 'success');
      setShowRaiseModal(false);
      loadTickets();
    } catch (e) {
      showToast(e.data?.error || 'Failed to raise ticket.', 'error');
    }
    setSubmitting(false);
  };

  // Refresh details & comments
  const refreshTicketDetails = async (id) => {
    try {
      const res = await ticketApi.details(id);
      setSelectedTicket(res.ticket);
      setComments(res.ticket.comments || []);
      setAvailableReplacements(res.availableAssets || []);
    } catch (e) {
      console.error(e);
    }
  };

  const openViewDetails = async (ticket) => {
    setSelectedTicket(ticket);
    setComments(ticket.comments || []);
    setShowDetailsModal(true);
    await refreshTicketDetails(ticket.id);
  };

  const drawerCommentsEndRef = useRef(null);

  useEffect(() => {
    if ((showDetailsModal || drawerTicket) && commentsEndRef.current) {
      commentsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
    if (drawerTicket && drawerCommentsEndRef.current) {
      drawerCommentsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments, showDetailsModal, drawerTicket]);

  // Post manual comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    const targetTicket = selectedTicket || renderDrawerTicket;
    if (!newComment.trim() || !targetTicket) return;

    try {
      const data = await ticketApi.addComment({
        ticket_id: targetTicket.id,
        message: newComment
      });
      setComments(prev => [...prev, data.comment]);
      setNewComment('');
      setTimeout(() => {
        if (commentsEndRef.current) {
          commentsEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
        if (drawerCommentsEndRef.current) {
          drawerCommentsEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (e) {
      showToast(e.data?.error || 'Failed to post comment.', 'error');
    }
  };

  // Assign action
  const openAssign = (ticket) => {
    setSelectedTicket(ticket);
    setAssignForm({ assigned_to: ticket.assigned_to || '' });
    setShowAssignModal(true);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.assigned_to) {
      showToast('Please select an assignee.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await ticketApi.assign({
        id: selectedTicket.id,
        assigned_to: assignForm.assigned_to
      });
      showToast('Ticket assigned successfully.', 'success');
      setShowAssignModal(false);
      loadTickets();
      if (selectedTicket) refreshTicketDetails(selectedTicket.id);
    } catch (e) {
      showToast(e.data?.error || 'Failed to assign ticket.', 'error');
    }
    setSubmitting(false);
  };

  // Resolve action
  const openResolve = async (ticket) => {
    setSelectedTicket(ticket);
    setResolveForm({
      resolution_type: 'repaired',
      resolution_notes: '',
      replacement_asset_id: ''
    });
    setShowResolveModal(true);
    await refreshTicketDetails(ticket.id);
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (resolveForm.resolution_type === 'replaced' && !resolveForm.replacement_asset_id) {
      showToast('Please select a replacement asset.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await ticketApi.resolve({
        id: selectedTicket.id,
        resolution_type: resolveForm.resolution_type,
        resolution_notes: resolveForm.resolution_notes,
        replacement_asset_id: resolveForm.replacement_asset_id || undefined
      });
      showToast('Ticket marked as resolved!', 'success');
      setShowResolveModal(false);
      loadTickets();
      if (selectedTicket) refreshTicketDetails(selectedTicket.id);
    } catch (e) {
      showToast(e.data?.error || 'Failed to resolve ticket.', 'error');
    }
    setSubmitting(false);
  };

  // Close action
  const handleClose = async (ticket) => {
    if (!await confirm('Close Support Ticket', `Are you sure you want to close ticket ${ticket.ticket_no}?`)) return;
    try {
      await ticketApi.close(ticket.id);
      showToast('Ticket closed successfully.', 'success');
      loadTickets();
      if (selectedTicket && selectedTicket.id === ticket.id) refreshTicketDetails(ticket.id);
    } catch (e) {
      showToast(e.data?.error || 'Failed to close ticket.', 'error');
    }
  };

  // Cancel action
  const openCancel = (ticket) => {
    setSelectedTicket(ticket);
    setCancelForm({ reason: '' });
    setShowCancelModal(true);
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await ticketApi.cancel({
        id: selectedTicket.id,
        reason: cancelForm.reason
      });
      showToast('Ticket cancelled successfully.', 'success');
      setShowCancelModal(false);
      loadTickets();
      if (selectedTicket) refreshTicketDetails(selectedTicket.id);
    } catch (e) {
      showToast(e.data?.error || 'Failed to cancel ticket.', 'error');
    }
    setSubmitting(false);
  };

  const getCategoryLabel = (val) => CATEGORIES.find(c => c.value === val)?.label || val;
  const getPriorityLabel = (val) => PRIORITIES.find(p => p.value === val)?.label || val;

  const getPriorityColor = (prio) => {
    switch (prio) {
      case 'low': return 'bg-slate-100 text-slate-700';
      case 'medium': return 'bg-blue-100 text-blue-700';
      case 'high': return 'bg-amber-100 text-amber-700';
      case 'critical': return 'bg-rose-100 text-rose-700 font-semibold';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const totalTicketsCount = summary?.totalTicketsCount ?? total;
  const pendingTicketsCount = summary?.pendingTicketsCount ?? 0;
  const progressTicketsCount = summary?.progressTicketsCount ?? 0;
  const resolvedTicketsCount = summary?.resolvedTicketsCount ?? 0;
  const closedTicketsCount = summary?.closedTicketsCount ?? 0;

  const PRIORITY_LABELS = {
    low: "LOW",
    medium: "MEDIUM",
    high: "HIGH",
    critical: "CRITICAL"
  };
  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
  const STATUS_COLORS = {
    pending: "#f59e0b",
    in_progress: "#3b82f6",
    resolved: "#10b981",
    closed: "#64748b",
    cancelled: "#ef4444"
  };

  const priorityRawMap = summary?.ticketPriorityMap || {};
  const ticketPriorityBreakdown = Object.keys(priorityRawMap).map((key) => ({
    name: PRIORITY_LABELS[key] || key?.toUpperCase() || "MEDIUM",
    value: priorityRawMap[key],
  }));

  const ticketStatusBreakdown = [
    { name: "Pending", value: pendingTicketsCount },
    { name: "In Progress", value: progressTicketsCount },
    { name: "Resolved", value: resolvedTicketsCount },
    { name: "Closed", value: closedTicketsCount },
    { name: "Cancelled", value: summary?.cancelledTicketsCount || 0 }
  ].filter(item => item.value > 0);

  return (
    <>
      <div className="w-full space-y-4 sm:space-y-5 flex-1 flex flex-col">

        {/* Compact Single-Container Statistics Overview */}
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs p-2 sm:p-3">
          <div className="grid grid-cols-5 divide-x divide-slate-100">
            {/* Stat 1: Total */}
            <div
              onClick={() => { setStatusFilter(""); setPage(1); }}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 px-1 sm:px-3 py-1 sm:py-1.5 text-center sm:text-left min-w-0 rounded-xl cursor-pointer transition-all ${
                statusFilter === "" ? "bg-slate-100/90 ring-1 ring-slate-300" : "hover:bg-slate-50"
              }`}
            >
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-slate-100 text-slate-700 border border-slate-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                <FileText size={15} className="sm:w-5 sm:h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[9px] sm:text-xs font-medium text-slate-500 truncate">Total</span>
                <div className="text-xs sm:text-xl font-bold text-slate-900 tracking-tight leading-tight mt-0.5 font-mono">
                  {totalTicketsCount.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Stat 2: Pending */}
            <div
              onClick={() => { setStatusFilter("pending"); setPage(1); }}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 px-1 sm:px-3 py-1 sm:py-1.5 text-center sm:text-left min-w-0 rounded-xl cursor-pointer transition-all ${
                statusFilter === "pending" ? "bg-amber-50 ring-1 ring-amber-300" : "hover:bg-slate-50"
              }`}
            >
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                <AlertTriangle size={15} className="sm:w-5 sm:h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[9px] sm:text-xs font-medium text-slate-500 truncate">Pending</span>
                <div className="text-xs sm:text-xl font-bold text-amber-700 tracking-tight leading-tight mt-0.5 font-mono">
                  {pendingTicketsCount.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Stat 3: In Progress */}
            <div
              onClick={() => { setStatusFilter("in_progress"); setPage(1); }}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 px-1 sm:px-3 py-1 sm:py-1.5 text-center sm:text-left min-w-0 rounded-xl cursor-pointer transition-all ${
                statusFilter === "in_progress" ? "bg-blue-50 ring-1 ring-blue-300" : "hover:bg-slate-50"
              }`}
            >
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                <Zap size={15} className="sm:w-5 sm:h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[9px] sm:text-xs font-medium text-slate-500 truncate">Progress</span>
                <div className="text-xs sm:text-xl font-bold text-blue-700 tracking-tight leading-tight mt-0.5 font-mono">
                  {progressTicketsCount.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Stat 4: Resolved */}
            <div
              onClick={() => { setStatusFilter("resolved"); setPage(1); }}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 px-1 sm:px-3 py-1 sm:py-1.5 text-center sm:text-left min-w-0 rounded-xl cursor-pointer transition-all ${
                statusFilter === "resolved" ? "bg-emerald-50 ring-1 ring-emerald-300" : "hover:bg-slate-50"
              }`}
            >
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                <CheckCircle size={15} className="sm:w-5 sm:h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[9px] sm:text-xs font-medium text-slate-500 truncate">Resolved</span>
                <div className="text-xs sm:text-xl font-bold text-emerald-700 tracking-tight leading-tight mt-0.5 font-mono">
                  {resolvedTicketsCount.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Stat 5: Closed */}
            <div
              onClick={() => { setStatusFilter("closed"); setPage(1); }}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 px-1 sm:px-3 py-1 sm:py-1.5 text-center sm:text-left min-w-0 rounded-xl cursor-pointer transition-all ${
                statusFilter === "closed" ? "bg-slate-200 ring-1 ring-slate-400" : "hover:bg-slate-50"
              }`}
            >
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-slate-200 text-slate-600 border border-slate-300/70 flex items-center justify-center shrink-0 shadow-2xs">
                <CheckCircle size={15} className="sm:w-5 sm:h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[9px] sm:text-xs font-medium text-slate-500 truncate">Closed</span>
                <div className="text-xs sm:text-xl font-bold text-slate-700 tracking-tight leading-tight mt-0.5 font-mono">
                  {closedTicketsCount.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div className="p-4 sm:p-5 border border-slate-100 rounded-2xl bg-white space-y-3 sm:space-y-4 shadow-xs">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Layers size={16} className="text-emerald-600" /> Tickets Priority Breakdown
            </h3>
            <div className="h-64 sm:h-72">
              {ticketPriorityBreakdown.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400 font-bold">No data available</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ticketPriorityBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" fontSize={11} stroke="#94a3b8" tickLine={false} />
                    <YAxis fontSize={11} stroke="#94a3b8" allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#f8fafc" }} />
                    <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={45}>
                      {ticketPriorityBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 border border-slate-100 rounded-2xl bg-white space-y-3 sm:space-y-4 shadow-xs">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Filter size={16} className="text-emerald-600" /> Ticket Status Share
            </h3>
            <div className="h-64 sm:h-72 flex flex-col sm:flex-row items-center justify-center gap-4">
              {ticketStatusBreakdown.length === 0 ? (
                <div className="text-xs text-slate-400 font-bold">No data available</div>
              ) : (
                <>
                  <div className="flex-1 h-44 sm:h-full w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={ticketStatusBreakdown}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={75}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {ticketStatusBreakdown.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={STATUS_COLORS[entry.name.toLowerCase().replace(" ", "_")] || COLORS[index % COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap sm:flex-col gap-2 sm:gap-2.5 shrink-0 justify-center">
                    {ticketStatusBreakdown.map((entry, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs">
                        <span
                          className="w-3 h-3 rounded-md shrink-0"
                          style={{
                            backgroundColor: STATUS_COLORS[entry.name.toLowerCase().replace(" ", "_")] || COLORS[idx % COLORS.length],
                          }}
                        />
                        <span className="font-semibold text-slate-600">{entry.name}:</span>
                        <span className="font-extrabold text-slate-800">{entry.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Filter Toolbar */}
        <div className="hidden md:flex flex-col gap-3 bg-white border border-slate-100 p-4 rounded-2xl shadow-xs">
          <div className="flex items-center gap-3">
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="flex-1 relative">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl h-9 px-3 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
                <Search size={16} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by Title or Ticket Number (Press Enter)..."
                  className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer p-0"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </form>

            {/* Priority Select */}
            <div className="w-[160px] shrink-0">
              <SearchableSelect
                options={[
                  { value: "", label: "All Priorities" },
                  { value: "low", label: "Low" },
                  { value: "medium", label: "Medium" },
                  { value: "high", label: "High" },
                  { value: "critical", label: "Critical" }
                ]}
                value={priorityFilter}
                onChange={val => { setPriorityFilter(val); setPage(1); }}
                className="w-full"
              />
            </div>

            {/* Category Select */}
            <div className="w-[180px] shrink-0">
              <SearchableSelect
                options={[
                  { value: "", label: "All Categories" },
                  ...CATEGORIES
                ]}
                value={categoryFilter}
                onChange={val => { setCategoryFilter(val); setPage(1); }}
                className="w-full"
              />
            </div>

            <ViewModeSwitcher viewMode={viewMode} onChange={handleViewModeChange} />

            <button
              type="button"
              onClick={exportTicketsCsv}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <Download size={14} className="text-slate-500" />
              Export CSV
            </button>

            {canAdd && (
              <button
                type="button"
                className="group inline-flex items-center justify-center h-9 px-2.5 hover:px-3.5 rounded-xl text-xs font-semibold cursor-pointer border-none bg-[#0B1730] hover:bg-[#17284d] text-white transition-all duration-300 ease-out shadow-xs shrink-0 whitespace-nowrap overflow-hidden"
                onClick={openRaiseTicket}
                aria-label="Raise Ticket"
              >
                <Plus size={17} className="shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-[140px] group-hover:opacity-100 group-hover:ml-1.5">
                  Raise Ticket
                </span>
              </button>
            )}

            {/* Clear Button */}
            {(activeFilterCount > 0 || search) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl border border-rose-200 transition-colors cursor-pointer shrink-0"
                title="Reset all filters"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search & Filter Bar */}
        <div className="block md:hidden">
          <div className="flex items-center gap-2">
            {canAdd && (
              <button
                type="button"
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl border-none bg-[#0B1730] hover:bg-[#17284d] text-white cursor-pointer shrink-0 shadow-xs"
                onClick={openRaiseTicket}
                aria-label="Raise Ticket"
              >
                <Plus size={17} />
              </button>
            )}
            <form onSubmit={handleSearchSubmit} className="flex-1 relative">
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 shadow-2xs transition-all">
                <Search size={16} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search tickets..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="border-none bg-transparent outline-none text-xs text-slate-800 w-full placeholder-slate-400"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer p-0"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </form>

            {/* Single Filter Button Trigger */}
            <button
              type="button"
              onClick={() => setShowFilterSheet(true)}
              className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border transition-all cursor-pointer shrink-0 text-xs font-semibold ${
                activeFilterCount > 0
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs"
              }`}
              aria-label="Filter Tickets"
              title="Filter Tickets"
            >
              <SlidersHorizontal size={15} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Active Filter Badges on Mobile */}
          {activeFilterCount > 0 && (
            <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-0.5 text-xs custom-scrollbar">
              {statusFilter && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0 capitalize">
                  {statusFilter.replace("_", " ")}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setStatusFilter("")}
                  />
                </span>
              )}
              {priorityFilter && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0 capitalize">
                  {priorityFilter}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setPriorityFilter("")}
                  />
                </span>
              )}
              {categoryFilter && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  {getCategoryLabel(categoryFilter)}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setCategoryFilter("")}
                  />
                </span>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-transparent border-none cursor-pointer underline shrink-0 px-1"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Tickets Table & Mobile Cards */}
        <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white shadow-xs">
          {loading ? (
            <div className="p-4">
              {viewMode === 'cards' ? <CardGridSkeleton cards={limit || 8} /> : <TicketsListSkeleton rows={8} />}
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center py-16 text-slate-400 text-xs font-medium">
              No support tickets found matching your filters.
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              {viewMode === 'table' && (
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">{t('ticketId')}</th>
                      <th className="py-3 px-4">{t('subject')}</th>
                      <th className="py-3 px-4">{t('category')}</th>
                      <th className="py-3 px-4">{t('priority')}</th>
                      <th className="py-3 px-4">{t('status')}</th>
                      <th className="py-3 px-4">{t('raisedBy')}</th>
                      <th className="py-3 px-4">{t('assignee')}</th>
                      <th className="py-3 px-4">{t('lastUpdated')}</th>
                      <th className="py-3 px-4 text-right">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tickets.map((tkt) => {
                      return (
                        <tr
                          key={tkt.id}
                          onClick={() => setDrawerTicket(tkt)}
                          className="text-slate-700 text-xs hover:bg-slate-50/70 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">{tkt.ticket_no}</td>
                          <td className="py-3.5 px-4 font-medium max-w-[200px] truncate" title={tkt.title}>{tkt.title}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">{t(getCategoryLabel(tkt.category))}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getPriorityColor(tkt.priority)}`}>
                              {t(getPriorityLabel(tkt.priority))}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusBadge status={tkt.status} />
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {tkt.reporter ? (
                              <div className="flex items-center gap-1.5">
                                <User size={13} className="text-slate-400 shrink-0" />
                                <span className="font-semibold text-slate-800">{tkt.reporter.name}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {tkt.assignee ? (
                              <div className="flex items-center gap-1.5">
                                <User size={13} className="text-slate-400 shrink-0" />
                                <span className="font-semibold text-slate-800">{tkt.assignee.name}</span>
                              </div>
                            ) : (
                              <span className="text-amber-600 font-medium italic">{t('unassigned')}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                            {new Date(tkt.createdAt || tkt.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (openDesktopMenu?.ticket?.id === tkt.id) {
                                  setOpenDesktopMenu(null);
                                  return;
                                }
                                const rect = e.currentTarget.getBoundingClientRect();
                                const openUp = rect.bottom + 220 > window.innerHeight;
                                setOpenDesktopMenu({
                                  ticket: tkt,
                                  top: openUp ? undefined : rect.bottom + 4,
                                  bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
                                  right: window.innerWidth - rect.right,
                                });
                              }}
                              aria-label="Ticket actions"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent bg-transparent text-slate-400 transition hover:border-slate-200 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <MoreVertical size={16} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}

              {/* Desktop Cards View */}
              {viewMode === 'cards' && (
                <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 p-4">
                  {tickets.map((tkt) => (
                    <div
                      key={tkt.id}
                      onClick={() => setDrawerTicket(tkt)}
                      className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-md">
                          {tkt.ticket_no}
                        </span>
                        <StatusBadge status={tkt.status} />
                      </div>
                      <h4 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-[#059669] line-clamp-1">
                        {tkt.title}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">{getCategoryLabel(tkt.category)}</p>
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                          <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Priority</span>
                          <span className="truncate block font-semibold capitalize text-slate-700">{tkt.priority}</span>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                          <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Assignee</span>
                          <span className="truncate block font-semibold text-slate-700">{tkt.assignee?.name || 'Unassigned'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Desktop Split View */}
              {viewMode === 'split' && (() => {
                const activeTkt = tickets.find((tkt) => tkt.id === splitSelectedId) || tickets[0];
                const canAssignActive = activeTkt && !['closed', 'cancelled'].includes(activeTkt.status) && (
                  isSuperAdminOrAdmin || (isLocationAdmin && (!activeTkt.assigned_to || ['pending', 'in_progress'].includes(activeTkt.status)))
                );
                const canResolveActive = activeTkt && activeTkt.status === 'in_progress' && (
                  isSuperAdminOrAdmin || (isITAdmin && parseInt(activeTkt.assigned_to) === parseInt(user?.id))
                );
                const canCloseActive = activeTkt && !['closed', 'cancelled'].includes(activeTkt.status) && (
                  isSuperAdminOrAdmin ||
                  (isITAdmin && activeTkt.assigned_to && parseInt(activeTkt.assigned_to) === parseInt(user?.id)) ||
                  (isRegularUser && activeTkt.status === 'resolved' && parseInt(activeTkt.user_id) === parseInt(user?.id))
                );
                return (
                  <div className="hidden md:grid grid-cols-12 divide-x divide-slate-100 overflow-hidden min-h-[420px]">
                    <div className="col-span-5 xl:col-span-4 h-full divide-y divide-slate-100 overflow-y-auto bg-white">
                      {tickets.map((tkt) => {
                        const isSel = activeTkt?.id === tkt.id;
                        return (
                          <button
                            key={tkt.id}
                            type="button"
                            onClick={() => setSplitSelectedId(tkt.id)}
                            className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition border-y-0 border-r-0 cursor-pointer ${
                              isSel
                                ? 'bg-emerald-50/70 border-l-[3px] border-l-[#059669]'
                                : 'bg-white border-l-[3px] border-l-transparent hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="truncate block text-xs font-bold text-slate-900">{tkt.title}</span>
                              <p className="truncate text-[11px] font-mono text-slate-500 mt-0.5">
                                {tkt.ticket_no} • {tkt.assignee?.name || 'Unassigned'}
                              </p>
                            </div>
                            <StatusBadge status={tkt.status} className="!text-[9.5px] !px-1.5 !py-0.5 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                    <div className="col-span-7 xl:col-span-8 bg-slate-50/50 p-5 overflow-y-auto">
                      {activeTkt && (
                        <div className="space-y-4">
                          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                {activeTkt.ticket_no}
                              </span>
                              <h3 className="text-base font-bold text-slate-900 mt-1.5">{activeTkt.title}</h3>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openViewDetails(activeTkt)}
                                className="rounded-xl bg-[#0B1730] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#17284d] border-none cursor-pointer"
                              >
                                Open Thread
                              </button>
                              {canAssignActive && (
                                <button
                                  type="button"
                                  onClick={() => openAssign(activeTkt)}
                                  className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                                >
                                  Assign
                                </button>
                              )}
                              {canResolveActive && (
                                <button
                                  type="button"
                                  onClick={() => openResolve(activeTkt)}
                                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                >
                                  Resolve
                                </button>
                              )}
                              {canCloseActive && (
                                <button
                                  type="button"
                                  onClick={() => handleClose(activeTkt)}
                                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  Close
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Category</span>
                              <p className="mt-1 text-xs font-semibold text-slate-800">{getCategoryLabel(activeTkt.category)}</p>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Priority</span>
                              <p className="mt-1 text-xs font-semibold capitalize text-slate-800">{activeTkt.priority}</p>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Raised By</span>
                              <p className="mt-1 text-xs font-semibold text-slate-800">{activeTkt.reporter?.name || '—'}</p>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assignee</span>
                              <p className="mt-1 text-xs font-semibold text-slate-800">{activeTkt.assignee?.name || 'Unassigned'}</p>
                            </div>
                          </div>
                          {activeTkt.description && (
                            <div className="rounded-xl border border-slate-200/80 bg-white p-4 text-xs text-slate-700 leading-relaxed">
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Description</span>
                              {activeTkt.description}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Mobile Cards View */}
              <div className="block md:hidden space-y-2.5 p-3 sm:p-4">
                {tickets.map((tkt) => {
                  const canAssignThis = !['closed', 'cancelled'].includes(tkt.status) && (
                    isSuperAdminOrAdmin || (isLocationAdmin && (!tkt.assigned_to || ['pending', 'in_progress'].includes(tkt.status)))
                  );
                  const canResolveThis = tkt.status === 'in_progress' && (
                    isSuperAdminOrAdmin || (isITAdmin && parseInt(tkt.assigned_to) === parseInt(user?.id))
                  );
                  const canCloseThis = !['closed', 'cancelled'].includes(tkt.status) && (
                    isSuperAdminOrAdmin ||
                    (isITAdmin && tkt.assigned_to && parseInt(tkt.assigned_to) === parseInt(user?.id)) ||
                    (isRegularUser && tkt.status === 'resolved' && parseInt(tkt.user_id) === parseInt(user?.id))
                  );
                  const canCancelThis = !['closed', 'cancelled'].includes(tkt.status) && (
                    isSuperAdminOrAdmin ||
                    isLocationAdmin ||
                    (isITAdmin && tkt.assigned_to && parseInt(tkt.assigned_to) === parseInt(user?.id))
                  );

                  return (
                    <div
                      key={tkt.id}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3.5 py-3 shadow-2xs flex flex-col transition-all"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[13.5px] font-bold text-slate-900 leading-snug tracking-tight break-words">
                            {tkt.title}
                          </h4>
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-md font-bold font-mono tracking-tight inline-flex items-center">
                              {tkt.ticket_no}
                            </span>
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${getPriorityColor(tkt.priority)}`}>
                              {t(getPriorityLabel(tkt.priority))}
                            </span>
                          </div>
                        </div>
                        <StatusBadge status={tkt.status} className="shrink-0" />
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100/90 grid grid-cols-2 gap-2 text-xs">
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2.5 py-1.5">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-1">
                            {t('category')}
                          </span>
                          <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                            {t(getCategoryLabel(tkt.category))}
                          </span>
                        </div>
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2.5 py-1.5">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-1">
                            {t('raisedBy')}
                          </span>
                          <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                            {tkt.reporter?.name || '—'}
                          </span>
                        </div>
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2.5 py-1.5">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-1">
                            {t('assignee')}
                          </span>
                          <span className="text-[11.5px] truncate block leading-tight">
                            {tkt.assignee ? (
                              <span className="text-slate-800 font-semibold">{tkt.assignee.name}</span>
                            ) : (
                              <span className="text-amber-600 font-medium italic">{t('unassigned')}</span>
                            )}
                          </span>
                        </div>
                        <div className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2.5 py-1.5">
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-1">
                            {t('lastUpdated')}
                          </span>
                          <span className="font-semibold text-slate-800 text-[11.5px] truncate block leading-tight">
                            {new Date(tkt.createdAt || tkt.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100/90 flex flex-wrap justify-end gap-1.5 items-center">
                        <button
                          type="button"
                          onClick={() => openViewDetails(tkt)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Eye size={13} /> {t('view')}
                        </button>
                        {canAssignThis && (
                          <button
                            type="button"
                            onClick={() => openAssign(tkt)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                          >
                            <UserCheck size={13} /> Assign
                          </button>
                        )}
                        {canResolveThis && (
                          <button
                            type="button"
                            onClick={() => openResolve(tkt)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                          >
                            <CheckCircle size={13} /> Resolve
                          </button>
                        )}
                        {canCancelThis && (
                          <button
                            type="button"
                            onClick={() => openCancel(tkt)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            <XCircle size={13} /> {t('cancel')}
                          </button>
                        )}
                        {canCloseThis && (
                          <button
                            type="button"
                            onClick={() => handleClose(tkt)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            <X size={13} /> Close
                          </button>
                        )}
                        {isITAdmin && !tkt.assigned_to && !['closed', 'cancelled'].includes(tkt.status) && (
                          <span className="text-[10px] text-slate-400 italic bg-slate-100 px-2 py-1 rounded">
                            Awaiting Location Admin
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Persistent Pagination */}
          <PaginationBar
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
            itemLabel="tickets"
            limitOptions={viewMode === 'cards' ? [4, 8, 12, 16] : [5, 10, 15, 20]}
            className="px-4 pb-3"
          />
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet Drawer */}
      {showFilterSheet && (
        <div className="fixed inset-0 z-[500] md:hidden" onClick={() => setShowFilterSheet(false)}>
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
                <h3 className="text-base font-bold text-slate-900">Filter Tickets</h3>
                {activeFilterCount > 0 && (
                  <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-full">
                    {activeFilterCount} active
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowFilterSheet(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center cursor-pointer border-none"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Ticket Status</label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Status" },
                    { value: "pending", label: "Pending Approval" },
                    { value: "in_progress", label: "In Progress" },
                    { value: "resolved", label: "Resolved" },
                    { value: "closed", label: "Closed" },
                    { value: "cancelled", label: "Cancelled" }
                  ]}
                  value={statusFilter}
                  onChange={(val) => { setStatusFilter(val); setPage(1); }}
                  className="w-full"
                />
              </div>

              {/* Priority */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Priority Level</label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Priorities" },
                    { value: "low", label: "Low" },
                    { value: "medium", label: "Medium" },
                    { value: "high", label: "High" },
                    { value: "critical", label: "Critical" }
                  ]}
                  value={priorityFilter}
                  onChange={(val) => { setPriorityFilter(val); setPage(1); }}
                  className="w-full"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Category</label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Categories" },
                    ...CATEGORIES
                  ]}
                  value={categoryFilter}
                  onChange={(val) => { setCategoryFilter(val); setPage(1); }}
                  className="w-full"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50 shrink-0">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl bg-white cursor-pointer"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setShowFilterSheet(false)}
                className="px-6 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs cursor-pointer border-none"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Raise Ticket Modal */}
      {showRaiseModal && (
        <Modal isOpen={showRaiseModal} title="Raise Support Ticket" onClose={() => setShowRaiseModal(false)} overflowVisible={true}>
          <form onSubmit={handleRaiseSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Asset Concerned *</label>
              <SearchableSelect
                options={[
                  { value: "", label: "General IT / No Specific Asset" },
                  ...myAssets.map(a => ({ value: a.id, label: `${a.asset_tag} - ${a.name} (${a.brand || 'No Brand'})` }))
                ]}
                value={raiseForm.asset_id}
                onChange={val => setRaiseForm({ ...raiseForm, asset_id: val })}
              />
              <p className="text-[11px] text-slate-400 mt-1">Select from assets currently allocated to you, or choose General IT.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Category *</label>
                <SearchableSelect
                  options={CATEGORIES}
                  value={raiseForm.category}
                  onChange={val => {
                    setRaiseForm({ ...raiseForm, category: val });
                    if (val !== 'other') setOtherCategory('');
                  }}
                />
                {raiseForm.category === 'other' && (
                  <input
                    type="text"
                    placeholder="Please specify the category..."
                    value={otherCategory}
                    onChange={e => setOtherCategory(e.target.value)}
                    className="mt-2 w-full text-xs sm:text-sm border border-emerald-300 rounded-xl px-4 py-2.5 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800 bg-emerald-50/30 placeholder-slate-400"
                    autoFocus
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Priority *</label>
                <SearchableSelect
                  options={PRIORITIES}
                  value={raiseForm.priority}
                  onChange={val => setRaiseForm({ ...raiseForm, priority: val })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Title / Subject *</label>
              <input
                placeholder="Briefly state the issue (e.g. Blue screen on boot, RAM upgrade request)"
                value={raiseForm.title}
                onChange={e => setRaiseForm({ ...raiseForm, title: e.target.value })}
                className="w-full text-xs sm:text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Detailed Description *</label>
              <textarea
                placeholder="Provide details of the issue, error codes, steps to reproduce, etc."
                value={raiseForm.description}
                onChange={e => setRaiseForm({ ...raiseForm, description: e.target.value })}
                rows={4}
                className="w-full text-xs sm:text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800"
                required
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowRaiseModal(false)}
                className="px-4 sm:px-5 py-2 sm:py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 sm:px-5 py-2 sm:py-2.5 border-none bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
                disabled={submitting}
              >
                {submitting ? 'Raising Ticket...' : 'Raise Ticket'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Ticket Details & Comments Timeline Modal */}
      {showDetailsModal && selectedTicket && (
        <Modal isOpen={showDetailsModal} title={`Ticket Timeline: ${selectedTicket.ticket_no}`} onClose={() => setShowDetailsModal(false)} size="lg">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 max-h-[75vh] overflow-y-auto pr-1">
            {/* Left 2 Cols: Ticket details & Comments timeline */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-100 space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base break-words">{selectedTicket.title}</h3>
                  <StatusBadge status={selectedTicket.status} />
                </div>
                <p className="text-xs sm:text-sm text-slate-600 whitespace-pre-wrap break-words">{selectedTicket.description}</p>
                <div className="text-[11px] text-slate-400 mt-2">
                  Raised by {selectedTicket.reporter?.name} • Category: {getCategoryLabel(selectedTicket.category)}
                </div>
              </div>

              {/* Comments / Timeline header */}
              <div className="border-t border-slate-100 pt-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <MessageSquare size={14} /> Activity &amp; Comments
                </h4>

                {/* Timeline Box */}
                <div className="space-y-3 sm:space-y-4 max-h-[350px] overflow-y-auto pr-2 bg-slate-50/50 p-3 sm:p-4 rounded-xl border border-slate-100 flex flex-col">
                  {comments.length === 0 ? (
                    <p className="text-slate-400 text-xs italic text-center py-6">No activity logged yet.</p>
                  ) : (
                    comments.map((c) => {
                      const isSystem = c.type !== 'comment';
                      const isMe = parseInt(c.user_id) === parseInt(user?.id);
                      return (
                        <div key={c.id} className={`flex w-full ${isSystem ? 'justify-center my-1.5' : isMe ? 'justify-end' : 'justify-start'}`}>
                          {isSystem ? (
                            <div className="bg-slate-100 text-slate-500 rounded-full px-3.5 py-1 text-[10px] font-medium border border-slate-200 max-w-[90%] text-center shadow-2xs">
                              {c.message} <span className="text-[9px] text-slate-400 ml-1.5">• {new Date(c.createdAt || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          ) : isMe ? (
                            <div className="flex flex-col items-end max-w-[85%] sm:max-w-[75%]">
                              <span className="text-[10px] text-slate-400 font-semibold mb-1 mr-1">You</span>
                              <div className="bg-emerald-600 text-white rounded-2xl rounded-tr-none px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-sm text-xs sm:text-sm">
                                <p className="leading-relaxed whitespace-pre-wrap break-words">{c.message}</p>
                                <span className="text-[9px] text-emerald-100/80 mt-1 block text-right">
                                  {new Date(c.createdAt || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex gap-2 max-w-[85%] sm:max-w-[75%] items-start">
                              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center font-bold text-xs shrink-0 mt-3 sm:mt-4">
                                {c.author?.name ? c.author.name[0].toUpperCase() : '?'}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="text-[10px] text-slate-400 font-semibold mb-1 ml-1 truncate">{c.author?.name || 'Unknown Agent'}</span>
                                <div className="bg-white border border-slate-200 text-slate-800 rounded-2xl rounded-tl-none px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-sm text-xs sm:text-sm">
                                  <p className="leading-relaxed whitespace-pre-wrap break-words">{c.message}</p>
                                  <span className="text-[9px] text-slate-400 mt-1 block">
                                    {new Date(c.createdAt || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={commentsEndRef} />
                </div>

                {/* Add Comment Input */}
                {!['closed', 'cancelled'].includes(selectedTicket.status) && (
                  <form onSubmit={handleAddComment} className="mt-3 flex gap-2">
                    <input
                      placeholder="Type a comment or status update..."
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      className="w-full text-xs sm:text-sm border border-slate-200 rounded-xl px-3.5 py-2 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800"
                    />
                    <button
                      type="submit"
                      className="px-3.5 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border-none cursor-pointer flex items-center justify-center transition-colors shadow-2xs shrink-0"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Right 1 Col: Metadata & Info Panel */}
            <div className="bg-slate-50 border border-slate-100 p-3 sm:p-4 rounded-xl space-y-3 sm:space-y-4 h-fit">
              <div>
                <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Ticket Info</span>
                <div className="mt-1.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Priority:</span>
                    <span className={`font-semibold capitalize text-${selectedTicket.priority === 'critical' ? 'rose' : 'slate'}-700`}>{selectedTicket.priority}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category:</span>
                    <span className="font-semibold text-slate-700">{getCategoryLabel(selectedTicket.category)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Created:</span>
                    <span className="font-semibold text-slate-700">{new Date(selectedTicket.createdAt || selectedTicket.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>

              {selectedTicket.asset && (
                <div className="border-t border-slate-200/60 pt-3">
                  <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Asset Details</span>
                  <div className="mt-1.5 text-xs space-y-1">
                    <p className="font-bold text-slate-800">{selectedTicket.asset.name}</p>
                    <p className="text-slate-500">Tag: <span className="font-mono text-slate-700">{selectedTicket.asset.asset_tag}</span></p>
                    <p className="text-slate-500">Type: <span className="text-slate-700">{selectedTicket.asset.type}</span></p>
                    {selectedTicket.asset.location && (
                      <p className="text-slate-500">Location: <span className="text-slate-700">{selectedTicket.asset.location.name}</span></p>
                    )}
                  </div>
                </div>
              )}

              <div className="border-t border-slate-200/60 pt-3">
                <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Assignee</span>
                <p className="text-xs mt-1.5 font-semibold text-slate-700">
                  {selectedTicket.assignee ? selectedTicket.assignee.name : <span className="text-slate-400 italic">None</span>}
                </p>
              </div>

              {selectedTicket.resolution_type && (
                <div className="border-t border-slate-200/60 pt-3 bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100/50">
                  <span className="block text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Resolution</span>
                  <div className="mt-1 text-xs space-y-1">
                    <p className="font-semibold capitalize text-emerald-800">{selectedTicket.resolution_type.replace(/_/g, ' ')}</p>
                    {selectedTicket.resolution_notes && (
                      <p className="text-slate-600 italic">&ldquo;{selectedTicket.resolution_notes}&rdquo;</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-4 mt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowDetailsModal(false)}
              className="px-5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
          </div>
        </Modal>
      )}

      {/* Assign Ticket Modal */}
      {showAssignModal && selectedTicket && (
        <Modal isOpen={showAssignModal} title={`Assign Ticket ${selectedTicket.ticket_no}`} onClose={() => setShowAssignModal(false)} overflowVisible={true}>
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Assign to IT Admin *</label>
              <SearchableSelect
                options={[
                  { value: "", label: "-- Select IT Admin --" },
                  ...admins.map(a => ({ value: a.id, label: `${a.name} (${a.email})` }))
                ]}
                value={assignForm.assigned_to}
                onChange={val => setAssignForm({ assigned_to: val })}
              />
              <p className="text-[11px] text-slate-400 mt-1">Ticket will be assigned to the selected IT Admin to begin work and resolution.</p>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={() => setShowAssignModal(false)} className="px-4 sm:px-5 py-2 sm:py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 sm:px-5 py-2 sm:py-2.5 border-none bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shadow-xs">
                {submitting ? 'Assigning...' : 'Assign to IT Admin'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Resolve Ticket Modal */}
      {showResolveModal && selectedTicket && (
        <Modal isOpen={showResolveModal} title={`Resolve Ticket ${selectedTicket.ticket_no}`} onClose={() => setShowResolveModal(false)} overflowVisible={true}>
          <form onSubmit={handleResolveSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Resolution Action *</label>
              <SearchableSelect
                options={RESOLUTION_TYPES}
                value={resolveForm.resolution_type}
                onChange={val => setResolveForm({ ...resolveForm, resolution_type: val })}
              />
            </div>

            {resolveForm.resolution_type === 'replaced' && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Replacement Asset (From Location Available Stock) *</label>
                <SearchableSelect
                  options={[
                    { value: "", label: "-- Select Available Replacement --" },
                    ...availableReplacements.map(a => ({ value: a.id, label: `${a.asset_tag} - ${a.name} (${a.brand || 'No Brand'})` }))
                  ]}
                  value={resolveForm.replacement_asset_id}
                  onChange={val => setResolveForm({ ...resolveForm, replacement_asset_id: val })}
                />
                {availableReplacements.length === 0 && (
                  <p className="text-xs text-rose-500 mt-1 flex items-center gap-1">
                    <ShieldAlert size={12} /> No available assets found at this location. Add assets to inventory first.
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Resolution Notes / Comments</label>
              <textarea
                placeholder="Describe actions taken to resolve the issue..."
                value={resolveForm.resolution_notes}
                onChange={e => setResolveForm({ ...resolveForm, resolution_notes: e.target.value })}
                rows={3}
                className="w-full text-xs sm:text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={() => setShowResolveModal(false)} className="px-4 sm:px-5 py-2 sm:py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting || (resolveForm.resolution_type === 'replaced' && availableReplacements.length === 0)} className="px-4 sm:px-5 py-2 sm:py-2.5 border-none bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shadow-xs">
                {submitting ? 'Resolving...' : 'Mark Resolved'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancel Ticket Modal */}
      {showCancelModal && selectedTicket && (
        <Modal isOpen={showCancelModal} title={`Cancel Ticket ${selectedTicket.ticket_no}`} onClose={() => setShowCancelModal(false)}>
          <form onSubmit={handleCancelSubmit} className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 rounded-xl flex gap-2">
              <AlertTriangle className="shrink-0" size={16} />
              <span>Cancelling this ticket will terminate the resolution process. This action is logged.</span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Reason for Cancellation</label>
              <textarea
                placeholder="Reason (e.g. Raised by mistake, asset was found elsewhere)..."
                value={cancelForm.reason}
                onChange={e => setCancelForm({ ...cancelForm, reason: e.target.value })}
                rows={3}
                className="w-full text-xs sm:text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800"
              />
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={() => setShowCancelModal(false)} className="px-4 sm:px-5 py-2 sm:py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Close</button>
              <button type="submit" disabled={submitting} className="px-4 sm:px-5 py-2 sm:py-2.5 border-none bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shadow-xs">
                {submitting ? 'Cancelling...' : 'Cancel Ticket'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Desktop 3-Dot Action Menu Portal */}
      {renderDesktopMenu?.ticket && typeof document !== 'undefined' && createPortal(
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
            {(() => {
              const tkt = renderDesktopMenu.ticket;
              const canAssignThis = !['closed', 'cancelled'].includes(tkt.status) && (
                isSuperAdminOrAdmin || (isLocationAdmin && (!tkt.assigned_to || ['pending', 'in_progress'].includes(tkt.status)))
              );
              const canResolveThis = tkt.status === 'in_progress' && (
                isSuperAdminOrAdmin || (isITAdmin && parseInt(tkt.assigned_to) === parseInt(user?.id))
              );
              const canCloseThis = !['closed', 'cancelled'].includes(tkt.status) && (
                isSuperAdminOrAdmin ||
                (isITAdmin && tkt.assigned_to && parseInt(tkt.assigned_to) === parseInt(user?.id)) ||
                (isRegularUser && tkt.status === 'resolved' && parseInt(tkt.user_id) === parseInt(user?.id))
              );
              const canCancelThis = !['closed', 'cancelled'].includes(tkt.status) && (
                isSuperAdminOrAdmin ||
                isLocationAdmin ||
                (isITAdmin && tkt.assigned_to && parseInt(tkt.assigned_to) === parseInt(user?.id))
              );
              return (
                <>
                  <button
                    type="button"
                    onClick={() => { setOpenDesktopMenu(null); setDrawerTicket(tkt); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
                  >
                    <Eye size={13} className="text-slate-400" />
                    Quick View
                  </button>
                  <button
                    type="button"
                    onClick={() => { setOpenDesktopMenu(null); openViewDetails(tkt); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
                  >
                    <MessageSquare size={13} className="text-slate-400" />
                    Open Thread
                  </button>
                  {canAssignThis && (
                    <button
                      type="button"
                      onClick={() => { setOpenDesktopMenu(null); openAssign(tkt); }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-blue-600 hover:bg-blue-50 border-none bg-transparent cursor-pointer"
                    >
                      <UserCheck size={13} className="text-blue-500" />
                      Assign IT Admin
                    </button>
                  )}
                  {canResolveThis && (
                    <button
                      type="button"
                      onClick={() => { setOpenDesktopMenu(null); openResolve(tkt); }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 border-none bg-transparent cursor-pointer"
                    >
                      <CheckCircle size={13} className="text-emerald-500" />
                      Resolve Ticket
                    </button>
                  )}
                  {canCloseThis && (
                    <button
                      type="button"
                      onClick={() => { setOpenDesktopMenu(null); handleClose(tkt); }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 border-none bg-transparent cursor-pointer"
                    >
                      <X size={13} className="text-slate-400" />
                      Close Ticket
                    </button>
                  )}
                  {canCancelThis && (
                    <>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={() => { setOpenDesktopMenu(null); openCancel(tkt); }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 border-none bg-transparent cursor-pointer"
                      >
                        <XCircle size={13} className="text-rose-500" />
                        Cancel Ticket
                      </button>
                    </>
                  )}
                </>
              );
            })()}
          </div>
        </div>,
        document.body
      )}

      {/* Slide-Over Ticket Details Drawer */}
      {renderDrawerTicket && typeof document !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[500] flex justify-end ${drawerVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}>
          <div
            onClick={() => setDrawerTicket(null)}
            className={`fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-[380ms] ease-out ${
              drawerVisible ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <aside
            className={`relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl transform transition-transform duration-[380ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              drawerVisible ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-bold text-slate-900">Ticket Details</h3>
                <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-md">
                  {renderDrawerTicket.ticket_no}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerTicket(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={renderDrawerTicket.status} />
                  <span className="px-2 py-0.5 rounded text-xs font-semibold capitalize bg-slate-100 text-slate-700">
                    {renderDrawerTicket.priority}
                  </span>
                  <span className="text-xs text-slate-400 ml-auto">
                    {new Date(renderDrawerTicket.createdAt || renderDrawerTicket.created_at).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="mt-2.5 text-base font-bold text-slate-900 leading-snug">{renderDrawerTicket.title}</h2>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Category</span>
                  <span className="font-semibold text-slate-800">{getCategoryLabel(renderDrawerTicket.category)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Raised By</span>
                  <span className="font-semibold text-slate-800">{renderDrawerTicket.reporter?.name || '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Assignee</span>
                  <span className="font-semibold text-slate-800">{renderDrawerTicket.assignee?.name || 'Unassigned'}</span>
                </div>
                {renderDrawerTicket.description && (
                  <div className="pt-2 border-t border-slate-200/70">
                    <span className="block text-slate-500 mb-1">Description</span>
                    <p className="text-slate-700 leading-relaxed">{renderDrawerTicket.description}</p>
                  </div>
                )}
              </div>

              {/* Embedded Chat / Activity & Comments */}
              <div className="flex-1 flex flex-col min-h-[240px]">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare size={14} /> Activity &amp; Chat
                  </h4>
                  <span className="text-[10px] font-semibold text-slate-400">{comments.length} updates</span>
                </div>
                <div className="flex-1 max-h-[320px] overflow-y-auto space-y-3 bg-slate-50/70 p-3 rounded-xl border border-slate-200/80 flex flex-col">
                  {comments.length === 0 ? (
                    <p className="text-slate-400 text-xs italic text-center py-8">No messages yet. Start the conversation below.</p>
                  ) : (
                    comments.map((c) => {
                      const isSystem = c.type !== 'comment';
                      const isMe = parseInt(c.user_id) === parseInt(user?.id);
                      return (
                        <div key={c.id} className={`flex w-full ${isSystem ? 'justify-center my-1' : isMe ? 'justify-end' : 'justify-start'}`}>
                          {isSystem ? (
                            <div className="bg-slate-100 text-slate-500 rounded-full px-3 py-1 text-[10px] font-medium border border-slate-200 max-w-[92%] text-center">
                              {c.message}{' '}
                              <span className="text-[9px] text-slate-400 ml-1">
                                • {new Date(c.createdAt || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          ) : isMe ? (
                            <div className="flex flex-col items-end max-w-[85%]">
                              <span className="text-[10px] text-slate-400 font-semibold mb-0.5 mr-1">You</span>
                              <div className="bg-emerald-600 text-white rounded-2xl rounded-tr-none px-3.5 py-2 shadow-xs text-xs">
                                <p className="leading-relaxed whitespace-pre-wrap break-words">{c.message}</p>
                                <span className="text-[9px] text-emerald-100/80 mt-1 block text-right">
                                  {new Date(c.createdAt || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex gap-2 max-w-[85%] items-start">
                              <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center font-bold text-[10px] shrink-0 mt-4">
                                {c.author?.name ? c.author.name[0].toUpperCase() : '?'}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="text-[10px] text-slate-400 font-semibold mb-0.5 ml-1 truncate">
                                  {c.author?.name || 'Unknown Agent'}
                                </span>
                                <div className="bg-white border border-slate-200 text-slate-800 rounded-2xl rounded-tl-none px-3.5 py-2 shadow-xs text-xs">
                                  <p className="leading-relaxed whitespace-pre-wrap break-words">{c.message}</p>
                                  <span className="text-[9px] text-slate-400 mt-1 block">
                                    {new Date(c.createdAt || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={drawerCommentsEndRef} />
                </div>

                {!['closed', 'cancelled'].includes(renderDrawerTicket.status) && (
                  <form onSubmit={handleAddComment} className="mt-2.5 flex gap-2">
                    <input
                      placeholder="Type a message or update..."
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      className="w-full h-9 text-xs border border-slate-200 rounded-xl px-3.5 outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 text-slate-800 bg-white"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border-none cursor-pointer flex items-center justify-center transition-colors shadow-2xs shrink-0"
                      title="Send message"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/90 px-5 py-3.5">
              {!['closed', 'cancelled'].includes(renderDrawerTicket.status) &&
                (isSuperAdminOrAdmin || (isLocationAdmin && (!renderDrawerTicket.assigned_to || ['pending', 'in_progress'].includes(renderDrawerTicket.status)))) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerTicket;
                    setDrawerTicket(null);
                    openAssign(target);
                  }}
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <UserPlus size={14} />
                  Assign
                </button>
              )}
              {renderDrawerTicket.status === 'in_progress' &&
                (isSuperAdminOrAdmin || (isITAdmin && parseInt(renderDrawerTicket.assigned_to) === parseInt(user?.id))) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerTicket;
                    setDrawerTicket(null);
                    openResolve(target);
                  }}
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border-none bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle size={14} />
                  Resolve
                </button>
              )}
              {renderDrawerTicket.status === 'resolved' &&
                (isSuperAdminOrAdmin || isLocationAdmin || parseInt(renderDrawerTicket.user_id) === parseInt(user?.id)) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerTicket;
                    setDrawerTicket(null);
                    handleCloseTicket(target);
                  }}
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border-none bg-[#0B1730] px-3 text-xs font-semibold text-white hover:bg-[#17284d] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle size={14} />
                  Close Ticket
                </button>
              )}
              {!['closed', 'cancelled'].includes(renderDrawerTicket.status) &&
                (isSuperAdminOrAdmin || isLocationAdmin || (isITAdmin && renderDrawerTicket.assigned_to && parseInt(renderDrawerTicket.assigned_to) === parseInt(user?.id))) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = renderDrawerTicket;
                    setDrawerTicket(null);
                    openCancel(target);
                  }}
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/80 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <XCircle size={14} />
                  Cancel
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
