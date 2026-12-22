"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchableSelect from "@/components/SearchableSelect";
import PaginationBar from "@/components/PaginationBar";
import DateRangePicker from "@/components/DateRangePicker";
import SmoothDialog from "@/components/SmoothDialog";
import { reportApi, locationApi } from "@/lib/api";
import { lockScroll, unlockScroll } from "@/lib/scrollLock";
import {
  ArrowLeft,
  Sliders,
  SlidersHorizontal,
  RotateCcw,
  Play,
  Download,
  Send,
  Clock,
  CheckCircle,
  AlertTriangle,
  X,
  ChevronDown,
} from "lucide-react";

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
          <span className="font-semibold text-slate-700">{effectiveTotal}</span> entries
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

export default function CustomReportBuilder() {
  const router = useRouter();

  // Loading & Toast
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Modals integration
  const [activeModal, setActiveModal] = useState(null); // 'send' | 'schedule'
  const [showFilterSheet, setShowFilterSheet] = useState(false);

  // General Filter fields
  const [reportName, setReportName] = useState("Custom Asset Summary");
  const [dataSource, setDataSource] = useState("assets"); // assets, tickets, licenses, allocations, audit
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Dependent Filter fields
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedPriority, setSelectedPriority] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  // Options list
  const [locations, setLocations] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [previewPagination, setPreviewPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  // Active source filters count for badge
  const activeFilterCount =
    (selectedLocation ? 1 : 0) +
    (selectedStatus ? 1 : 0) +
    (selectedType ? 1 : 0) +
    (selectedPriority ? 1 : 0) +
    (selectedCategory ? 1 : 0);

  // Preview Pagination State
  const [previewPage, setPreviewPage] = useState(1);
  const [previewLimit, setPreviewLimit] = useState(10);

  // Email form state
  const [emailTo, setEmailTo] = useState("");
  const [emailFormat, setEmailFormat] = useState("pdf");
  const [emailNote, setEmailNote] = useState("");

  // Schedule form state
  const [scheduleName, setScheduleName] = useState("");
  const [scheduleFreq, setScheduleFreq] = useState("monthly");
  const [scheduleTime, setScheduleTime] = useState("09:00");
  const [scheduleRunDay, setScheduleRunDay] = useState("monday");
  const [scheduleRunDate, setScheduleRunDate] = useState("1");
  const [scheduleEmails, setScheduleEmails] = useState("");
  const [scheduleFormat, setScheduleFormat] = useState("pdf");
  const [scheduleActive, setScheduleActive] = useState(true);

  // Lock scroll when modal is open
  useEffect(() => {
    if (activeModal || showFilterSheet) {
      lockScroll();
    } else {
      unlockScroll();
    }
    return () => unlockScroll();
  }, [activeModal, showFilterSheet]);

  // Column options per data source
  const columnsConfig = {
    assets: [
      { id: "asset_tag", label: "Asset Tag", getVal: (r) => r.asset_tag || "—" },
      { id: "name", label: "Asset Name", getVal: (r) => r.name || "—" },
      { id: "type", label: "Type", getVal: (r) => r.type || "—" },
      { id: "status", label: "Status", getVal: (r) => r.status || "—" },
      { id: "serial_number", label: "Serial Number", getVal: (r) => r.serial_number || "—" },
      { id: "location", label: "Location", getVal: (r) => r.location?.name || "—" },
      { id: "cost", label: "Purchase Cost", getVal: (r) => (r.cost ? `$${Number(r.cost).toFixed(2)}` : "—") },
      { id: "created_at", label: "Created At", getVal: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
    ],
    tickets: [
      { id: "ticket_no", label: "Ticket ID", getVal: (r) => r.ticket_no || "—" },
      { id: "title", label: "Subject", getVal: (r) => r.title || "—" },
      { id: "category", label: "Category", getVal: (r) => r.category || "—" },
      { id: "priority", label: "Priority", getVal: (r) => r.priority || "—" },
      { id: "status", label: "Status", getVal: (r) => r.status || "—" },
      { id: "reporter", label: "Raised By", getVal: (r) => r.reporter?.name || "—" },
      { id: "assignee", label: "Assignee", getVal: (r) => r.assignee?.name || "—" },
      { id: "updated_at", label: "Last Updated", getVal: (r) => (r.updated_at ? new Date(r.updated_at).toLocaleDateString() : "—") },
    ],
    licenses: [
      { id: "software_name", label: "Software", getVal: (r) => r.software_name || "—" },
      { id: "license_key", label: "License Key", getVal: (r) => r.license_key || "—" },
      { id: "user", label: "Assigned Employee", getVal: (r) => r.user?.name || "—" },
      { id: "created_at", label: "Purchased Date", getVal: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
      { id: "valid_until", label: "Valid Until", getVal: (r) => (r.valid_until ? new Date(r.valid_until).toLocaleDateString() : "Perpetual") },
      { id: "status", label: "Status", getVal: (r) => r.status || "—" },
    ],
    allocations: [
      { id: "asset_tag", label: "Asset Tag", getVal: (r) => r.asset?.asset_tag || "—" },
      { id: "user", label: "Assigned Employee", getVal: (r) => r.user?.name || "—" },
      { id: "allocator", label: "Allocated By", getVal: (r) => r.allocator?.name || "—" },
      { id: "notes", label: "Notes/Reason", getVal: (r) => r.notes || "—" },
      { id: "status", label: "Status", getVal: (r) => r.status || "—" },
      { id: "created_at", label: "Allocated Date", getVal: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
      { id: "returned_at", label: "Returned Date", getVal: (r) => (r.returned_at ? new Date(r.returned_at).toLocaleDateString() : "—") },
    ],
    audit: [
      { id: "created_at", label: "Timestamp", getVal: (r) => (r.created_at ? new Date(r.created_at).toLocaleString() : "—") },
      { id: "user", label: "Performed By", getVal: (r) => r.user?.name || "System" },
      { id: "action", label: "Action Type", getVal: (r) => r.action || "—" },
      { id: "details", label: "Details", getVal: (r) => r.details || "—" },
    ],
  };

  // Selected Columns Map (active columns per source)
  const [selectedColumns, setSelectedColumns] = useState({
    assets: ["asset_tag", "name", "type", "status", "location", "cost"],
    tickets: ["ticket_no", "title", "category", "priority", "status", "assignee"],
    licenses: ["software_name", "license_key", "user", "valid_until", "status"],
    allocations: ["asset_tag", "user", "allocator", "status", "created_at"],
    audit: ["created_at", "user", "action", "details"],
  });

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Toggle columns
  const handleToggleColumn = (colId) => {
    const activeCols = selectedColumns[dataSource];
    let updated;
    if (activeCols.includes(colId)) {
      if (activeCols.length === 1) {
        showToast("You must include at least one column.", "error");
        return;
      }
      updated = activeCols.filter((id) => id !== colId);
    } else {
      updated = [...activeCols, colId];
    }
    setSelectedColumns((prev) => ({ ...prev, [dataSource]: updated }));
  };

  // Load locations
  useEffect(() => {
    async function loadLocations() {
      try {
        const res = await locationApi.list({ page: 1, limit: 100 });
        setLocations(res.locations || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadLocations();
  }, []);

  // Sync report prefill name when data source changes
  useEffect(() => {
    const names = {
      assets: "Custom Asset Summary",
      tickets: "Custom Support Tickets",
      licenses: "Custom License Summary",
      allocations: "Custom Asset Allocations",
      audit: "Custom System Audit Logs",
    };
    setReportName(names[dataSource] || "Custom Report");
    // Clear preview list when switching data sources
    setFilteredData([]);
    setPreviewPagination({ page: 1, limit: 10, total: 0, totalPages: 1 });
    setPreviewPage(1);
  }, [dataSource]);

  const buildReportQueryParams = (pageNum = 1, limitNum = previewLimit, paginate = true) => ({
    page: pageNum,
    limit: limitNum,
    paginate,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    location_id: selectedLocation || undefined,
    type: dataSource === "assets" && selectedType ? selectedType : undefined,
    category: dataSource === "tickets" && selectedCategory ? selectedCategory : undefined,
    priority: dataSource === "tickets" && selectedPriority ? selectedPriority : undefined,
    status: dataSource !== "audit" && selectedStatus ? selectedStatus : undefined,
    action: dataSource === "audit" && selectedStatus ? selectedStatus : undefined,
  });

  const fetchSourceReport = async (params) => {
    if (dataSource === "assets") {
      const res = await reportApi.inventory(params);
      return { rows: res.assets || [], pagination: res.pagination };
    }
    if (dataSource === "tickets") {
      const res = await reportApi.tickets(params);
      return { rows: res.tickets || [], pagination: res.pagination };
    }
    if (dataSource === "licenses") {
      const res = await reportApi.licenses(params);
      return { rows: res.licenses || [], pagination: res.pagination };
    }
    if (dataSource === "allocations") {
      const res = await reportApi.allocations(params);
      return { rows: res.allocations || [], pagination: res.pagination };
    }
    if (dataSource === "audit") {
      const res = await reportApi.auditLogs(params);
      return { rows: res.logs || [], pagination: res.pagination };
    }
    return { rows: [], pagination: null };
  };

  // Load and Filter Data from Backend
  const runReport = async (targetPage = 1, targetLimit = previewLimit, silent = false) => {
    const pageNum = typeof targetPage === "number" ? targetPage : 1;
    const limitNum = typeof targetLimit === "number" ? targetLimit : previewLimit;
    setLoading(true);
    try {
      const { rows, pagination } = await fetchSourceReport(
        buildReportQueryParams(pageNum, limitNum, true)
      );
      setFilteredData(rows);
      setPreviewPagination(
        pagination || { page: pageNum, limit: limitNum, total: rows.length, totalPages: 1 }
      );
      setPreviewPage(pageNum);
      if (!silent) {
        const totalFound = pagination?.total ?? rows.length;
        showToast(`Loaded ${totalFound} matching entries.`);
      }
    } catch (e) {
      console.error(e);
      showToast("Error fetching report data.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Reset Filters
  const handleClearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSelectedLocation("");
    setSelectedStatus("");
    setSelectedType("");
    setSelectedPriority("");
    setSelectedCategory("");
    setFilteredData([]);
    setPreviewPagination({ page: 1, limit: previewLimit, total: 0, totalPages: 1 });
    setPreviewPage(1);
  };

  // EXPORTS
  const activeCols = columnsConfig[dataSource].filter((col) =>
    selectedColumns[dataSource].includes(col.id)
  );

  const getExportRows = (rows) => {
    return rows.map((row) =>
      activeCols.map((col) => col.getVal(row))
    );
  };

  const handleExport = async (format) => {
    if (filteredData.length === 0) {
      showToast("No data to export. Please run report first.", "error");
      return;
    }
    setLoading(true);
    try {
      const { rows: allRows } = await fetchSourceReport(
        buildReportQueryParams(1, 500, false)
      );
      const headers = activeCols.map((c) => c.label);
      const body = getExportRows(allRows);

      const payload = {
        reportType: "custom",
        reportName: reportName,
        format,
        headers,
        data: body,
      };

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

      const res = await fetch(`${API_BASE}/reports/export`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const ext = format === "excel" ? "xlsx" : format === "pdf" ? "pdf" : "csv";
      const filename = `${reportName.toLowerCase().replace(/ /g, "_")}_${new Date().toISOString().split("T")[0]}.${ext}`;
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export Error: ", err);
      showToast("Export failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Send Email Modal launchers
  const openSendModal = () => {
    if (filteredData.length === 0) {
      showToast("Run report before attempting to send.", "error");
      return;
    }
    setEmailTo("");
    setEmailFormat("pdf");
    setEmailNote("");
    setActiveModal("send");
  };

  const handleSendEmail = async () => {
    if (!emailTo.trim()) {
      showToast("Please enter at least one recipient email.", "error");
      return;
    }
    setLoading(true);
    try {
      const { rows: allRows } = await fetchSourceReport(
        buildReportQueryParams(1, 500, false)
      );
      const headers = activeCols.map((c) => c.label);
      const body = getExportRows(allRows);

      const payload = {
        reportType: "custom",
        reportName: reportName,
        format: emailFormat,
        headers,
        data: body,
        emailTo,
        emailNote,
      };

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

      const res = await fetch(`${API_BASE}/reports/send-email`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to send email");
      }

      showToast(`Custom report successfully sent to: ${emailTo}`, "success");
      setActiveModal(null);
    } catch (err) {
      console.error("Email Send Error: ", err);
      showToast(err.message || "Failed to send email report.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Schedule Modal launchers
  const openScheduleModal = () => {
    setScheduleName(`Automated ${reportName}`);
    setScheduleFreq("monthly");
    setScheduleTime("09:00");
    setScheduleRunDay("monday");
    setScheduleRunDate("1");
    setScheduleEmails("");
    setScheduleFormat("pdf");
    setScheduleActive(true);
    setActiveModal("schedule");
  };

  const handleSaveSchedule = async () => {
    if (!scheduleName.trim()) {
      showToast("Please enter a schedule name.", "error");
      return;
    }
    if (!scheduleEmails.trim()) {
      showToast("Please enter recipient emails.", "error");
      return;
    }
    if (scheduleFreq === "weekly" && !scheduleRunDay) {
      showToast("Please select a day of the week.", "error");
      return;
    }
    if (scheduleFreq === "monthly" && !scheduleRunDate) {
      showToast("Please select a day of the month.", "error");
      return;
    }

    try {
      const payload = {
        reportId: `custom_${dataSource}`,
        reportTitle: reportName,
        name: scheduleName,
        frequency: scheduleFreq,
        runTime: scheduleTime,
        recipients: scheduleEmails,
        format: scheduleFormat,
        runDay: scheduleFreq === "weekly" ? scheduleRunDay : null,
        runDate: scheduleFreq === "monthly" ? parseInt(scheduleRunDate, 10) : null
      };

      await reportApi.createSchedule(payload);
      setActiveModal(null);
      showToast("Automated schedule configured successfully!", "success");
    } catch (err) {
      console.error("Failed to configure schedule: ", err);
      showToast(err.message || "Failed to configure automated schedule.", "error");
    }
  };

  // Backend-paginated Preview Data
  const paginatedData = filteredData;

  return (
    <>
      <div className="w-full space-y-4 sm:space-y-5 flex-1 flex flex-col">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-3">
            <Link
              href="/reports"
              className="p-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Back to Reports"
              aria-label="Back to Reports"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Sliders size={20} className="text-emerald-600 shrink-0" /> Custom Report Builder
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                Build tailored asset &amp; tickets reports with custom column filters and live preview.
              </p>
            </div>
          </div>
        </div>

        {/* Builder Configuration Panel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">Report Name</label>
              <input
                type="text"
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all text-slate-900 font-semibold"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">Data Source</label>
              <SearchableSelect
                options={[
                  { value: "assets", label: "Assets Inventory" },
                  { value: "tickets", label: "Tickets Logs" },
                  { value: "licenses", label: "Software Licenses" },
                  { value: "allocations", label: "Asset In/Out Logs" },
                  { value: "audit", label: "System Audit Logs" },
                ]}
                value={dataSource}
                onChange={setDataSource}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">Date Range (Optional)</label>
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                }}
              />
            </div>

            <div className="flex flex-col gap-1 justify-end">
              <label className="text-xs font-semibold text-slate-600 flex items-center justify-between">
                <span>Source Filters</span>
                {activeFilterCount > 0 && (
                  <span className="text-emerald-700 font-bold text-[11px]">{activeFilterCount} active</span>
                )}
              </label>
              <button
                type="button"
                onClick={() => setShowFilterSheet(true)}
                className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border transition-all cursor-pointer text-xs sm:text-sm font-semibold h-[38px] ${
                  activeFilterCount > 0
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs"
                }`}
                aria-label="Filter Source Data"
                title="Filter Source Data"
              >
                <SlidersHorizontal size={15} className={activeFilterCount > 0 ? "text-emerald-600" : "text-slate-500"} />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Active Source Filter Badges */}
          {activeFilterCount > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs custom-scrollbar">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                Active Filters:
              </span>
              {selectedLocation && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  Location: {locations.find((l) => String(l.id) === String(selectedLocation))?.name || selectedLocation}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setSelectedLocation("")}
                  />
                </span>
              )}
              {selectedType && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  Type: {selectedType}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setSelectedType("")}
                  />
                </span>
              )}
              {selectedCategory && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  Category: {selectedCategory}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setSelectedCategory("")}
                  />
                </span>
              )}
              {selectedPriority && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  Priority: {selectedPriority}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setSelectedPriority("")}
                  />
                </span>
              )}
              {selectedStatus && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium shrink-0">
                  Status: {selectedStatus}
                  <X
                    size={12}
                    className="cursor-pointer hover:text-emerald-900"
                    onClick={() => setSelectedStatus("")}
                  />
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedLocation("");
                  setSelectedType("");
                  setSelectedCategory("");
                  setSelectedPriority("");
                  setSelectedStatus("");
                }}
                className="text-[11px] text-emerald-700 font-semibold hover:underline shrink-0 cursor-pointer ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Columns selection pills */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-700">Columns to Include in Report</h4>
              <span className="text-[11px] text-slate-400 font-medium">
                {selectedColumns[dataSource]?.length || 0} selected
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {columnsConfig[dataSource].map((col) => {
                const isActive = selectedColumns[dataSource].includes(col.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => handleToggleColumn(col.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer border transition-all ${
                      isActive
                        ? "bg-emerald-50 border-emerald-300 text-emerald-700 shadow-2xs font-semibold"
                        : "bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {col.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold transition-all shadow-2xs cursor-pointer flex-1 sm:flex-none text-center"
              >
                Clear Filters
              </button>

              <button
                type="button"
                onClick={runReport}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs flex-1 sm:flex-none"
              >
                <Play size={12} fill="white" /> Run Report
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-rose-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-white shadow-2xs"
              >
                <Download size={12} /> PDF
              </button>

              <button
                type="button"
                onClick={() => handleExport('excel')}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-emerald-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-white shadow-2xs"
              >
                <Download size={12} /> Excel
              </button>

              <button
                type="button"
                onClick={() => handleExport('csv')}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-blue-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-white shadow-2xs"
              >
                <Download size={12} /> CSV
              </button>

              <button
                type="button"
                onClick={openSendModal}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-white shadow-2xs"
              >
                <Send size={12} /> Send Now
              </button>

              <button
                type="button"
                onClick={openScheduleModal}
                className="col-span-2 sm:col-span-1 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-white shadow-2xs"
              >
                <Clock size={12} /> Save &amp; Schedule
              </button>
            </div>
          </div>
        </div>

        {/* Live Preview Section */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="p-3.5 sm:p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/60">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Report Results Preview</h3>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">
              {previewPagination.total || filteredData.length} Records Found
            </span>
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100">
                  {activeCols.map((c) => (
                    <th key={c.id} className="px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={activeCols.length || 1} className="text-center py-16 text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-6 h-6 border-2 border-slate-200 border-t-emerald-500 rounded-full animate-spin" />
                        <span>Running query calculations...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={activeCols.length || 1} className="text-center py-12 text-slate-400 font-medium">
                      No matching records loaded. Configure the settings above and click &quot;Run Report&quot;.
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                      {activeCols.map((c) => (
                        <td key={c.id} className="px-4 py-3 font-medium text-slate-700 whitespace-nowrap">
                          {c.getVal(row)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View */}
          <div className="block md:hidden space-y-2.5 p-3 sm:p-4">
            {loading ? (
              <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                <div className="w-6 h-6 border-2 border-slate-200 border-t-emerald-500 rounded-full animate-spin" />
                <span className="text-xs font-medium">Running query calculations...</span>
              </div>
            ) : filteredData.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs font-medium">
                No matching records loaded. Configure the settings above and click &quot;Run Report&quot;.
              </div>
            ) : (
              paginatedData.map((row, idx) => {
                const primaryCol = activeCols[0];
                const secondaryCol = activeCols[1];
                const remainingCols = activeCols.slice(2);

                return (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3.5 py-3 shadow-2xs flex flex-col transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[13px] font-bold text-slate-900 block truncate">
                          {primaryCol ? primaryCol.getVal(row) : `Item #${idx + 1}`}
                        </span>
                        {secondaryCol && (
                          <span className="text-[11px] text-slate-500 font-medium block truncate mt-0.5">
                            {secondaryCol.label}: <span className="text-slate-700 font-semibold">{secondaryCol.getVal(row)}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {remainingCols.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100/90 grid grid-cols-2 gap-2 text-xs">
                        {remainingCols.map((c) => (
                          <div key={c.id} className="min-w-0 bg-slate-50/70 border border-slate-100/90 rounded-lg px-2 py-1">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">
                              {c.label}
                            </span>
                            <span className="text-xs font-semibold text-slate-800 truncate block leading-tight">
                              {c.getVal(row)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Persistent Results Pagination */}
          {filteredData.length > 0 && (
            <PaginationBar
              page={previewPage}
              totalPages={Math.max(1, previewPagination.totalPages || 1)}
              total={previewPagination.total || filteredData.length}
              limit={previewLimit}
              onPageChange={(p) => runReport(p, previewLimit, true)}
              onLimitChange={(val) => {
                setPreviewLimit(val);
                runReport(1, val, true);
              }}
              itemLabel="records"
              limitOptions={[5, 10, 15, 20]}
              className="px-4 pb-3"
            />
          )}
        </div>
      </div>

      {/* TOAST alerts */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 max-w-[90vw] px-4 sm:px-5 py-3.5 rounded-xl shadow-lg border text-xs sm:text-sm font-bold flex items-center gap-2 z-[9999] transition-all animate-bounce ${
            toast.type === "error"
              ? "bg-rose-50 text-rose-700 border-rose-100"
              : "bg-emerald-50 text-emerald-700 border-emerald-100"
          }`}
        >
          {toast.type === "error" ? <AlertTriangle size={18} className="shrink-0" /> : <CheckCircle size={18} className="shrink-0" />}
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {/* MODALS */}

      {/* 1. Send via Email Modal */}
      <SmoothDialog
        isOpen={activeModal === "send"}
        onClose={() => setActiveModal(null)}
        maxWidth="max-w-md"
        className="p-5 sm:p-6"
      >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute right-4 top-4 p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 mb-1 flex items-center gap-2">
              <Send size={18} className="text-emerald-600 shrink-0" /> Send Custom Report
            </h2>
            <p className="text-slate-400 text-xs mb-5">Mail custom report exports directly to your inbox or team.</p>

            <div className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">Report Title</label>
                <input
                  type="text"
                  disabled
                  value={reportName}
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-50 text-slate-500 rounded-xl text-xs sm:text-sm font-medium outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">Recipient Email(s)</label>
                <input
                  type="text"
                  placeholder="e.g. analyst@auxcare.com"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white outline-none focus:border-emerald-500 transition-all text-slate-800 font-medium"
                />
                <span className="text-[10px] text-slate-400 font-medium">Separate multiple emails with commas.</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">File Format</label>
                <SearchableSelect
                  options={[
                    { value: "pdf", label: "PDF Document (.pdf)" },
                    { value: "excel", label: "Excel Spreadsheet (.xlsx)" },
                    { value: "csv", label: "CSV File (.csv)" },
                  ]}
                  value={emailFormat}
                  onChange={setEmailFormat}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">Custom Note (Optional)</label>
                <textarea
                  placeholder="Add a short message to recipients..."
                  rows={3}
                  value={emailNote}
                  onChange={(e) => setEmailNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white outline-none focus:border-emerald-500 transition-all text-slate-800 resize-none font-medium"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6 sm:mt-8 border-t border-slate-100 pt-4 sm:pt-5">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendEmail}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                disabled={loading}
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Send size={14} /> Send Now
                  </>
                )}
              </button>
            </div>
      </SmoothDialog>

      {/* 2. Schedule Report Modal */}
      <SmoothDialog
        isOpen={activeModal === "schedule"}
        onClose={() => setActiveModal(null)}
        maxWidth="max-w-md"
        className="p-5 sm:p-6"
      >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute right-4 top-4 p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 mb-1 flex items-center gap-2">
              <Clock size={18} className="text-emerald-600 shrink-0" /> Schedule Custom Report
            </h2>
            <p className="text-slate-400 text-xs mb-5">Setup recurring email schedules for automated exports.</p>

            <div className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">Schedule Name</label>
                <input
                  type="text"
                  value={scheduleName}
                  onChange={(e) => setScheduleName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white outline-none focus:border-emerald-500 transition-all text-slate-800 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-600">Frequency</label>
                  <SearchableSelect
                    options={[
                      { value: "daily", label: "Daily" },
                      { value: "weekly", label: "Weekly" },
                      { value: "monthly", label: "Monthly" },
                    ]}
                    value={scheduleFreq}
                    onChange={setScheduleFreq}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-600">Run Time</label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white outline-none focus:border-emerald-500 transition-all text-slate-800 font-medium"
                  />
                </div>
              </div>

              {scheduleFreq === "weekly" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-600">Day of Week</label>
                  <SearchableSelect
                    options={[
                      { value: "monday", label: "Monday" },
                      { value: "tuesday", label: "Tuesday" },
                      { value: "wednesday", label: "Wednesday" },
                      { value: "thursday", label: "Thursday" },
                      { value: "friday", label: "Friday" },
                      { value: "saturday", label: "Saturday" },
                      { value: "sunday", label: "Sunday" },
                    ]}
                    value={scheduleRunDay}
                    onChange={setScheduleRunDay}
                  />
                </div>
              )}

              {scheduleFreq === "monthly" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-600">Day of Month</label>
                  <SearchableSelect
                    options={Array.from({ length: 31 }, (_, i) => ({
                      value: String(i + 1),
                      label: `${i + 1}${
                        (i + 1) === 1 || (i + 1) === 21 || (i + 1) === 31 ? "st" :
                        (i + 1) === 2 || (i + 1) === 22 ? "nd" :
                        (i + 1) === 3 || (i + 1) === 23 ? "rd" : "th"
                      } Day`
                    }))}
                    value={scheduleRunDate}
                    onChange={setScheduleRunDate}
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">Recipient Emails</label>
                <input
                  type="text"
                  placeholder="e.g. managers@auxcare.com"
                  value={scheduleEmails}
                  onChange={(e) => setScheduleEmails(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white outline-none focus:border-emerald-500 transition-all text-slate-800 font-medium"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">File Format</label>
                <div className="flex flex-wrap gap-4 text-xs sm:text-sm font-semibold text-slate-600 py-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="customSchedFormat"
                      checked={scheduleFormat === "pdf"}
                      onChange={() => setScheduleFormat("pdf")}
                      className="accent-emerald-600 h-4 w-4"
                    />
                    PDF
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="customSchedFormat"
                      checked={scheduleFormat === "excel"}
                      onChange={() => setScheduleFormat("excel")}
                      className="accent-emerald-600 h-4 w-4"
                    />
                    Excel (.xlsx)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="customSchedFormat"
                      checked={scheduleFormat === "csv"}
                      onChange={() => setScheduleFormat("csv")}
                      className="accent-emerald-600 h-4 w-4"
                    />
                    CSV
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={scheduleActive}
                  onChange={(e) => setScheduleActive(e.target.checked)}
                  className="accent-emerald-600 rounded-sm h-4 w-4"
                />
                Active Schedule
              </label>
            </div>

            <div className="flex gap-3 mt-6 sm:mt-8 border-t border-slate-100 pt-4 sm:pt-5">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveSchedule}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <CheckCircle size={14} /> Save Schedule
              </button>
            </div>
      </SmoothDialog>
      {/* Source Filters Modal / Drawer */}
      {showFilterSheet && (
        <div
          className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowFilterSheet(false)}
        >
          {/* Backdrop */}
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-sheet-fade-in" />

          {/* Bottom Sheet Drawer on Mobile / Centered Modal on Desktop */}
          <div
            className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl z-[501] flex flex-col max-h-[85vh] sm:max-h-[90vh] animate-sheet-slide-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="sm:hidden w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-3 shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={18} className="text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Source Filters
                </h3>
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

            {/* Scrollable Body - ONLY Source Filters */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {dataSource === "assets" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Location</label>
                    <SearchableSelect
                      options={[{ value: "", label: "All Locations" }, ...locations.map((l) => ({ value: l.id, label: l.name }))]}
                      value={selectedLocation}
                      onChange={setSelectedLocation}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Asset Type</label>
                    <SearchableSelect
                      options={[
                        { value: "", label: "All Types" },
                        { value: "Laptop", label: "Laptop" },
                        { value: "Desktop", label: "Desktop" },
                        { value: "Mobile", label: "Mobile" },
                        { value: "Monitor", label: "Monitor" },
                      ]}
                      value={selectedType}
                      onChange={setSelectedType}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
                    <SearchableSelect
                      options={[
                        { value: "", label: "All Status" },
                        { value: "available", label: "Available" },
                        { value: "allocated", label: "Allocated" },
                        { value: "maintenance", label: "Maintenance" },
                      ]}
                      value={selectedStatus}
                      onChange={setSelectedStatus}
                      className="w-full"
                    />
                  </div>
                </>
              )}

              {dataSource === "tickets" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Location</label>
                    <SearchableSelect
                      options={[{ value: "", label: "All Locations" }, ...locations.map((l) => ({ value: l.id, label: l.name }))]}
                      value={selectedLocation}
                      onChange={setSelectedLocation}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Category</label>
                    <SearchableSelect
                      options={[
                        { value: "", label: "All Categories" },
                        { value: "hardware_malfunction", label: "Hardware" },
                        { value: "software_issue", label: "Software" },
                        { value: "general_it", label: "General IT" },
                      ]}
                      value={selectedCategory}
                      onChange={setSelectedCategory}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Priority</label>
                    <SearchableSelect
                      options={[
                        { value: "", label: "All Priorities" },
                        { value: "low", label: "Low" },
                        { value: "medium", label: "Medium" },
                        { value: "high", label: "High" },
                        { value: "critical", label: "Critical" },
                      ]}
                      value={selectedPriority}
                      onChange={setSelectedPriority}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
                    <SearchableSelect
                      options={[
                        { value: "", label: "All Status" },
                        { value: "pending", label: "Pending" },
                        { value: "in_progress", label: "In Progress" },
                        { value: "resolved", label: "Resolved" },
                        { value: "closed", label: "Closed" },
                      ]}
                      value={selectedStatus}
                      onChange={setSelectedStatus}
                      className="w-full"
                    />
                  </div>
                </>
              )}

              {dataSource === "licenses" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
                  <SearchableSelect
                    options={[
                      { value: "", label: "All Status" },
                      { value: "available", label: "Available" },
                      { value: "active", label: "Active" },
                      { value: "expired", label: "Expired" },
                    ]}
                    value={selectedStatus}
                    onChange={setSelectedStatus}
                    className="w-full"
                  />
                </div>
              )}

              {dataSource === "allocations" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
                  <SearchableSelect
                    options={[
                      { value: "", label: "All Status" },
                      { value: "active", label: "Active" },
                      { value: "returned", label: "Returned" },
                    ]}
                    value={selectedStatus}
                    onChange={setSelectedStatus}
                    className="w-full"
                  />
                </div>
              )}

              {dataSource === "audit" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Action type</label>
                  <SearchableSelect
                    options={[
                      { value: "", label: "All Actions" },
                      { value: "CREATE", label: "Create Action" },
                      { value: "UPDATE", label: "Update Action" },
                      { value: "DELETE", label: "Delete Action" },
                    ]}
                    value={selectedStatus}
                    onChange={setSelectedStatus}
                    className="w-full"
                  />
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedLocation("");
                  setSelectedStatus("");
                  setSelectedType("");
                  setSelectedPriority("");
                  setSelectedCategory("");
                }}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl bg-white cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => setShowFilterSheet(false)}
                className="px-6 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs cursor-pointer border-none flex items-center gap-1.5"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
