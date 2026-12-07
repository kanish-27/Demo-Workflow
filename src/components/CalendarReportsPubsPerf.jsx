import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
  Send,
  Star,
  X,
} from 'lucide-react';
import {
  extractDoi,
  fetchDoiMetadata,
  isPatentIdentifier,
} from '../utils/doiLookup';
import {
  AllocatedCompletedChart,
  StarBadge,
  StatusPill,
} from './SharedUI';
import {
  DEMO_TODAY,
  WORKFLOW_STAGES,
  daysDiff,
  formatDisplayDate,
  formatLongDate,
} from '../data/workflowData';

/* ==================== CALENDAR VIEW ==================== */
export function CalendarView({ activeUser, tasks, dailyLogs, onOpenDay }) {
  const [yearMonth, setYearMonth] = useState({ year: 2026, month: 11 }); // 11 = Dec (0-indexed)
  const [selectedDay, setSelectedDay] = useState(DEMO_TODAY);
  const [scope, setScope] = useState('my'); // 'my' | 'centre'

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const shiftMonth = (delta) => {
    const dt = new Date(yearMonth.year, yearMonth.month + delta, 1);
    setYearMonth({ year: dt.getFullYear(), month: dt.getMonth() });
  };

  const firstDay = new Date(yearMonth.year, yearMonth.month, 1);
  // Monday-start grid
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(yearMonth.year, yearMonth.month, 1 - startOffset);

  const cells = [];
  for (let i = 0; i < 35; i++) {
    const dt = new Date(gridStart);
    dt.setDate(gridStart.getDate() + i);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    cells.push({
      iso,
      dayNum: dt.getDate(),
      inMonth: dt.getMonth() === yearMonth.month,
    });
  }

  const scopedTasks =
    scope === 'my' && activeUser.level === 4
      ? tasks.filter((t) => t.assigneeId === activeUser.id)
      : activeUser.level === 3
        ? tasks.filter((t) => t.centre === activeUser.centre)
        : tasks;

  const selectedDayLogs = Object.values(dailyLogs).filter(
    (l) => l.date === selectedDay && (scope === 'centre' || activeUser.level <= 3 || l.personId === activeUser.id)
  );
  const selectedDayHours = selectedDayLogs.reduce(
    (s, l) => s + l.entries.reduce((a, e) => a + Number(e.hours || 0), 0),
    0
  );
  const selectedDueTasks = scopedTasks.filter((t) => t.dueDate === selectedDay);

  const overdueTasks = scopedTasks.filter(
    (t) => t.status !== 'Accepted' && daysDiff(DEMO_TODAY, t.dueDate) < 0
  );
  const dueSoonTasks = scopedTasks.filter((t) => {
    const d = daysDiff(DEMO_TODAY, t.dueDate);
    return t.status !== 'Accepted' && d >= 0 && d <= 7;
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">Calendar</h1>
        <p className="text-xs text-slate-500 mt-0.5">Work map, workload density, and pending work by date</p>
      </div>

      <div className="rounded-xl bg-white border border-[#E2E8F0] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-2 rounded-lg border border-[#CBD5E1] hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold text-[#0F172A] min-w-[140px] text-center">
            {monthNames[yearMonth.month]} {yearMonth.year}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-2 rounded-lg border border-[#CBD5E1] hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setYearMonth({ year: 2026, month: 11 });
              setSelectedDay(DEMO_TODAY);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            This month
          </button>
        </div>

        <div className="flex items-center gap-1 bg-[#F8FAFC] p-1 rounded-lg border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setScope('my')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              scope === 'my' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My work
          </button>
          <button
            type="button"
            onClick={() => setScope('centre')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              scope === 'centre' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Centre work
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-xl bg-white border border-[#E2E8F0] overflow-hidden">
          <div className="grid grid-cols-7 bg-[#0F172A] text-white text-[11px] font-semibold uppercase tracking-wider">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2.5 px-3 text-center">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E8F0]">
            {cells.map((cell) => {
              const plannedCount = scopedTasks.filter((t) => t.allocatedDate === cell.iso).length;
              const dueCount = scopedTasks.filter((t) => t.dueDate === cell.iso).length;
              const logs = Object.values(dailyLogs).filter(
                (l) => l.date === cell.iso && (scope === 'centre' || activeUser.level <= 3 || l.personId === activeUser.id)
              );
              const hasReport = logs.some((l) => l.status === 'Approved' || l.status === 'Awaiting review');
              const isSelected = cell.iso === selectedDay;
              const isToday = cell.iso === DEMO_TODAY;
              const loadCount = plannedCount + dueCount + logs.reduce((s, l) => s + l.entries.length, 0);

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso)}
                  className={`min-h-[84px] p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    !cell.inMonth ? 'bg-[#F8FAFC] text-slate-400' : loadCount > 0 ? 'bg-emerald-50/40' : 'bg-white'
                  } ${isSelected ? 'ring-2 ring-inset ring-[#2563EB]' : 'hover:bg-slate-50'}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-mono-tabular font-semibold ${
                        isToday
                          ? 'w-6 h-6 rounded-full bg-[#0F172A] text-white inline-flex items-center justify-center'
                          : ''
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {hasReport && <span className="w-2 h-2 rounded-full bg-emerald-600" title="Report submitted" />}
                  </div>
                  <div className="space-y-1 mt-1">
                    {plannedCount > 0 && (
                      <div className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-medium text-slate-700 truncate">
                        {plannedCount} planned
                      </div>
                    )}
                    {dueCount > 0 && (
                      <div className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px] font-medium text-sky-900 truncate">
                        {dueCount} due
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span>Workload:</span>
              <span className="w-3 h-3 rounded bg-white border border-slate-200 inline-block" />
              <span className="w-3 h-3 rounded bg-emerald-50 border border-emerald-200 inline-block" />
              <span className="w-3 h-3 rounded bg-emerald-200 inline-block" />
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
              <span>none → high</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
              <span>report submitted</span>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">{formatLongDate(selectedDay)}</h2>
            </div>
            <p className="text-xs font-mono-tabular text-slate-500">
              {selectedDayLogs.reduce((s, l) => s + l.entries.length, 0)} entries on map · {selectedDayHours} h logged
            </p>
            {selectedDueTasks.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Due on this date</div>
                {selectedDueTasks.map((t) => (
                  <div key={t.id} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]">
                    {t.title} · <span className="font-normal text-slate-500">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
            {selectedDayLogs.length === 0 && selectedDueTasks.length === 0 && (
              <p className="text-xs text-slate-500">Nothing scheduled or logged on this date.</p>
            )}
            <button
              type="button"
              onClick={() => onOpenDay(selectedDay)}
              className="w-full py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-slate-50 cursor-pointer"
            >
              Open {formatDisplayDate(selectedDay)} in Daily Workflow
            </button>
          </div>

          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#0F172A]">Pending work</h3>
            <p className="text-xs text-slate-500">
              {overdueTasks.length} overdue · {dueSoonTasks.length} due within 7 days
            </p>
            {overdueTasks.length === 0 && dueSoonTasks.length === 0 ? (
              <p className="text-xs text-slate-500 pt-1">Nothing overdue and nothing due in the next seven days.</p>
            ) : (
              <div className="space-y-2 pt-2">
                {[...overdueTasks, ...dueSoonTasks].map((t) => (
                  <div key={t.id} className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs">
                    <div className="font-semibold text-[#0F172A]">{t.title}</div>
                    <div className="text-[11px] text-amber-800 mt-0.5">
                      Due {formatDisplayDate(t.dueDate)} · {t.status}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== DAILY REPORTS VIEW ==================== */
export function DailyReportsView({
  activeUser,
  hierarchy,
  tasks = [],
  dailyLogs,
  onViewDay,
  onReviewDailyReport,
  onSubmitSectionReport,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [applied, setApplied] = useState({ status: 'All', from: '', to: '' });
  const [showSectionModal, setShowSectionModal] = useState(false);

  const myTasks = tasks.filter(
    (t) => t.assigneeId === activeUser.id || t.centre === activeUser.centre
  );
  const [secTaskId, setSecTaskId] = useState(myTasks[0]?.id || '');
  const [secLabel, setSecLabel] = useState('');
  const [secStage, setSecStage] = useState(myTasks[0]?.stage || 'Execution');
  const [secHours, setSecHours] = useState('1.5');
  const [secSummary, setSecSummary] = useState('');
  const [secNextPlan, setSecNextPlan] = useState('');
  const [secBlocker, setSecBlocker] = useState('');

  const peopleById = Object.fromEntries(hierarchy.map((p) => [p.id, p]));
  const isManager = activeUser.level <= 3;

  const allReports = Object.values(dailyLogs)
    .filter((log) => {
      if (log.status === 'Draft' || log.entries.length === 0) return false;
      const person = peopleById[log.personId];
      if (!isManager && log.personId !== activeUser.id) return false;
      if (activeUser.level === 3 && person?.centre !== activeUser.centre) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const filtered = allReports.filter((r) => {
    if (applied.status !== 'All' && r.status !== applied.status) return false;
    if (applied.from && r.date < applied.from) return false;
    if (applied.to && r.date > applied.to) return false;
    return true;
  });

  const awaitingCount = filtered.filter((r) => r.status === 'Awaiting review').length;
  const approvedCount = filtered.filter((r) => r.status === 'Approved').length;
  const returnedCount = filtered.filter((r) => r.status === 'Returned').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Daily reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">Submitted reports and hierarchy review status</p>
        </div>
        {isManager ? (
          <StarBadge label="★ L2/L3 Inline Approve & Return Queue Active" />
        ) : (
          onSubmitSectionReport && (
            <button
              type="button"
              onClick={() => {
                setSecTaskId(myTasks[0]?.id || '');
                setSecStage(myTasks[0]?.stage || 'Execution');
                setShowSectionModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit Section Report</span>
            </button>
          )
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 flex flex-wrap items-end gap-3">
        <div className="w-44">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white"
          >
            <option value="All">All</option>
            <option value="Awaiting review">Awaiting review</option>
            <option value="Approved">Approved</option>
            <option value="Returned">Returned</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm font-mono-tabular"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm font-mono-tabular"
          />
        </div>
        <button
          type="button"
          onClick={() => setApplied({ status: statusFilter, from: fromDate, to: toDate })}
          className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter('All');
            setFromDate('');
            setToDate('');
            setApplied({ status: 'All', from: '', to: '' });
          }}
          className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Clear
        </button>
      </div>

      {/* Reports Ledger */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <span className="text-sm font-bold text-[#0F172A]">{filtered.length} reports</span>
            <span className="text-xs text-slate-500 ml-3">
              {awaitingCount} awaiting review · {approvedCount} approved · {returnedCount} returned
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-slate-500 bg-[#F8FAFC]">
                <th className="py-2.5 px-5 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Person</th>
                <th className="py-2.5 px-3 font-semibold">Summary</th>
                <th className="py-2.5 px-3 font-semibold text-right">Hours</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {filtered.map((rep) => {
                const person = peopleById[rep.personId];
                const totalHrs = rep.entries.reduce((s, e) => s + Number(e.hours || 0), 0);
                const summary = rep.entries
                  .map((e) => `• ${e.taskTitle} — ${e.stage}, ${e.hours} h: ${e.notes}`)
                  .join(' ');
                return (
                  <tr key={`${rep.personId}::${rep.date}`} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-5 whitespace-nowrap font-mono-tabular font-semibold text-[#0F172A]">
                      {formatDisplayDate(rep.date)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A]">{person?.name}</div>
                      <div className="text-[11px] text-slate-400">{person?.centre}</div>
                    </td>
                    <td className="py-3.5 px-3 max-w-xl text-slate-600 leading-relaxed">
                      <p className="line-clamp-2">{summary}</p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular font-semibold text-[#0F172A]">
                      {totalHrs}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusPill status={rep.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {isManager && rep.status === 'Awaiting review' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onReviewDailyReport(rep.personId, rep.date, 'Approved', 'Approved by hierarchy reviewer.')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                              title="Approve & Lock"
                            >
                              <Check className="w-3 h-3" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onReviewDailyReport(rep.personId, rep.date, 'Returned', 'Returned for additional detail.')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-300 text-red-700 hover:bg-red-50 cursor-pointer"
                              title="Return to staff"
                            >
                              <RotateCcw className="w-3 h-3" /> Return
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onViewDay(rep.personId, rep.date)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#CBD5E1] text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                        >
                          View day <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showSectionModal && onSubmitSectionReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setShowSectionModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Submit Section Report</h2>
                <p className="text-[11px] text-slate-500">
                  Submits directly for today ({formatDisplayDate(DEMO_TODAY)}) to your L3 Centre Head
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSectionModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!secSummary.trim()) return;
                onSubmitSectionReport({
                  taskId: secTaskId,
                  sectionLabel: secLabel,
                  stage: secStage,
                  hours: secHours,
                  summary: secSummary,
                  nextDayPlan: secNextPlan,
                  blocker: secBlocker,
                });
                setSecLabel('');
                setSecSummary('');
                setSecNextPlan('');
                setSecBlocker('');
                setShowSectionModal(false);
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Task / Section
                  </label>
                  <select
                    value={secTaskId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSecTaskId(nextId);
                      const t = myTasks.find((x) => x.id === nextId);
                      if (t) setSecStage(t.stage);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs bg-white"
                  >
                    {myTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                    <option value="">General Section</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Section Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={secLabel}
                    onChange={(e) => setSecLabel(e.target.value)}
                    placeholder="e.g., Literature Review · Sec 2"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stage</label>
                  <select
                    value={secStage}
                    onChange={(e) => setSecStage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs bg-white"
                  >
                    {WORKFLOW_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hours</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="12"
                    value={secHours}
                    onChange={(e) => setSecHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Completed / Report Summary
                </label>
                <textarea
                  rows={3}
                  value={secSummary}
                  onChange={(e) => setSecSummary(e.target.value)}
                  placeholder="Describe completed work for this section..."
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Next Plan (Optional)
                  </label>
                  <input
                    type="text"
                    value={secNextPlan}
                    onChange={(e) => setSecNextPlan(e.target.value)}
                    placeholder="Next milestone"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Blocker (Optional)
                  </label>
                  <input
                    type="text"
                    value={secBlocker}
                    onChange={(e) => setSecBlocker(e.target.value)}
                    placeholder="Flag blocker to L3"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                </div>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSectionModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Report</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== PUBLICATIONS VIEW ==================== */
const DOI_PATENT_CATALOG = {
  '10.1016/j.compositesb.2026.11042': {
    title: 'Fatigue & Fracture Behavior of Banana-Sisal Hybrid Epoxy Leaf Springs',
    category: 'sci',
    venue: 'Composites Part B: Engineering (Elsevier · IF 12.7)',
    proofFile: 'Elsevier_CompositesB_Proof_2026.pdf',
  },
  '10.1007/s13399-026-05112': {
    title: 'Alkaline Surface Modification Effects on Natural-Fibre Polymer Laminates',
    category: 'scopus-journal',
    venue: 'Biomass Conversion and Biorefinery (Springer · Scopus Q1)',
    proofFile: 'Springer_BCR_Acceptance_2026.pdf',
  },
  'IN-202641084512': {
    title: 'Multi-Board Overcurrent Cutoff Agriculture Weeder Assembly (Design Patent)',
    category: 'conf-chapter',
    venue: 'Indian Patent Office — Design & Utility Registry',
    proofFile: 'IPO_Form1_Filing_Receipt_2026.pdf',
  },
};

export function PublicationsView({ publicationPlan, onAddPublication }) {
  const [showAdd, setShowAdd] = useState(true);
  const [identifier, setIdentifier] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('sci');
  const [venue, setVenue] = useState('');
  const [proofFile, setProofFile] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupStatus, setLookupStatus] = useState(null);
  const lookupAbortRef = useRef(null);

  const totalCurrent = publicationPlan.quotas.reduce((s, q) => s + q.current, 0);
  const totalPct = Math.min(100, Math.round((totalCurrent / publicationPlan.totalTarget) * 100));
  const citePct = Math.min(
    100,
    Math.round((publicationPlan.citationsCurrent / publicationPlan.citationsTarget) * 100)
  );
  const stillNeeded = publicationPlan.quotas
    .map((q) => `${Math.max(0, q.target - q.current)} × ${q.id === 'sci' ? 'SCI' : q.id === 'scopus-journal' ? 'Scopus/WoS' : 'Conf / chapter'}`)
    .join(' · ');

  const handleAutoFill = async (rawId) => {
    const query = (rawId ?? identifier).trim();
    if (!query) return;

    lookupAbortRef.current?.abort();
    const extractedDoi = extractDoi(query);
    const catalogKey = DOI_PATENT_CATALOG[query]
      ? query
      : extractedDoi && DOI_PATENT_CATALOG[extractedDoi]
        ? extractedDoi
        : null;

    if (catalogKey) {
      const exact = DOI_PATENT_CATALOG[catalogKey];
      setIdentifier(catalogKey);
      setTitle(exact.title);
      setCategory(exact.category);
      setVenue(exact.venue);
      setProofFile(exact.proofFile);
      setAuthors('');
      setYear('2026');
      setSourceUrl(extractedDoi ? `https://doi.org/${catalogKey}` : '');
      setPdfUrl('');
      setIsLookingUp(false);
      setLookupStatus({
        type: 'success',
        message: `Auto-filled verified metadata & attached ${exact.proofFile}`,
      });
      return;
    }

    if (isPatentIdentifier(query)) {
      setIdentifier(query);
      setTitle(`Design & Utility Filing (${query}) — Mechanical Prototype Assembly`);
      setCategory('conf-chapter');
      setVenue('Indian Patent Office · Published Application');
      setProofFile(`Patent_Receipt_${query.replace(/[^A-Za-z0-9]/g, '_')}.pdf`);
      setAuthors('');
      setYear('');
      setSourceUrl('');
      setPdfUrl('');
      setIsLookingUp(false);
      setLookupStatus({
        type: 'success',
        message: 'Resolved Patent Application metadata & attached filing receipt.',
      });
      return;
    }

    if (!extractedDoi) {
      setIsLookingUp(false);
      setAuthors('');
      setYear('');
      setSourceUrl('');
      setPdfUrl('');
      setLookupStatus({
        type: 'error',
        message:
          'Could not detect a valid DOI (e.g. 10.1038/s41586-020-2649-2 or https://doi.org/...) or Patent No. Please verify or enter details manually.',
      });
      return;
    }

    setIdentifier(extractedDoi);
    setIsLookingUp(true);
    setLookupStatus(null);

    const controller = new AbortController();
    lookupAbortRef.current = controller;

    try {
      const meta = await fetchDoiMetadata(extractedDoi, controller.signal);
      if (controller.signal.aborted) return;

      setTitle(meta.title || '');
      setCategory(meta.category || 'sci');
      setVenue(meta.venue || '');
      setAuthors(meta.authors || '');
      setYear(meta.year || '');
      setSourceUrl(meta.sourceUrl || `https://doi.org/${extractedDoi}`);
      setPdfUrl(meta.pdfUrl || '');
      setProofFile('');
      setLookupStatus({
        type: 'success',
        message: `Extracted paper metadata via ${meta.provider}${meta.year ? ` (${meta.year})` : ''}. Please confirm Index Tier (SCI vs Scopus/WoS).`,
      });
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setAuthors('');
      setYear('');
      setSourceUrl(`https://doi.org/${extractedDoi}`);
      setPdfUrl('');
      setProofFile('');
      setLookupStatus({
        type: 'error',
        message: err?.message || `Failed to extract metadata for DOI "${extractedDoi}".`,
      });
    } finally {
      if (lookupAbortRef.current === controller) {
        setIsLookingUp(false);
      }
    }
  };

  const handleIdentifierPaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    if (!pasted.trim()) return;
    if (extractDoi(pasted) || DOI_PATENT_CATALOG[pasted.trim()] || isPatentIdentifier(pasted)) {
      e.preventDefault();
      handleAutoFill(pasted);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!title.trim() || !venue.trim()) return;
    onAddPublication({
      title: title.trim(),
      category,
      venue: venue.trim(),
      identifier: identifier.trim(),
      proofFile: proofFile.trim(),
      authors: authors.trim(),
      year: year.trim(),
      sourceUrl: sourceUrl.trim(),
      pdfUrl: pdfUrl.trim(),
    });
    setIdentifier('');
    setTitle('');
    setVenue('');
    setProofFile('');
    setAuthors('');
    setYear('');
    setSourceUrl('');
    setPdfUrl('');
    setLookupStatus(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Publications</h1>
          <p className="text-xs text-slate-500 mt-0.5">Your record against the Institutional Publication Action Plan</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAdd ? 'Hide Auto-Fill Logger' : 'Log Publication Output'}</span>
          <StarBadge compact label="★ DOI / Patent Auto-Fill" />
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="rounded-xl bg-white border border-blue-200 p-5 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 fill-amber-500 text-amber-600" />
              <h2 className="text-sm font-bold text-[#0F172A]">DOI / Patent Number Auto-Fill</h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-medium">Try sample:</span>
              {Object.keys(DOI_PATENT_CATALOG).map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handleAutoFill(sample)}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 hover:text-[#2563EB] font-mono-tabular text-slate-700 cursor-pointer transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Lookup Bar */}
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                DOI or Patent Application No.
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  onPaste={handleIdentifierPaste}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAutoFill();
                    }
                  }}
                  placeholder="Paste DOI (10.1038/... or https://doi.org/...) or Patent No."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-mono-tabular focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleAutoFill()}
              disabled={isLookingUp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLookingUp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isLookingUp ? 'Extracting...' : 'Auto-Fill Metadata'}</span>
            </button>
          </div>

          {lookupStatus && (
            <div
              className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                lookupStatus.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              {lookupStatus.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{lookupStatus.message}</span>
            </div>
          )}

          {(authors || year || sourceUrl || pdfUrl) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {authors && (
                <span>
                  <strong className="text-slate-900">Authors:</strong> {authors}
                </span>
              )}
              {year && (
                <span>
                  <strong className="text-slate-900">Year:</strong> {year}
                </span>
              )}
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-medium"
                >
                  DOI Record <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {pdfUrl && (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
                >
                  Open-Access PDF <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Paper / Chapter / Patent Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Auto-filled or type title manually"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Index Tier</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white"
              >
                <option value="sci">SCI Journal</option>
                <option value="scopus-journal">Scopus / WoS Journal</option>
                <option value="conf-chapter">Conference / Book Chapter / Patent</option>
              </select>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Journal / Registry</label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Venue"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
                  required
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer h-[38px]">
                Save
              </button>
            </div>
          </div>

          {proofFile && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <Paperclip className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Attached Proof: <strong>{proofFile}</strong></span>
            </div>
          )}
        </form>
      )}

      <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-[#0F172A]">{publicationPlan.planTitle}</h2>
              <StatusPill status={totalCurrent >= publicationPlan.totalTarget ? 'On Track' : publicationPlan.status} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {publicationPlan.designation} · {publicationPlan.window}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {publicationPlan.quotas.map((q) => (
            <div key={q.id} className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 min-h-[28px]">{q.label}</div>
              <div className="mt-2 text-2xl font-bold font-mono-tabular text-[#0F172A]">
                {q.current} <span className="text-base font-normal text-slate-400">/ {q.target}</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">{Math.max(0, q.target - q.current)} to go</div>
            </div>
          ))}

          <div className="rounded-xl bg-white border border-[#E2E8F0] border-t-2 border-t-[#2563EB] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 min-h-[28px]">TOTAL PUBLICATIONS</div>
            <div className="mt-2 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {totalCurrent} <span className="text-base font-normal text-slate-400">/ {publicationPlan.totalTarget}</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-[#2563EB] rounded-full transition-all" style={{ width: `${Math.max(4, totalPct)}%` }} />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 min-h-[28px]">CITATIONS (SCOPUS/WOS)</div>
            <div className="mt-2 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {publicationPlan.citationsCurrent} <span className="text-base font-normal text-slate-400">/ {publicationPlan.citationsTarget}</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div className="h-full bg-[#2563EB] rounded-full transition-all" style={{ width: `${citePct}%` }} />
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-600">
          Still needed: <span className="font-semibold text-[#0F172A]">{stillNeeded}</span>
        </div>
      </div>

      <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
        <h3 className="text-sm font-bold text-[#0F172A]">Your publications in 2026</h3>
        <p className="text-xs text-slate-500 mb-3">{publicationPlan.records.length} recorded</p>
        {publicationPlan.records.length === 0 ? (
          <p className="text-xs text-slate-500">Nothing recorded yet for 2026.</p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {publicationPlan.records.map((rec, i) => (
              <div key={i} className="py-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <BookOpen className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A]">{rec.title}</div>
                    <div className="text-xs text-slate-500">
                      {rec.venue}
                      {rec.authors ? ` · ${rec.authors}` : ''}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      {rec.identifier && (
                        rec.sourceUrl || extractDoi(rec.identifier) ? (
                          <a
                            href={rec.sourceUrl || `https://doi.org/${extractDoi(rec.identifier)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#2563EB] text-[10px] font-mono-tabular transition-colors"
                          >
                            ID: {rec.identifier} <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono-tabular">
                            ID: {rec.identifier}
                          </span>
                        )
                      )}
                      {rec.pdfUrl && (
                        <a
                          href={rec.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 hover:underline text-[10px] font-medium"
                        >
                          <FileText className="w-3 h-3" /> Open-Access PDF
                        </a>
                      )}
                      {rec.proofFile && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-[#1D4ED8] text-[10px] font-medium">
                          <FileText className="w-3 h-3" /> {rec.proofFile}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  {rec.category.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== PERFORMANCE MONITORING VIEW ==================== */
export function PerformanceView({ hierarchy, tasks, dailyLogs }) {
  const [period, setPeriod] = useState('30 days');
  const [showStageNums, setShowStageNums] = useState(true);

  const staff = hierarchy.filter((h) => h.level === 4);
  const completedTasks = tasks.filter((t) => t.status === 'Accepted');
  const completionPct = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;
  const onTimeCount = completedTasks.filter((t) => !t.closedDate || t.closedDate <= t.dueDate).length;
  const onTimePct = completedTasks.length ? Math.round((onTimeCount / completedTasks.length) * 100) : 100;

  const totalHours = Object.values(dailyLogs).reduce(
    (s, l) => s + l.entries.reduce((a, e) => a + Number(e.hours || 0), 0),
    0
  );

  // Open work by stage
  const openTasks = tasks.filter((t) => t.status !== 'Accepted');
  const stageCounts = WORKFLOW_STAGES.map((stg) => ({
    label: stg.label,
    color: stg.color,
    count: openTasks.filter((t) => t.stage === stg.id).length,
  })).filter((x) => x.count > 0);
  const maxStage = Math.max(1, ...stageCounts.map((s) => s.count));

  // 14-day series
  const chartDays = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(DEMO_TODAY + 'T00:00:00');
    dt.setDate(dt.getDate() - i);
    const iso = dt.toISOString().slice(0, 10);
    chartDays.push({
      iso,
      label: `${dt.getDate()}/${dt.getMonth() + 1}`,
      allocated: tasks.filter((t) => t.allocatedDate === iso).length,
      completed: tasks.filter((t) => t.closedDate === iso).length,
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">Performance monitoring</h1>
        <p className="text-xs text-slate-500 mt-0.5">Completion, punctuality, effort &amp; weighted hierarchy scorecard</p>
      </div>

      {/* Period selector */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] px-4 py-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-600">Period</span>
        <div className="inline-flex rounded-lg border border-[#CBD5E1] overflow-hidden bg-[#F8FAFC]">
          {['7 days', '30 days', '90 days', 'This month'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                period === p ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-[#E2E8F0] border-t-2 border-t-[#2563EB] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">COMPLETION</div>
          <div className="mt-2.5 text-3xl font-bold font-mono-tabular text-[#0F172A]">{completionPct}%</div>
          <div className="mt-2 text-xs text-slate-500">
            {completedTasks.length} of {tasks.length} tasks · {period}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">ON-TIME DELIVERY</div>
          <div className="mt-2.5 text-4xl font-bold font-mono-tabular text-[#2563EB]">{onTimePct}%</div>
          <div className="mt-2 text-xs text-slate-500">of closed tasks met their due date</div>
        </div>
        <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">HOURS LOGGED</div>
          <div className="mt-2.5 text-4xl font-bold font-mono-tabular text-[#0F172A]">{totalHours.toFixed(1)}</div>
          <div className="mt-2 text-xs text-slate-500">across submitted &amp; active work maps</div>
        </div>
        <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">AVG TURNAROUND</div>
          <div className="mt-2.5 text-4xl font-bold font-mono-tabular text-[#0F172A]">6 d</div>
          <div className="mt-2 text-xs text-slate-500">allocation to completion</div>
        </div>
      </div>

      {/* Throughput Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl bg-white border border-[#E2E8F0] p-5">
          <h2 className="text-sm font-bold text-[#0F172A]">Allocated vs completed</h2>
          <p className="text-xs text-slate-500 mb-3">Tasks per day</p>
          <AllocatedCompletedChart series={chartDays} />
        </div>

        <div className="lg:col-span-5 rounded-xl bg-white border border-[#E2E8F0] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">Open work by stage</h2>
            <p className="text-xs text-slate-500 mb-4">Where unfinished work is sitting, most first</p>
            <div className="space-y-3">
              {stageCounts.map((s) => (
                <div key={s.label} className="flex items-center gap-3">
                  <div className="w-28 text-xs text-slate-600 text-right truncate">{s.label}</div>
                  <div className="flex-1 h-4 bg-[#F1F5F9] rounded overflow-hidden">
                    <div
                      className="h-full rounded"
                      style={{ width: `${(s.count / maxStage) * 100}%`, backgroundColor: s.color }}
                    />
                  </div>
                  {showStageNums && (
                    <span className="w-5 text-xs font-mono-tabular font-bold text-[#0F172A] text-right">
                      {s.count}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowStageNums((v) => !v)}
            className="mt-4 text-xs text-slate-500 hover:text-slate-800 text-left cursor-pointer"
          >
            {showStageNums ? '▾ Hide the numbers' : '▸ Show the numbers'}
          </button>
        </div>
      </div>

      {/* Scorecard */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-600">
            Scorecard · {period}
          </h2>
          <StarBadge label="★ Multi-Staff Hierarchy Comparison" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-slate-500 bg-[#F8FAFC]">
                <th className="py-2.5 px-5 font-semibold">Person</th>
                <th className="py-2.5 px-3 font-semibold">Centre</th>
                <th className="py-2.5 px-3 font-semibold text-right">Tasks</th>
                <th className="py-2.5 px-3 font-semibold text-right">Closed</th>
                <th className="py-2.5 px-3 font-semibold">Completion</th>
                <th className="py-2.5 px-3 font-semibold text-right">On Time</th>
                <th className="py-2.5 px-3 font-semibold text-right">Hours</th>
                <th className="py-2.5 px-3 font-semibold text-right">Reported</th>
                <th className="py-2.5 px-3 font-semibold text-right">Open</th>
                <th className="py-2.5 px-5 font-semibold text-right">Score ↓</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {staff
                .map((person) => {
                  const pTasks = tasks.filter((t) => t.assigneeId === person.id);
                  const closed = pTasks.filter((t) => t.status === 'Accepted').length;
                  const comp = pTasks.length ? Math.round((closed / pTasks.length) * 100) : 0;
                  const onTime = 100;
                  const pLogs = Object.values(dailyLogs).filter((l) => l.personId === person.id);
                  const hrs = pLogs.reduce(
                    (s, l) => s + l.entries.reduce((a, e) => a + Number(e.hours || 0), 0),
                    0
                  );
                  const repPct = person.id === 'l4-tamil' ? 85 : pLogs.length > 0 ? 78 : 65;
                  const score = Math.round(0.45 * comp + 0.35 * onTime + 0.2 * repPct);
                  return { person, pTasks, closed, comp, onTime, hrs, repPct, score };
                })
                .sort((a, b) => b.score - a.score)
                .map(({ person, pTasks, closed, comp, onTime, hrs, repPct, score }) => (
                  <tr key={person.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#0F172A]">{person.name}</div>
                      <div className="text-[11px] text-slate-400">{person.role}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 font-mono-tabular font-semibold text-slate-700">
                        {person.centre}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular">{pTasks.length}</td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular">{closed}</td>
                    <td className="py-3.5 px-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${comp < 60 ? 'bg-amber-500' : 'bg-[#2563EB]'}`}
                            style={{ width: `${comp}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-slate-600">{comp}%</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular">{onTime}%</td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular">{hrs.toFixed(1)}</td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular">{repPct}%</td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular">{pTasks.length - closed}</td>
                    <td className="py-3.5 px-5 text-right font-mono-tabular font-bold text-sm text-[#0F172A]">
                      {score}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] text-slate-500 leading-relaxed">
          Score = 45% completion + 35% on-time delivery + 20% reporting discipline, over the selected window.
          Completion bars are drawn in amber below 60% as a display threshold only — nothing in the system treats it as a punitive target.
        </div>
      </div>
    </div>
  );
}
