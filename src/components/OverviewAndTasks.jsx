import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  GitBranch,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import {
  AllocatedCompletedChart,
  PriorityTag,
  StarBadge,
  StatusPill,
} from './SharedUI';
import { DEMO_TODAY, TASK_STATUSES, daysDiff, formatDisplayDate } from '../data/workflowData';

export function DashboardView({
  activeUser,
  hierarchy,
  tasks,
  dailyLogs,
  onNavigate,
  onInspectTask,
  onOpenDelegateModal,
}) {
  const [showPipelineNums, setShowPipelineNums] = useState(true);
  const [showChartNums, setShowChartNums] = useState(false);

  const isStaff = activeUser.level === 4;
  // Scope tasks to active user if L4, or to subordinate subtree if L1/L2/L3
  const visibleTasks = isStaff
    ? tasks.filter((t) => t.assigneeId === activeUser.id)
    : activeUser.level === 3
      ? tasks.filter((t) => t.centre === activeUser.centre)
      : tasks;

  const openTasks = visibleTasks.filter((t) => t.status !== 'Accepted');
  const dueToday = visibleTasks.filter((t) => t.dueDate === DEMO_TODAY && t.status !== 'Accepted');
  const completedTasks = visibleTasks.filter((t) => t.status === 'Accepted');
  const blockedTasks = visibleTasks.filter((t) => t.status === 'Blocked');

  const userLogs = Object.values(dailyLogs).filter((l) =>
    isStaff ? l.personId === activeUser.id : true
  );
  const submittedReportsCount = userLogs.filter(
    (l) => l.status === 'Approved' || l.status === 'Awaiting review'
  ).length;
  const totalHoursLogged = userLogs.reduce(
    (sum, log) => sum + log.entries.reduce((s, e) => s + Number(e.hours || 0), 0),
    0
  );

  const todayLogKey = `${activeUser.id}::${DEMO_TODAY}`;
  const todayLog = dailyLogs[todayLogKey];
  const todayReportSubmitted =
    todayLog && (todayLog.status === 'Approved' || todayLog.status === 'Awaiting review');

  const awaitingReviewCount = Object.values(dailyLogs).filter((l) => {
    if (l.status !== 'Awaiting review') return false;
    if (activeUser.level === 3) {
      const person = hierarchy.find((h) => h.id === l.personId);
      return person?.centre === activeUser.centre;
    }
    return activeUser.level <= 2;
  }).length;

  const pipelineCounts = TASK_STATUSES.map((st) => ({
    status: st,
    count: visibleTasks.filter((t) => t.status === st).length,
  }));
  const maxPipe = Math.max(1, ...pipelineCounts.map((p) => p.count));

  const completionPct = visibleTasks.length
    ? Math.round((completedTasks.length / visibleTasks.length) * 100)
    : 0;

  // Build 14-day Allocated vs Completed series (21/11 to 04/12)
  const chartDays = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(DEMO_TODAY + 'T00:00:00');
    dt.setDate(dt.getDate() - i);
    const iso = dt.toISOString().slice(0, 10);
    const label = `${dt.getDate()}/${dt.getMonth() + 1}`;
    chartDays.push({
      iso,
      label,
      allocated: visibleTasks.filter((t) => t.allocatedDate === iso).length,
      completed: visibleTasks.filter((t) => t.closedDate === iso).length,
    });
  }

  const peopleById = Object.fromEntries(hierarchy.map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      {/* Contextual Top Banner */}
      {isStaff ? (
        !todayReportSubmitted ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-amber-950">
              <Clock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Today&apos;s report is not submitted.</strong> Map what you did today and send it up to your Centre Head (L3).
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily-workflow')}
              className="px-4 py-2 rounded-lg bg-[#121619] text-white text-xs font-semibold hover:bg-[#232A30] transition-colors cursor-pointer"
            >
              Open daily workflow
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-emerald-950">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                <strong>Today&apos;s report ({DEMO_TODAY}) is {todayLog.status}.</strong> Your Centre Head can inspect the workflow map in the Review Queue.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily-workflow')}
              className="px-3.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-emerald-900 text-xs font-semibold hover:bg-emerald-50 cursor-pointer"
            >
              View today&apos;s map
            </button>
          </div>
        )
      ) : (
        /* ★ Manager / Hierarchy Executive Banner */
        <div className="rounded-xl border border-blue-200 bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-900">
            <StarBadge label="★ Hierarchy Command" />
            <span>
              Viewing as <strong>{activeUser.name}</strong> ({activeUser.role}).{' '}
              <strong>{awaitingReviewCount}</strong> daily report{awaitingReviewCount === 1 ? '' : 's'} awaiting review ·{' '}
              <strong>{blockedTasks.length}</strong> active blocker{blockedTasks.length === 1 ? '' : 's'}.
            </span>
          </div>
          <div className="flex items-center gap-2">
            {activeUser.canAssignToLevel && (
              <button
                type="button"
                onClick={onOpenDelegateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Assign to Level {activeUser.canAssignToLevel}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('hierarchy')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#2563EB]" />
              Hierarchy Flow
            </button>
          </div>
        </div>
      )}

      {/* 4 Crisp Executive KPI Cards (All Clean White with Architectural Top Accents) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white p-5 border border-slate-200 border-t-2 border-t-[#2563EB] shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {isStaff ? 'My Open Tasks' : 'Active Scope Tasks'}
            </span>
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
          </div>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-slate-900">{openTasks.length}</div>
          <div className="mt-2 text-xs text-slate-500">
            {blockedTasks.length > 0 ? (
              <span className="text-red-600 font-medium">{blockedTasks.length} blocked · needs action</span>
            ) : (
              'on schedule'
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 border border-slate-200 border-t-2 border-t-slate-400 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Due Today</span>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-slate-900">{dueToday.length}</div>
          <div className="mt-2 text-xs text-slate-500">
            {dueToday.length === 0 ? 'nothing due today' : `${dueToday.length} closing today`}
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 border border-slate-200 border-t-2 border-t-emerald-500 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Completed · 30 Days
          </span>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-emerald-700">{completedTasks.length}</div>
          <div className="mt-2 text-xs text-slate-500">{completionPct}% of scoped work</div>
        </div>

        <div className="rounded-xl bg-white p-5 border border-slate-200 border-t-2 border-t-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Hours Logged · 30 Days
          </span>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-slate-900">
            {totalHoursLogged.toFixed(1)}
          </div>
          <div className="mt-2 text-xs text-slate-500">{submittedReportsCount} reports submitted</div>
        </div>
      </div>

      {/* Main Bento Row: Work in Focus + Task Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-700">Work in Focus</h2>
                <StarBadge compact label="★ Click row for Lineage" />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Active deliverables and hierarchy sign-off progression
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              All tasks <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {(openTasks.length ? openTasks : visibleTasks.slice(0, 3)).map((task) => {
              const assignee = peopleById[task.assigneeId];
              const diff = daysDiff(DEMO_TODAY, task.dueDate);
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onInspectTask(task)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50/80 transition-colors flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900">{task.title}</span>
                      <PriorityTag priority={task.priority} />
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                      <span className="font-mono-tabular font-medium text-slate-600">{task.centre}</span>
                      <span>·</span>
                      <span>{task.stage}</span>
                      {!isStaff && assignee && (
                        <>
                          <span>·</span>
                          <span className="text-slate-700 font-medium">{assignee.name}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-semibold font-mono-tabular text-slate-900">
                        {formatDisplayDate(task.dueDate)}
                      </div>
                      <div className={`text-[11px] font-mono-tabular ${diff < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                        {diff < 0 ? `${Math.abs(diff)}d overdue` : `in ${diff}d`}
                      </div>
                    </div>

                    <div className="w-24">
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            task.status === 'Blocked' ? 'bg-red-500' : 'bg-[#2563EB]'
                          }`}
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 text-right mt-1">
                        {task.progress}%
                      </div>
                    </div>

                    <StatusPill status={task.status} />
                    <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:block" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Task Pipeline */}
        <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Task pipeline</h2>
            <p className="text-xs text-slate-500 mt-0.5">Where current work sits</p>

            <div className="mt-5 space-y-3.5">
              {pipelineCounts.map((item) => {
                const barColor =
                  item.status === 'Accepted'
                    ? 'bg-emerald-600'
                    : item.status === 'Blocked'
                      ? 'bg-red-600'
                      : item.status === 'For review'
                        ? 'bg-violet-600'
                        : item.status === 'In progress'
                          ? 'bg-[#2563EB]'
                          : 'bg-slate-400';
                const pct = item.count === 0 ? 2 : Math.round((item.count / maxPipe) * 100);
                return (
                  <div key={item.status} className="flex items-center gap-3">
                    <div className="w-20 text-xs text-slate-600 text-right shrink-0">{item.status}</div>
                    <div className="flex-1 h-3.5 bg-slate-100 rounded-md overflow-hidden flex items-center">
                      <div
                        className={`h-full rounded-md transition-all duration-300 ${barColor}`}
                        style={{ width: `${pct}%`, opacity: item.count === 0 ? 0.25 : 1 }}
                      />
                    </div>
                    {showPipelineNums && (
                      <div className="w-5 text-xs font-mono-tabular font-bold text-slate-900 text-right">
                        {item.count}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPipelineNums((v) => !v)}
            className="mt-5 text-xs font-medium text-slate-500 hover:text-slate-800 text-left cursor-pointer"
          >
            {showPipelineNums ? '▾ Hide the numbers' : '▸ Show the numbers'}
          </button>
        </div>
      </div>

      {/* Last 14 Days Chart */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Last 14 Days</div>
            <h3 className="text-sm font-bold text-slate-900">Allocated vs completed</h3>
            <p className="text-xs text-slate-500">Tasks per day across active scope</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-0.5 bg-[#0F172A] inline-block" /> Allocated
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-0.5 bg-[#2563EB] inline-block" /> Completed
            </span>
          </div>
        </div>
        <AllocatedCompletedChart series={chartDays} showNumbers={showChartNums} />
        <button
          type="button"
          onClick={() => setShowChartNums((v) => !v)}
          className="mt-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          {showChartNums ? '▾ Hide the numbers' : '▸ Show the numbers'}
        </button>
      </div>
    </div>
  );
}

export function TasksView({ activeUser, hierarchy, tasks, onInspectTask, onOpenDelegateModal }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('All');

  const isStaff = activeUser.level === 4;
  const scoped = isStaff
    ? tasks.filter((t) => t.assigneeId === activeUser.id)
    : activeUser.level === 3
      ? tasks.filter((t) => t.centre === activeUser.centre)
      : tasks;

  const filtered = scoped.filter((t) => {
    const matchesStatus = appliedStatus === 'All' || t.status === appliedStatus;
    const q = appliedQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.centre.toLowerCase().includes(q) ||
      t.stage.toLowerCase().includes(q);
    return matchesStatus && matchesQ;
  });

  const openCount = filtered.filter((t) => t.status !== 'Accepted').length;
  const overdueCount = filtered.filter(
    (t) => t.status !== 'Accepted' && daysDiff(DEMO_TODAY, t.dueDate) < 0
  ).length;
  const completedCount = filtered.filter((t) => t.status === 'Accepted').length;
  const peopleById = Object.fromEntries(hierarchy.map((p) => [p.id, p]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#121619]">Tasks &amp; Allocations</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Allocate, track stage-gate progress, inspect hierarchy lineage, and close work
          </p>
        </div>
        {activeUser.canAssignToLevel && (
          <button
            type="button"
            onClick={onOpenDelegateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
            <span>Cascade New Task (L{activeUser.level} → L{activeUser.canAssignToLevel})</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-wrap items-end gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex-1 min-w-[220px]">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Search
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Title, description, centre, or stage"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D8D6CE] text-sm focus:outline-none focus:border-[#0E5E4F]"
            />
          </div>
        </div>
        <div className="w-44">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#D8D6CE] text-sm bg-white focus:outline-none focus:border-[#0E5E4F]"
          >
            <option value="All">All</option>
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setAppliedQuery(query);
            setAppliedStatus(statusFilter);
          }}
          className="px-4 py-2 rounded-lg bg-[#121619] text-white text-xs font-semibold hover:bg-[#232A30] cursor-pointer"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setStatusFilter('All');
            setAppliedQuery('');
            setAppliedStatus('All');
          }}
          className="px-4 py-2 rounded-lg border border-[#D8D6CE] text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Clear
        </button>
      </div>

      {/* Task Table */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-sm font-bold text-slate-900">{filtered.length} tasks</span>
            <span className="text-xs text-slate-500 ml-3">
              {openCount} open · {overdueCount} overdue · {completedCount} completed
            </span>
          </div>
          <StarBadge label="★ Click any task for 4-Level Lineage & Stage Output" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50">
                <th className="py-2.5 px-5 font-semibold">Task</th>
                <th className="py-2.5 px-3 font-semibold">Owner</th>
                <th className="py-2.5 px-3 font-semibold">Centre</th>
                <th className="py-2.5 px-3 font-semibold">Stage</th>
                <th className="py-2.5 px-3 font-semibold">Due</th>
                <th className="py-2.5 px-3 font-semibold">Progress</th>
                <th className="py-2.5 px-5 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EFE9] text-sm">
              {filtered.map((task) => {
                const owner = peopleById[task.assigneeId];
                const diff = daysDiff(DEMO_TODAY, task.dueDate);
                return (
                  <tr
                    key={task.id}
                    onClick={() => onInspectTask(task)}
                    className="hover:bg-[#FAF9F6] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 max-w-md">
                      <div className="font-semibold text-[#121619] flex items-center gap-2 flex-wrap">
                        <span>{task.title}</span>
                        <PriorityTag priority={task.priority} />
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{task.description}</p>
                      {task.status === 'Blocked' && task.blockerNote && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-red-700 font-medium">
                          <AlertCircle className="w-3 h-3" /> {task.blockerNote}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      <div className="font-medium text-slate-800">{owner?.name || '—'}</div>
                      <div className="text-[11px] text-slate-400">L{owner?.level}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-xs font-mono-tabular font-semibold text-slate-700">
                        {task.centre}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-700">{task.stage}</td>
                    <td className="py-3.5 px-3 text-xs">
                      <div className="font-mono-tabular font-semibold text-[#121619]">
                        {formatDisplayDate(task.dueDate)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {task.closedDate
                          ? `closed ${formatDisplayDate(task.closedDate)}`
                          : diff < 0
                            ? `${Math.abs(diff)}d overdue`
                            : `in ${diff}d`}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              task.status === 'Blocked' ? 'bg-red-500' : 'bg-[#2563EB]'
                            }`}
                            style={{ width: `${task.progress}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono-tabular text-slate-600 w-9 text-right">
                          {task.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <StatusPill status={task.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
