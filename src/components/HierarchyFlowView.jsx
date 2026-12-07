import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  GitBranch,
  Layers,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { StarBadge, StatusPill } from './SharedUI';
import {
  DEMO_TODAY,
  WORKFLOW_STAGES,
  getCapacityTone,
} from '../data/workflowData';

function computePersonLoad(person, tasks) {
  const personTasks = tasks.filter((t) => t.assigneeId === person.id && t.status !== 'Accepted');
  const activeTaskHours = personTasks.reduce(
    (s, t) => s + Math.round((t.estimatedHours || 8) * (1 - t.progress / 100)),
    0
  );
  const committed = Math.min(44, Math.round(person.baseHoursCommitted * 0.55 + activeTaskHours));
  const pct = Math.round((committed / person.weeklyCapacityHours) * 100);
  return {
    committed,
    pct,
    openCount: personTasks.length,
    blockedCount: personTasks.filter((t) => t.status === 'Blocked').length,
  };
}

const ROLE_WORK_BLUEPRINT = {
  1: {
    tierLabel: 'L1 · Institution Head',
    shortFlow: 'Sets mandates → L2',
    receivesFrom: 'Institutional R&D & Academic Goals',
    deliversTo: 'L2 Directorate (Dean R&I)',
    inAppRole: 'Issues top-level mandates, audits cross-centre quotas, and tracks completion without micromanaging.',
    reducesWork: 'Eliminates manual status-collection meetings across centres by rolling up live capacity and KPI progress.',
  },
  2: {
    tierLabel: 'L2 · Directorate',
    shortFlow: 'Cascades → L3 · Clears blockers',
    receivesFrom: 'L1 Strategic Mandates + L3 Escalations',
    deliversTo: 'L3 Centre Heads (CAMT & CRES)',
    inAppRole: 'Breaks mandates into centre-level allocations and resolves cross-centre blockers escalated from L3.',
    reducesWork: 'Replaces email/WhatsApp follow-ups for stalled equipment or budget approvals with 1-click blocker clearance.',
  },
  3: {
    tierLabel: 'L3 · Centre Head',
    shortFlow: 'Assigns → L4 · Approves maps',
    receivesFrom: 'L2 Allocations + L4 Daily Work Maps',
    deliversTo: 'L4 Centre Faculty & Staff',
    inAppRole: 'Assigns tasks within own centre with capacity guardrails, rebalances overloaded staff, and signs off daily logs.',
    reducesWork: 'Prevents misrouted or overloaded assignments and replaces manual daily sheet chasing with 1-click Approve/Return.',
  },
  4: {
    tierLabel: 'L4 · Staff / Faculty',
    shortFlow: '8-Stage Work · Logs daily map',
    receivesFrom: 'L3 Delegated Tasks',
    deliversTo: 'L3 Review Queue (Daily Map & Output)',
    inAppRole: 'Executes deliverables through the 8 centre stages, logs daily work maps, and flags blockers upward.',
    reducesWork: 'Removes duplicate reporting across spreadsheets—one daily stage log updates task progress and manager review.',
  },
};

function getReportingChainIds(nodeId, peopleById, hierarchy) {
  const ids = new Set();
  let cur = peopleById[nodeId];
  while (cur) {
    ids.add(cur.id);
    cur = cur.reportsTo ? peopleById[cur.reportsTo] : null;
  }
  const addDescendants = (parentId) => {
    hierarchy
      .filter((h) => h.reportsTo === parentId)
      .forEach((child) => {
        ids.add(child.id);
        addDescendants(child.id);
      });
  };
  addDescendants(nodeId);
  return ids;
}

function getTaskChainIds(task, peopleById) {
  const ids = new Set();
  if (!task) return ids;
  (task.lineage || []).forEach((step) => {
    if (step.actorId) ids.add(step.actorId);
  });
  let cur = peopleById[task.assigneeId];
  while (cur) {
    ids.add(cur.id);
    cur = cur.reportsTo ? peopleById[cur.reportsTo] : null;
  }
  return ids;
}

export function HierarchyFlowView({
  activeUser,
  hierarchy,
  tasks,
  dailyLogs,
  onSelectUser,
  onOpenDelegateModal,
  onInspectTask,
  onReviewDailyReport,
  onResolveBlocker,
  onRebalanceTask,
}) {
  const [selectedNodeId, setSelectedNodeId] = useState(activeUser.id);
  const [tracedTaskId, setTracedTaskId] = useState('');
  const [rebalancingTaskId, setRebalancingTaskId] = useState(null);

  const selectedNode = hierarchy.find((h) => h.id === selectedNodeId) || activeUser;
  const peopleById = useMemo(
    () => Object.fromEntries(hierarchy.map((p) => [p.id, p])),
    [hierarchy]
  );

  const pendingReports = Object.values(dailyLogs).filter((l) => l.status === 'Awaiting review');
  const blockedTasks = tasks.filter((t) => t.status === 'Blocked');
  const openTasks = tasks.filter((t) => t.status !== 'Accepted');
  const completedTasks = tasks.filter((t) => t.status === 'Accepted');

  const l1Node = hierarchy.find((h) => h.level === 1);
  const l2Node = hierarchy.find((h) => h.level === 2);
  const l3Nodes = hierarchy.filter((h) => h.level === 3);
  const l4Nodes = hierarchy.filter((h) => h.level === 4);

  const l4Loads = useMemo(
    () =>
      l4Nodes.map((person) => ({
        person,
        load: computePersonLoad(person, tasks),
      })),
    [l4Nodes, tasks]
  );
  const highOrOverloadedCount = l4Loads.filter((x) => x.load.pct >= 75).length;
  const availableBandwidthCount = l4Loads.filter(
    (x) => x.person.weeklyCapacityHours - x.load.committed >= 12
  ).length;

  const tracedTask = tasks.find((t) => t.id === tracedTaskId) || null;
  const highlightedIds = useMemo(
    () =>
      tracedTask
        ? getTaskChainIds(tracedTask, peopleById)
        : getReportingChainIds(selectedNode.id, peopleById, hierarchy),
    [tracedTask, selectedNode.id, peopleById, hierarchy]
  );

  const selectedBlueprint = ROLE_WORK_BLUEPRINT[selectedNode.level];

  const getRoleLiveSummary = (person) => {
    const load = computePersonLoad(person, tasks);
    if (person.level === 1) {
      const pctDone = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;
      return {
        load,
        primaryStat: `${openTasks.length} active · ${completedTasks.length} done`,
        secondaryStat: `${pctDone}% org completion`,
        alertCount: blockedTasks.length,
        alertLabel: blockedTasks.length ? `${blockedTasks.length} escalated` : '',
      };
    }
    if (person.level === 2) {
      return {
        load,
        primaryStat: `${l3Nodes.length} centres · ${openTasks.length} open`,
        secondaryStat: `${tasks.length} cascaded`,
        alertCount: blockedTasks.length,
        alertLabel: blockedTasks.length ? `${blockedTasks.length} blocker(s) for L2` : '',
      };
    }
    if (person.level === 3) {
      const centreStaff = l4Nodes.filter((s) => s.reportsTo === person.id);
      const centreOpen = openTasks.filter((t) => t.centre === person.centre);
      const centrePending = pendingReports.filter((r) =>
        centreStaff.some((s) => s.id === r.personId)
      );
      return {
        load,
        primaryStat: `${centreStaff.length} staff · ${centreOpen.length} open`,
        secondaryStat: `${centrePending.length} report(s) to review`,
        alertCount: centrePending.length + centreOpen.filter((t) => t.status === 'Blocked').length,
        alertLabel: centrePending.length ? `${centrePending.length} awaiting L3` : '',
      };
    }
    const staffPending = pendingReports.filter((r) => r.personId === person.id).length;
    return {
      load,
      primaryStat: `${load.openCount} open`,
      secondaryStat: staffPending ? `${staffPending} pending review` : '',
      alertCount: load.blockedCount,
      alertLabel: load.blockedCount ? `${load.blockedCount} blocked` : '',
    };
  };

  const renderNodeCard = (person, { compact = false } = {}) => {
    const { load, primaryStat, alertLabel } = getRoleLiveSummary(person);
    const tone = getCapacityTone(load.pct);
    const isActiveRole = person.id === activeUser.id;
    const isSelected = person.id === selectedNode.id;
    const isInChain = highlightedIds.has(person.id);
    const tracedStep = tracedTask?.lineage?.find((s) => s.actorId === person.id);
    const blueprint = ROLE_WORK_BLUEPRINT[person.level];

    return (
      <div
        key={person.id}
        onClick={() => {
          setSelectedNodeId(person.id);
          setRebalancingTaskId(null);
        }}
        className={`rounded-xl bg-white border transition-all cursor-pointer ${
          compact ? 'p-3' : 'p-3.5'
        } ${
          tracedTask && isInChain
            ? tracedTask.status === 'Blocked' && person.id === tracedTask.assigneeId
              ? 'border-red-500 ring-2 ring-red-500/20 shadow-sm'
              : 'border-[#2563EB] ring-2 ring-[#2563EB]/25 shadow-sm'
            : isSelected
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 shadow-sm'
              : isInChain
                ? 'border-slate-300 hover:border-[#2563EB]/60'
                : 'border-[#E2E8F0] opacity-55 hover:opacity-100'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                isActiveRole
                  ? 'bg-[#2563EB] text-white'
                  : isSelected
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#F1F5F9] text-[#0F172A]'
              }`}
            >
              {person.initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded bg-[#0F172A] text-white">
                  L{person.level}
                </span>
                <span className="text-xs font-bold text-[#0F172A] truncate">{person.name}</span>
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">{person.role}</div>
            </div>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono-tabular font-semibold shrink-0">
            {person.centre}
          </span>
        </div>

        <div className="mt-2 px-2 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-medium text-slate-600 flex items-center justify-between gap-2">
          <span className="truncate">{blueprint.shortFlow}</span>
          <span className="font-mono-tabular text-slate-500 shrink-0">{primaryStat}</span>
        </div>

        {/* Capacity Meter */}
        <div className="mt-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500">Weekly Capacity</span>
            <span className="font-mono-tabular font-semibold text-[#0F172A]">
              {load.committed}h/{person.weeklyCapacityHours}h ({load.pct}%)
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${tone.bar}`}
              style={{ width: `${Math.min(100, load.pct)}%` }}
            />
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
          <span className={`px-2 py-0.5 rounded-full border font-semibold ${tone.badge}`}>
            {tone.label}
          </span>
          <div className="flex items-center gap-1.5 font-mono-tabular">
            {alertLabel && (
              <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                {alertLabel}
              </span>
            )}
            {tracedStep && (
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1D4ED8] border border-blue-200 font-semibold">
                {tracedStep.status}
              </span>
            )}
          </div>
        </div>

        {isActiveRole && (
          <div className="mt-2 pt-1.5 border-t border-[#E2E8F0] text-[10px] font-semibold text-[#2563EB] flex items-center gap-1">
            <UserCheck className="w-3 h-3" /> Your Active Login Perspective
          </div>
        )}
      </div>
    );
  };

  // Data for the right-side Node Inspector
  const inspectorTasks = useMemo(() => {
    if (selectedNode.level === 4) {
      return tasks.filter((t) => t.assigneeId === selectedNode.id);
    }
    if (selectedNode.level === 3) {
      return tasks.filter((t) => t.centre === selectedNode.centre);
    }
    return tasks;
  }, [selectedNode, tasks]);

  const centreSummaries = useMemo(
    () =>
      l3Nodes.map((head) => {
        const staff = l4Nodes.filter((s) => s.reportsTo === head.id);
        const loads = staff.map((s) => computePersonLoad(s, tasks).pct);
        const avgPct = loads.length ? Math.round(loads.reduce((a, b) => a + b, 0) / loads.length) : 0;
        const open = openTasks.filter((t) => t.centre === head.centre).length;
        const blocked = blockedTasks.filter((t) => t.centre === head.centre).length;
        return { head, staffCount: staff.length, avgPct, open, blocked };
      }),
    [l3Nodes, l4Nodes, tasks, openTasks, blockedTasks]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-[#0F172A]">Hierarchy Flow &amp; Workload Balancer</h1>
            <StarBadge label="★ 2-Way Command & Workload Loop" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Visualizes how work cascades downward (L1 → L2 → L3 → L4) and how daily reports &amp; blockers escalate upward without manual follow-up
          </p>
        </div>

        {activeUser.canAssignToLevel && (
          <button
            type="button"
            onClick={onOpenDelegateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cascade Work to Level {activeUser.canAssignToLevel}</span>
          </button>
        )}
      </div>

      {/* ★ Clear Operational Blueprint: What This Flow Does & What Manual Work It Reduces */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <Sparkles className="w-4 h-4 text-[#2563EB]" />
            <span>How This Hierarchy Works in StrataFlow &amp; What Work It Eliminates</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1 text-[#2563EB]">
              <ArrowDown className="w-3.5 h-3.5" /> Downward: Mandates &amp; Task Allocation
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700">
              <ArrowUp className="w-3.5 h-3.5" /> Upward: Daily Maps &amp; Blocker Escalations
            </span>
          </div>
        </div>

        {/* 4-Step End-to-End Loop Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {[1, 2, 3, 4].map((lvl) => {
            const bp = ROLE_WORK_BLUEPRINT[lvl];
            const isSelectedTier = selectedNode.level === lvl;
            return (
              <div
                key={lvl}
                className={`rounded-xl border p-3 transition-colors ${
                  isSelectedTier
                    ? 'bg-blue-50/70 border-blue-300'
                    : 'bg-[#F8FAFC] border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-tabular font-bold text-[#0F172A]">
                    {bp.tierLabel}
                  </span>
                  {lvl < 4 && <ArrowRight className="w-3.5 h-3.5 text-[#2563EB] shrink-0 hidden xl:block" />}
                </div>
                <div className="text-[11px] text-slate-700 mt-1 font-medium">{bp.inAppRole}</div>
                <div className="mt-2 pt-2 border-t border-slate-200/80 text-[10px] text-emerald-800 font-medium flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{bp.reducesWork}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Impact / Work-Reduced Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                1-Level Routing Guardrail
              </div>
              <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                Zero skipped approvals or cross-centre mix-ups
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs font-mono-tabular font-bold text-[#2563EB] shrink-0">
              {tasks.length} traced
            </span>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Pre-Assignment Capacity Check
              </div>
              <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                {highOrOverloadedCount} staff near limit · {availableBandwidthCount} ready for work
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs font-mono-tabular font-bold text-amber-700 shrink-0">
              Live %
            </span>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Follow-Up Meetings Replaced
              </div>
              <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                {pendingReports.length} report(s) + {blockedTasks.length} blocker(s) surfaced live
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs font-mono-tabular font-bold text-emerald-700 shrink-0">
              1-click
            </span>
          </div>
        </div>
      </div>

      {/* Main Split: Left 8 Cols Connected Branching Org Tree, Right 4 Cols Node Role Inspector & Escalations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E2E8F0] p-5 bg-arch-grid space-y-4">
          {/* Tree Controls Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E7E5DE]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <GitBranch className="w-4 h-4 text-[#2563EB]" />
              <span>Live Reporting Tree (Click any person to see their exact app scope)</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] font-semibold text-slate-500">Trace Deliverable:</label>
              <select
                value={tracedTaskId}
                onChange={(e) => setTracedTaskId(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0F172A] max-w-[230px]"
              >
                <option value="">Selected role reporting chain</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Connected Tree: L1 -> L2 -> [L3 CAMT -> L4 CAMT | L3 CRES -> L4 CRES] */}
          <div className="space-y-0">
            {/* Tier 1: L1 Principal */}
            {l1Node && (
              <div className="max-w-md mx-auto">
                {renderNodeCard(l1Node)}
              </div>
            )}

            {/* Connector L1 -> L2 */}
            <div className="flex flex-col items-center">
              <div className="w-px h-4 bg-[#94A3B8]" />
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[10px] font-mono-tabular text-slate-600 shadow-2xs">
                <ArrowDown className="w-3 h-3 text-[#2563EB]" />
                <span>Mandates down (L1 → L2)</span>
                <span className="text-slate-300">|</span>
                <ArrowUp className="w-3 h-3 text-amber-600" />
                <span>KPI rollup</span>
              </div>
              <div className="w-px h-4 bg-[#94A3B8]" />
            </div>

            {/* Tier 2: L2 Dean */}
            {l2Node && (
              <div className="max-w-md mx-auto">
                {renderNodeCard(l2Node)}
              </div>
            )}

            {/* Branching Connector L2 -> Centres (L3) */}
            <div className="flex flex-col items-center">
              <div className="w-px h-4 bg-[#94A3B8]" />
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[10px] font-mono-tabular text-slate-600 shadow-2xs">
                <ArrowDown className="w-3 h-3 text-[#2563EB]" />
                <span>Centre cascade (L2 → L3)</span>
                <span className="text-slate-300">|</span>
                <ArrowUp className="w-3 h-3 text-red-600" />
                <span>Escalated blockers</span>
              </div>
              <div className="w-px h-3 bg-[#94A3B8]" />
              {/* Horizontal split bar across the two centre columns on xl+ */}
              <div className="hidden xl:block w-1/2 h-3 border-t-2 border-l-2 border-r-2 border-[#94A3B8] rounded-t-lg" />
            </div>

            {/* Tier 3 + Tier 4 Grouped Strictly by Centre Branch */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pt-1">
              {l3Nodes.map((centreHead) => {
                const centreStaff = l4Nodes.filter((s) => s.reportsTo === centreHead.id);
                const centreOpenCount = openTasks.filter((t) => t.centre === centreHead.centre).length;
                const centrePendingCount = pendingReports.filter((r) =>
                  centreStaff.some((s) => s.id === r.personId)
                ).length;

                return (
                  <div
                    key={centreHead.id}
                    className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC]/80 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                          {centreHead.centre} Branch
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {centreHead.centreFull}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular shrink-0">
                        <span className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-slate-700 font-semibold">
                          {centreOpenCount} open
                        </span>
                        {centrePendingCount > 0 && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                            {centrePendingCount} review
                          </span>
                        )}
                      </div>
                    </div>

                    {/* L3 Centre Head */}
                    {renderNodeCard(centreHead)}

                    {/* Connector L3 -> L4 Staff */}
                    <div className="flex items-center gap-2 pl-4">
                      <div className="w-px h-5 bg-[#94A3B8]" />
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[10px] font-mono-tabular text-slate-500">
                        <ArrowDown className="w-3 h-3 text-[#2563EB]" />
                        <span>Own-centre only (L3 → L4)</span>
                        <span className="text-slate-300">|</span>
                        <ArrowUp className="w-3 h-3 text-amber-600" />
                        <span>Daily maps</span>
                      </div>
                    </div>

                    {/* L4 Direct Reports under this Centre Head */}
                    <div className="pl-3 border-l-2 border-[#CBD5E1] space-y-2.5">
                      {centreStaff.map((staff) => renderNodeCard(staff, { compact: true }))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Deliverable Flow Trace Strip */}
          {tracedTask && (
            <div className="rounded-xl bg-[#F8FAFC] border border-blue-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    Traced Deliverable Path
                  </div>
                  <div className="text-sm font-bold text-[#0F172A]">
                    {tracedTask.title} · <span className="text-slate-500 font-medium">{tracedTask.stage} ({tracedTask.progress}%)</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={tracedTask.status} />
                  <button
                    type="button"
                    onClick={() => onInspectTask(tracedTask)}
                    className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[11px] font-semibold hover:bg-[#1E293B] cursor-pointer"
                  >
                    Open Full Drawer
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                {(tracedTask.lineage || []).map((step, i) => {
                  const actor = peopleById[step.actorId];
                  return (
                    <div key={i} className="rounded-lg bg-white border border-[#E2E8F0] p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-tabular font-bold text-[10px] text-[#2563EB]">
                          L{step.level} · {actor?.name?.split(' ').slice(0, 2).join(' ') || step.actorId}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">{step.status}</span>
                      </div>
                      <div className="text-[11px] text-slate-700 mt-1">{step.action}</div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular mt-1">{step.time}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Selected Node Role & Workload Balancer + Approval & Escalation Loop */}
        <div className="lg:col-span-4 space-y-5">
          {/* Selected Node Card */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-[#2563EB]">
                  {selectedNode.levelLabel} · {selectedNode.centre}
                </div>
                <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{selectedNode.name}</h2>
                <p className="text-xs text-slate-500">{selectedNode.role}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectUser(selectedNode.id)}
                className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer shrink-0"
              >
                Switch to Role
              </button>
            </div>

            {/* Exact App Scope & Work Reduced for Selected Node */}
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span>Role in Workflow</span>
                <span className="text-[#2563EB]">{selectedBlueprint.shortFlow}</span>
              </div>
              <p className="text-slate-700 leading-relaxed">{selectedBlueprint.inAppRole}</p>
              <div className="pt-2 border-t border-slate-200/80 space-y-1 text-[11px]">
                <div>
                  <span className="font-semibold text-slate-600">Receives: </span>
                  <span className="text-slate-700">{selectedBlueprint.receivesFrom}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Outputs to: </span>
                  <span className="text-slate-700">{selectedBlueprint.deliversTo}</span>
                </div>
                <div className="text-emerald-800 font-medium pt-0.5">
                  Work saved: {selectedBlueprint.reducesWork}
                </div>
              </div>
            </div>

            {/* L1 / L2 Centre Capacity Comparison */}
            {selectedNode.level <= 2 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Centre Workload Balance
                </div>
                {centreSummaries.map(({ head, staffCount, avgPct, open, blocked }) => {
                  const tone = getCapacityTone(avgPct);
                  return (
                    <div
                      key={head.id}
                      onClick={() => setSelectedNodeId(head.id)}
                      className="p-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0F172A]">
                          {head.centre} ({head.name})
                        </span>
                        <span className="font-mono-tabular font-semibold text-slate-700">
                          {avgPct}% avg
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.min(100, avgPct)}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>{staffCount} L4 staff · {open} open tasks</span>
                        {blocked > 0 && <span className="text-red-600 font-semibold">{blocked} blocked</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Deliverables + Workload Rebalancer */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {selectedNode.level === 4
                    ? `Assigned Tasks (${inspectorTasks.length})`
                    : selectedNode.level === 3
                      ? `${selectedNode.centre} Deliverables (${inspectorTasks.length})`
                      : `Cascaded Deliverables (${inspectorTasks.length})`}
                </div>
                {tracedTaskId && (
                  <button
                    type="button"
                    onClick={() => setTracedTaskId('')}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Clear trace
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
                {inspectorTasks.map((t) => {
                  const owner = peopleById[t.assigneeId];
                  const canRebalance =
                    onRebalanceTask &&
                    t.status !== 'Accepted' &&
                    (activeUser.level <= 3 || selectedNode.level === 3 || selectedNode.level === 4);
                  const eligiblePeers = l4Nodes
                    .filter((p) => p.centre === (owner?.centre || t.centre) && p.id !== t.assigneeId)
                    .map((p) => ({ person: p, load: computePersonLoad(p, tasks) }))
                    .sort((a, b) => a.load.pct - b.load.pct);

                  return (
                    <div
                      key={t.id}
                      className={`p-2.5 rounded-lg border transition-colors space-y-2 ${
                        tracedTaskId === t.id
                          ? 'border-[#2563EB] bg-blue-50/40'
                          : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectTask(t)}
                          className="min-w-0 text-left flex-1 cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-[#0F172A] truncate hover:text-[#2563EB]">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {owner?.name || t.centre} · {t.stage} · {t.progress}%
                          </div>
                        </button>
                        <StatusPill status={t.status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setTracedTaskId(tracedTaskId === t.id ? '' : t.id)}
                          className="text-[10px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          {tracedTaskId === t.id ? 'Hide Path' : 'Trace L1→L4 Path'}
                        </button>

                        {canRebalance && eligiblePeers.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRebalancingTaskId(rebalancingTaskId === t.id ? null : t.id)
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 hover:text-[#0F172A] cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            <span>Rebalance</span>
                          </button>
                        )}
                      </div>

                      {rebalancingTaskId === t.id && eligiblePeers.length > 0 && (
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                          <div className="text-[10px] font-semibold text-slate-600">
                            Move within {owner?.centre || t.centre} to balance load:
                          </div>
                          <div className="space-y-1">
                            {eligiblePeers.map(({ person: peer, load: peerLoad }) => (
                              <button
                                key={peer.id}
                                type="button"
                                onClick={() => {
                                  onRebalanceTask(t.id, peer.id);
                                  setRebalancingTaskId(null);
                                  setSelectedNodeId(peer.id);
                                }}
                                className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-white border border-[#E2E8F0] hover:border-[#2563EB] text-[11px] cursor-pointer"
                              >
                                <span className="font-medium text-[#0F172A]">{peer.name}</span>
                                <span className="font-mono-tabular text-emerald-700 font-semibold">
                                  {peerLoad.pct}% load → Assign
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ★ Approval & Escalation Loop */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 fill-amber-500 text-amber-600" />
                <h3 className="text-sm font-bold text-[#0F172A]">Upward Approval &amp; Escalation Loop</h3>
              </div>
              <span className="text-xs font-mono-tabular text-slate-500">
                {pendingReports.length + blockedTasks.length} active
              </span>
            </div>

            {pendingReports.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  L4 Daily Maps → Awaiting L3 Review
                </div>
                {pendingReports.map((rep) => {
                  const p = peopleById[rep.personId];
                  const hrs = rep.entries.reduce((s, e) => s + Number(e.hours || 0), 0);
                  return (
                    <div key={`${rep.personId}::${rep.date}`} className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0F172A]">
                          {p?.name} <span className="text-slate-500 font-normal">({p?.centre})</span>
                        </span>
                        <span className="font-mono-tabular text-slate-600">{rep.date} · {hrs}h</span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {rep.entries.map((e) => e.taskTitle).join(' · ')}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onReviewDailyReport(rep.personId, rep.date, 'Approved', 'Approved via Hierarchy Flow Queue.')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2563EB] text-white text-[11px] font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewDailyReport(rep.personId, rep.date, 'Returned', 'Please revise and resubmit.')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 bg-white text-red-700 text-[11px] font-semibold hover:bg-red-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Return
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {blockedTasks.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-red-700 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> Escalated Blockers (L4 → L3 → L2)
                </div>
                {blockedTasks.map((t) => {
                  const owner = peopleById[t.assigneeId];
                  return (
                    <div key={t.id} className="p-3 rounded-lg bg-red-50/70 border border-red-200 space-y-2">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-bold text-[#0F172A]">{t.title}</span>
                        <span className="text-[11px] text-red-700 font-mono-tabular shrink-0">{owner?.name}</span>
                      </div>
                      <p className="text-[11px] text-red-900">{t.blockerNote}</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onResolveBlocker(t.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F172A] text-white text-[11px] font-semibold hover:bg-[#1E293B] cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Clear Blocker &amp; Resume
                        </button>
                        <button
                          type="button"
                          onClick={() => setTracedTaskId(t.id)}
                          className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Trace
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pendingReports.length === 0 && blockedTasks.length === 0 && (
              <p className="text-xs text-slate-500">All submitted reports are approved and no active blockers remain.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== ★ CASCADE DELEGATION MODAL WITH CAPACITY GUARDRAIL ==================== */
export function DelegateTaskModal({ activeUser, hierarchy, tasks, onClose, onCreateTask }) {
  const nextLevel = activeUser.canAssignToLevel || 4;
  const eligibleRecipients = hierarchy.filter((h) => {
    if (h.level !== nextLevel) return false;
    if (activeUser.level === 3) return h.centre === activeUser.centre;
    return true;
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [recipientId, setRecipientId] = useState(eligibleRecipients[0]?.id || '');
  const [stage, setStage] = useState('Planning');
  const [priority, setPriority] = useState('Normal');
  const [dueDate, setDueDate] = useState('2026-12-20');
  const [estimatedHours, setEstimatedHours] = useState('12');

  const selectedRecipient = hierarchy.find((h) => h.id === recipientId);
  const recipientLoad = selectedRecipient ? computePersonLoad(selectedRecipient, tasks) : null;
  const projectedPct = selectedRecipient
    ? Math.round(
        ((recipientLoad.committed + Number(estimatedHours || 0)) /
          selectedRecipient.weeklyCapacityHours) *
          100
      )
    : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !recipientId) return;
    onCreateTask({
      title: title.trim(),
      description: description.trim() || 'Cascaded via hierarchy workload manager',
      recipientId,
      stage,
      priority,
      dueDate,
      estimatedHours: Number(estimatedHours) || 8,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="space-y-1">
            <StarBadge label="★ One-Level Cascade + Capacity Guardrail" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Assign Work: Level {activeUser.level} → Level {nextLevel}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Recipient (Strictly Level {nextLevel})
            </label>
            <select
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white"
            >
              {eligibleRecipients.map((r) => {
                const load = computePersonLoad(r, tasks);
                return (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.centre}) — currently {load.pct}% loaded
                  </option>
                );
              })}
            </select>
          </div>

          {selectedRecipient && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                projectedPct >= 90
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : projectedPct >= 75
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2">
                {projectedPct >= 90 ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <Layers className="w-4 h-4 shrink-0" />
                )}
                <span>
                  Capacity Guardrail: Projected weekly load for <strong>{selectedRecipient.name}</strong> becomes{' '}
                  <strong className="font-mono-tabular">{projectedPct}%</strong>
                  {projectedPct >= 90 ? ' (Overload risk — consider balancing!)' : ' (Healthy bandwidth)'}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Task / Deliverable Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Composite Impact Testing Protocol — Phase 2"
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Scope &amp; Acceptance Criteria</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe expected output and stage-gate criteria"
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white"
              >
                {WORKFLOW_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm bg-white"
              >
                <option value="Normal">Normal</option>
                <option value="High">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Est. Hrs</label>
              <input
                type="number"
                min="2"
                max="40"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              min={DEMO_TODAY}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm font-mono-tabular"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              Cascade Task Down Hierarchy
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
