import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Send,
  Star,
  Zap,
} from 'lucide-react';
import { StarBadge, StatusPill } from './SharedUI';
import {
  DEMO_TODAY,
  WORKFLOW_STAGES,
  formatDisplayDate,
  formatLongDate,
  getStageMeta,
} from '../data/workflowData';

const DEFAULT_SNIPPETS = [
  {
    id: 'snip-1',
    label: 'Literature Benchmark (2h)',
    stage: 'Literature / Design',
    hours: '2',
    progress: '35',
    status: 'In progress',
    notes: 'Compiled Q1 journal mechanical comparison tables and updated reference matrix.',
  },
  {
    id: 'snip-2',
    label: 'Bench Rig Testing (3h)',
    stage: 'Execution',
    hours: '3',
    progress: '65',
    status: 'In progress',
    notes: 'Executed thermal & overcurrent fault test cycles and logged oscilloscope traces.',
  },
  {
    id: 'snip-3',
    label: 'Patent CAD Export (2h)',
    stage: 'Patent',
    hours: '2',
    progress: '80',
    status: 'In progress',
    notes: 'Exported orthogonal CAD views and verified representation sheet callouts.',
  },
  {
    id: 'snip-4',
    label: 'Manuscript Audit (2.5h)',
    stage: 'Review',
    hours: '2.5',
    progress: '95',
    status: 'For review',
    notes: 'Completed R1 reviewer response matrix and verified figure resolution compliance.',
  },
];

export function DailyWorkflowView({
  activeUser,
  hierarchy,
  tasks,
  dailyLogs,
  selectedDate,
  setSelectedDate,
  inspectedPersonId,
  setInspectedPersonId,
  onAddWorkEntry,
  onClonePreviousMap,
  onSubmitDailyReport,
  onReviewDailyReport,
}) {
  const staffMembers = hierarchy.filter((h) => h.level === 4);
  const targetPersonId =
    activeUser.level === 4 ? activeUser.id : inspectedPersonId || 'l4-tamil';
  const targetPerson =
    hierarchy.find((h) => h.id === targetPersonId) || staffMembers[0];

  const logKey = `${targetPerson.id}::${selectedDate}`;
  const dayLog = dailyLogs[logKey] || {
    date: selectedDate,
    personId: targetPerson.id,
    status: 'Draft',
    entries: [],
    nextDayPlan: '',
    issuesForHead: '',
  };

  const totalHours = dayLog.entries.reduce((s, e) => s + Number(e.hours || 0), 0);
  const isApproved = dayLog.status === 'Approved';
  const isAwaitingReview = dayLog.status === 'Awaiting review';
  const isReturned = dayLog.status === 'Returned';
  const canEdit = activeUser.id === targetPerson.id && !isApproved && !isAwaitingReview;
  const canReview =
    activeUser.level <= 3 &&
    isAwaitingReview &&
    (activeUser.level <= 2 || activeUser.centre === targetPerson.centre);

  const personTasks = tasks.filter(
    (t) => t.assigneeId === targetPerson.id || t.centre === targetPerson.centre
  );

  // Log work form state
  const [taskId, setTaskId] = useState(personTasks[0]?.id || tasks[0]?.id || '');
  const [stage, setStage] = useState('Planning');
  const [hours, setHours] = useState('1.5');
  const [progressNow, setProgressNow] = useState('25');
  const [statusAfter, setStatusAfter] = useState('In progress');
  const [notes, setNotes] = useState('');
  const [blocker, setBlocker] = useState('');

  // Daily report composer state
  const autoSummary = useMemo(() => {
    if (!dayLog.entries.length) return '';
    return dayLog.entries
      .map((e) => `• ${e.taskTitle} — ${e.stage}, ${e.hours} h: ${e.notes}`)
      .join('\n');
  }, [dayLog.entries]);

  const [nextDayPlan, setNextDayPlan] = useState(dayLog.nextDayPlan || '');
  const [issuesForHead, setIssuesForHead] = useState(dayLog.issuesForHead || '');
  const [reviewComment, setReviewComment] = useState('');
  const [dateInput, setDateInput] = useState(selectedDate);
  const [snippets, setSnippets] = useState(DEFAULT_SNIPPETS);

  const latestPreviousLog = useMemo(() => {
    const prev = Object.values(dailyLogs)
      .filter((l) => l.personId === targetPerson.id && l.date < selectedDate && l.entries.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date));
    return prev[0] || null;
  }, [dailyLogs, targetPerson.id, selectedDate]);

  const applySnippet = (snip) => {
    setStage(snip.stage);
    setHours(snip.hours);
    setProgressNow(snip.progress);
    setStatusAfter(snip.status);
    setNotes(snip.notes);
  };

  const saveCurrentSnippet = () => {
    if (!notes.trim()) return;
    const newSnip = {
      id: `snip-${Date.now()}`,
      label: `${stage.split(' ')[0]} (${hours}h)`,
      stage,
      hours,
      progress: progressNow,
      status: statusAfter,
      notes: notes.trim(),
    };
    setSnippets((prev) => [newSnip, ...prev]);
  };

  const shiftDate = (delta) => {
    const dt = new Date(selectedDate + 'T00:00:00');
    dt.setDate(dt.getDate() + delta);
    const next = dt.toISOString().slice(0, 10);
    setSelectedDate(next);
    setDateInput(next);
  };

  const handleLogSubmit = (e) => {
    e.preventDefault();
    if (!taskId || !notes.trim()) return;
    const chosenTask = tasks.find((t) => t.id === taskId);
    onAddWorkEntry(targetPerson.id, selectedDate, {
      taskId,
      taskTitle: chosenTask?.title || 'Assigned Task',
      stage,
      hours: Math.max(0.5, Number(hours) || 1),
      progressAfter: Math.min(100, Math.max(0, Number(progressNow) || 0)),
      statusAfter: blocker.trim() ? 'Blocked' : statusAfter,
      notes: notes.trim(),
      blocker: blocker.trim(),
    });
    setNotes('');
    setBlocker('');
  };

  // Last 7 days mini-bars ending on selectedDate
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(selectedDate + 'T00:00:00');
    dt.setDate(dt.getDate() - i);
    const iso = dt.toISOString().slice(0, 10);
    const entryLog = dailyLogs[`${targetPerson.id}::${iso}`];
    const hrs = entryLog
      ? entryLog.entries.reduce((s, e) => s + Number(e.hours || 0), 0)
      : 0;
    const submitted =
      entryLog && (entryLog.status === 'Approved' || entryLog.status === 'Awaiting review');
    last7Days.push({
      iso,
      label: dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }),
      hours: hrs,
      submitted,
    });
  }
  const max7Hrs = Math.max(8, ...last7Days.map((d) => d.hours));

  // Group stage hours for proportional bar legend
  const stageTotals = {};
  dayLog.entries.forEach((e) => {
    stageTotals[e.stage] = (stageTotals[e.stage] || 0) + Number(e.hours || 0);
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Daily workflow</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Map the day&apos;s stage progression and submit the daily report up the hierarchy
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* ★ Personal SLA & EOD Nudge */}
          {canEdit && selectedDate === DEMO_TODAY && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600 shrink-0" />
              <span>
                <strong>Personal EOD SLA:</strong>{' '}
                {dayLog.entries.length === 0
                  ? 'Draft empty · Due 17:30'
                  : `${totalHours}h mapped · Ready for Submit & Log Off`}
              </span>
            </div>
          )}

          {/* If manager is viewing, allow selecting which staff member's workflow to inspect */}
          {activeUser.level <= 3 && (
            <div className="flex items-center gap-2 bg-white border border-[#E2E8F0] rounded-xl px-3 py-1.5">
              <StarBadge compact label="★ Inspect Staff" />
              <select
                value={targetPerson.id}
                onChange={(e) => setInspectedPersonId(e.target.value)}
                className="text-xs font-semibold text-[#0F172A] bg-transparent focus:outline-none cursor-pointer"
            >
              {staffMembers
                .filter((s) => activeUser.level <= 2 || s.centre === activeUser.centre)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.centre})
                  </option>
                ))}
            </select>
          </div>
          )}
        </div>
      </div>

      {/* Date Bar */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            className="p-2 rounded-lg border border-[#CBD5E1] hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-mono-tabular text-[#0F172A]"
          />
          <button
            type="button"
            onClick={() => shiftDate(1)}
            className="p-2 rounded-lg border border-[#CBD5E1] hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(DEMO_TODAY);
              setDateInput(DEMO_TODAY);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(dateInput)}
            className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer"
          >
            Go
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedDate('2026-11-20');
              setDateInput('2026-11-20');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Jump to 20 Nov (Approved Sample)
          </button>
        </div>

        <div className="text-right">
          <div className="text-xs font-semibold text-[#0F172A]">{formatLongDate(selectedDate)}</div>
          <div className="text-[11px] font-mono-tabular text-slate-500">
            {totalHours} h logged · {dayLog.entries.length} {dayLog.entries.length === 1 ? 'entry' : 'entries'}
          </div>
        </div>
      </div>

      {/* Status Banners */}
      {isApproved && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-emerald-950">
            <Lock className="w-4 h-4 text-emerald-700" />
            <span>
              <strong>This day&apos;s report has been approved, so its entries are now fixed.</strong>{' '}
              {dayLog.reviewedBy ? `Signed off by ${dayLog.reviewedBy}.` : ''}
            </span>
          </div>
          <StatusPill status="Approved" />
        </div>
      )}

      {isAwaitingReview && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-950">
            <Clock className="w-4 h-4 text-amber-700" />
            <span>
              <strong>Submitted to Centre Head for review.</strong>{' '}
              {canReview
                ? 'You can approve & lock this day or return it with notes.'
                : 'Awaiting L3 Centre Head sign-off.'}
            </span>
          </div>
          {canReview && (
            <div className="flex flex-wrap items-center gap-2">
              <StarBadge compact label="★ L3 Review Action" />
              <input
                type="text"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Optional review note..."
                className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs"
              />
              <button
                type="button"
                onClick={() => onReviewDailyReport(targetPerson.id, selectedDate, 'Approved', reviewComment || 'Approved & locked by Centre Head.')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Approve &amp; Lock
              </button>
              <button
                type="button"
                onClick={() => onReviewDailyReport(targetPerson.id, selectedDate, 'Returned', reviewComment || 'Please clarify stage hours and blocker details.')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Return
              </button>
            </div>
          )}
        </div>
      )}

      {isReturned && (
        <div className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-orange-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-700" />
            <span>
              <strong>Returned by Centre Head:</strong> {dayLog.reviewNote || 'Please update entries and resubmit.'}
            </span>
          </div>
          <StatusPill status="Returned" />
        </div>
      )}

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns: Workflow Map + Log Work Form */}
        <div className="lg:col-span-8 space-y-5">
          {/* Workflow Map Card */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Workflow map</h2>
                <p className="text-xs text-slate-500">
                  The sequence of work through the centre&apos;s stages on this day
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && latestPreviousLog && (
                  <button
                    type="button"
                    onClick={() => onClonePreviousMap(targetPerson.id, selectedDate)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-semibold cursor-pointer transition-colors"
                    title={`Clone ${latestPreviousLog.entries.length} step(s) from ${latestPreviousLog.date}`}
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Yesterday&apos;s Map ({formatDisplayDate(latestPreviousLog.date)})</span>
                  </button>
                )}
                <span className="text-xs font-mono-tabular font-semibold text-slate-500">
                  {targetPerson.name} · {targetPerson.centre}
                </span>
              </div>
            </div>

            {dayLog.entries.length === 0 ? (
              <div className="py-10 px-4 text-center border border-dashed border-[#CBD5E1] rounded-xl bg-[#F8FAFC] space-y-3">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]">No work mapped for this day</div>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Add an entry below or clone your previous day&apos;s stage sequence in one click to adjust hours and progress.
                  </p>
                </div>
                {canEdit && latestPreviousLog && (
                  <button
                    type="button"
                    onClick={() => onClonePreviousMap(targetPerson.id, selectedDate)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer shadow-xs"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      Copy Previous Map ({formatDisplayDate(latestPreviousLog.date)} · {latestPreviousLog.entries.length} steps)
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {/* Horizontal Sequence Nodes */}
                <div className="flex flex-wrap items-center gap-2">
                  {dayLog.entries.map((entry, idx) => {
                    const meta = getStageMeta(entry.stage);
                    return (
                      <React.Fragment key={entry.id}>
                        <div className="min-w-[195px] flex-1 max-w-[260px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 hover:border-[#2563EB]/50 transition-colors">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: meta.color }}
                            >
                              {entry.stage}
                            </span>
                            {entry.blocker && (
                              <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                                Blocker
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-[#0F172A] mt-1 line-clamp-1">
                            {entry.taskTitle}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-slate-500 mt-1.5">
                            {entry.hours} h → {entry.progressAfter}%
                          </div>
                        </div>
                        {idx < dayLog.entries.length - 1 && (
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Proportional Stage Time Bar */}
                <div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    {Object.entries(stageTotals).map(([stg, hrs]) => {
                      const meta = getStageMeta(stg);
                      const pct = totalHours > 0 ? (hrs / totalHours) * 100 : 0;
                      return (
                        <div
                          key={stg}
                          style={{ width: `${pct}%`, backgroundColor: meta.color }}
                          className="h-full border-r border-white last:border-r-0"
                          title={`${stg}: ${hrs}h`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 mt-2.5">
                    {Object.entries(stageTotals).map(([stg, hrs]) => {
                      const meta = getStageMeta(stg);
                      return (
                        <span key={stg} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: meta.color }} />
                          <span>{stg}</span>
                          <span className="font-mono-tabular font-semibold text-[#0F172A]">{hrs}h</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Entries Timeline */}
                <div className="pt-2 border-t border-[#E2E8F0]">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-3">
                    Entries
                  </div>
                  <div className="space-y-3.5">
                    {dayLog.entries.map((entry) => {
                      const meta = getStageMeta(entry.stage);
                      return (
                        <div key={entry.id} className="flex items-start gap-3">
                          <div className="text-xs font-mono-tabular text-slate-400 pt-0.5 w-11 shrink-0">
                            {entry.time}
                          </div>
                          <div
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-[#0F172A]">
                              {entry.taskTitle}{' '}
                              <span className="font-normal text-slate-500">
                                · {entry.hours} h · {entry.stage}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{entry.notes}</p>
                            {entry.blocker && (
                              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>Blocker escalated: {entry.blocker}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Log Work Form */}
          {canEdit && (
            <form onSubmit={handleLogSubmit} className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Log work</h2>
                  <p className="text-xs text-slate-500">Each entry becomes one step on the day&apos;s workflow map</p>
                </div>
                <StarBadge label="★ Saved Snippets Enabled" />
              </div>

              {/* ★ Saved Snippets Quick-Fill */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-700 inline-flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                    Quick-Fill Saved Snippets (1-Click):
                  </span>
                  {notes.trim() && (
                    <button
                      type="button"
                      onClick={saveCurrentSnippet}
                      className="inline-flex items-center gap-1 text-[#2563EB] font-semibold hover:underline cursor-pointer"
                    >
                      <BookmarkPlus className="w-3 h-3" /> Save current as snippet
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {snippets.map((snip) => (
                    <button
                      key={snip.id}
                      type="button"
                      onClick={() => applySnippet(snip)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                    >
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                      {snip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Task</label>
                <select
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#2563EB]"
                >
                  {personTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} — {t.status} ({t.progress}%)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Workflow stage</label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#2563EB]"
                  >
                    {WORKFLOW_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.number}. {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hours spent</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="14"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm font-mono-tabular focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Progress now %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={progressNow}
                    onChange={(e) => setProgressNow(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm font-mono-tabular focus:outline-none focus:border-[#2563EB]"
                  />
                  <span className="text-[11px] text-slate-400">Updates the task&apos;s progress bar live</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Task status after this</label>
                  <select
                    value={statusAfter}
                    onChange={(e) => setStatusAfter(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#2563EB]"
                  >
                    <option value="In progress">In progress</option>
                    <option value="For review">For review (send to Centre Head)</option>
                    <option value="Allocated">Leave as Allocated</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">What happened</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations, results, decisions..."
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#2563EB]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Blocker, if any</label>
                <input
                  type="text"
                  value={blocker}
                  onChange={(e) => setBlocker(e.target.value)}
                  placeholder="Leave empty if nothing is blocking you"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#2563EB]"
                />
                <span className="text-[11px] text-slate-400">
                  Recording a blocker marks the task blocked so your Centre Head (L3) sees and escalates it.
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add to work map
              </button>
            </form>
          )}
        </div>

        {/* Right 4 Columns: Daily Report + Last 7 Days + Workflow Stages */}
        <div className="lg:col-span-4 space-y-5">
          {/* Daily Report Card */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Daily report</h2>
                <p className="text-xs text-slate-500">{selectedDate}</p>
              </div>
              {isApproved ? (
                <StatusPill status="Approved" />
              ) : isAwaitingReview ? (
                <StatusPill status="Awaiting review" />
              ) : (
                <span className="text-xs font-mono-tabular font-semibold text-slate-500">{totalHours} h</span>
              )}
            </div>

            {isApproved || isAwaitingReview ? (
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                {dayLog.loggedOffAt && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>EOD SLA Met · Submitted &amp; logged off at {dayLog.loggedOffAt}</span>
                  </div>
                )}
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] whitespace-pre-line">
                  {autoSummary || 'No entries recorded.'}
                </div>
                {dayLog.nextDayPlan && (
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Next Day
                    </div>
                    <div className="whitespace-pre-line text-slate-700">{dayLog.nextDayPlan}</div>
                  </div>
                )}
                {dayLog.issuesForHead && (
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-1">
                      Issues Flagged to Centre Head
                    </div>
                    <div className="text-amber-900 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                      {dayLog.issuesForHead}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Summary of the day</label>
                  <textarea
                    rows={4}
                    readOnly
                    value={autoSummary}
                    placeholder="Add entries to the work map to auto-compose your summary..."
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plan for the next working day</label>
                  <textarea
                    rows={2}
                    value={nextDayPlan}
                    onChange={(e) => setNextDayPlan(e.target.value)}
                    placeholder="What you intend to take up next"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Issues needing your centre head</label>
                  <input
                    type="text"
                    value={issuesForHead}
                    onChange={(e) => setIssuesForHead(e.target.value)}
                    placeholder="Equipment, approvals, dependencies"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={dayLog.entries.length === 0 || !canEdit}
                    onClick={() => onSubmitDailyReport(targetPerson.id, selectedDate, nextDayPlan, issuesForHead, true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Submit &amp; Log Off (EOD SLA)</span>
                  </button>
                  <button
                    type="button"
                    disabled={dayLog.entries.length === 0 || !canEdit}
                    onClick={() => onSubmitDailyReport(targetPerson.id, selectedDate, nextDayPlan, issuesForHead, false)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Report Only</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  {totalHours} hours from your work map are attached automatically.
                </p>
              </div>
            )}
          </div>

          {/* Last 7 Days Card */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
            <h3 className="text-sm font-bold text-[#0F172A]">Last 7 days</h3>
            <p className="text-xs text-slate-500 mb-4">Hours logged</p>
            <div className="space-y-2">
              {last7Days.map((d) => {
                const pct = d.hours > 0 ? Math.max(8, Math.round((d.hours / max7Hrs) * 100)) : 0;
                const isSel = d.iso === selectedDate;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.iso);
                      setDateInput(d.iso);
                    }}
                    className="w-full flex items-center gap-2.5 text-left group cursor-pointer"
                  >
                    <span className={`w-14 text-[11px] font-mono-tabular ${isSel ? 'font-bold text-[#0F172A]' : 'text-slate-500'}`}>
                      {d.label}
                    </span>
                    <div className="flex-1 h-4 bg-[#F1F5F9] rounded overflow-hidden">
                      {d.hours > 0 && (
                        <div
                          className={`h-full rounded transition-all ${isSel ? 'bg-[#0F172A]' : 'bg-[#2563EB]/75 group-hover:bg-[#2563EB]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      )}
                    </div>
                    <span className="w-10 text-right text-[11px] font-mono-tabular font-semibold text-slate-700">
                      {d.hours} {d.submitted ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-3">✓ marks a day with a submitted report.</p>
          </div>

          {/* Workflow Stages Reference */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5">
            <div className="flex items-center gap-2 mb-1">
              <FileText className="w-4 h-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#0F172A]">Workflow stages</h3>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              {targetPerson.centreFull || 'Centre for Advanced Materials and Testing'}
            </p>
            <div className="space-y-2">
              {WORKFLOW_STAGES.slice(0, 6).map((stg) => (
                <div key={stg.id} className="flex items-center gap-2.5 text-xs text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: stg.color }} />
                  <span className="font-mono-tabular text-slate-400">{stg.number}.</span>
                  <span className="font-medium">{stg.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
