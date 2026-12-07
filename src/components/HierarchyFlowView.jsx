import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Check,
  GitBranch,
  Layers,
  Plus,
  RotateCcw,
  ShieldAlert,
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
  const activeTaskHours = personTasks.reduce((s, t) => s + Math.round((t.estimatedHours || 8) * (1 - t.progress / 100)), 0);
  // Blend base operational commitment with active open task hours (capped nicely for realistic weekly %)
  const committed = Math.min(44, Math.round(person.baseHoursCommitted * 0.55 + activeTaskHours));
  const pct = Math.round((committed / person.weeklyCapacityHours) * 100);
  return { committed, pct, openCount: personTasks.length, blockedCount: personTasks.filter((t) => t.status === 'Blocked').length };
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
}) {
  const [selectedNodeId, setSelectedNodeId] = useState(activeUser.id);
  const selectedNode = hierarchy.find((h) => h.id === selectedNodeId) || activeUser;

  const levels = [1, 2, 3, 4];
  const pendingReports = Object.values(dailyLogs).filter((l) => l.status === 'Awaiting review');
  const blockedTasks = tasks.filter((t) => t.status === 'Blocked');
  const peopleById = Object.fromEntries(hierarchy.map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-[#0F172A]">Hierarchy Flow &amp; Workload Balancer</h1>
            <StarBadge label="★ Added Signature Capability" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Strict one-level-follows-one-level delegation (L1 → L2 → L3 → L4), live capacity meters, and upward report/blocker escalation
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

      {/* Main Split: Left 8 Cols Interactive Org Tree, Right 4 Cols Node Inspector & Escalations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E2E8F0] p-5 bg-arch-grid space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7E5DE]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <GitBranch className="w-4 h-4 text-[#2563EB]" />
              <span>4-Tier Chain of Command (Click any node to inspect or switch perspective)</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Balanced</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> High Load</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-600" /> Overloaded</span>
            </div>
          </div>

          <div className="space-y-3">
            {levels.map((lvl, idx) => {
              const members = hierarchy.filter((h) => h.level === lvl);
              return (
                <React.Fragment key={lvl}>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#0F172A] text-white text-[10px] font-mono-tabular font-bold">
                        L{lvl}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {lvl === 1
                          ? 'Institution Head · Strategic Mandate'
                          : lvl === 2
                            ? 'Directorate · Cross-Centre Cascade'
                            : lvl === 3
                              ? 'Centre Heads · Allocation & Daily Review'
                              : 'Faculty & Staff · Daily Workflow Execution'}
                      </span>
                    </div>

                    <div
                      className={`grid gap-3 ${
                        members.length === 1
                          ? 'grid-cols-1 max-w-md mx-auto'
                          : members.length === 2
                            ? 'grid-cols-1 sm:grid-cols-2'
                            : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                      }`}
                    >
                      {members.map((person) => {
                        const load = computePersonLoad(person, tasks);
                        const tone = getCapacityTone(load.pct);
                        const isActiveRole = person.id === activeUser.id;
                        const isSelected = person.id === selectedNode.id;
                        const boss = person.reportsTo ? peopleById[person.reportsTo] : null;
                        return (
                          <div
                            key={person.id}
                            onClick={() => setSelectedNodeId(person.id)}
                            className={`rounded-xl bg-white border p-3.5 cursor-pointer transition-all ${
                              isSelected
                                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 shadow-sm'
                                : 'border-[#CBD5E1] hover:border-slate-400'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                                    isActiveRole
                                      ? 'bg-[#2563EB] text-white'
                                      : 'bg-[#F1F5F9] text-[#0F172A]'
                                  }`}
                                >
                                  {person.initials}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#0F172A] truncate">{person.name}</div>
                                  <div className="text-[11px] text-slate-500 truncate">{person.role}</div>
                                </div>
                              </div>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono-tabular font-semibold shrink-0">
                                {person.centre}
                              </span>
                            </div>

                            {/* Capacity Meter */}
                            <div className="mt-3 space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500">Workload Load</span>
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

                            <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                              <span className={`px-2 py-0.5 rounded-full border font-semibold ${tone.badge}`}>
                                {tone.label}
                              </span>
                              <div className="flex items-center gap-2 text-slate-500 font-mono-tabular">
                                {lvl === 4 && <span>{load.openCount} open</span>}
                                {load.blockedCount > 0 && (
                                  <span className="text-red-600 font-bold">· {load.blockedCount} blocked</span>
                                )}
                                {boss && <span className="text-slate-400">↑ L{boss.level}</span>}
                              </div>
                            </div>

                            {isActiveRole && (
                              <div className="mt-2 pt-2 border-t border-[#E2E8F0] text-[10px] font-semibold text-[#2563EB] flex items-center gap-1">
                                <UserCheck className="w-3 h-3" /> Active Demo Perspective
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {idx < levels.length - 1 && (
                    <div className="flex items-center justify-center py-0.5">
                      <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[10px] font-mono-tabular text-slate-500 shadow-2xs">
                        <ArrowDown className="w-3 h-3 text-[#2563EB]" />
                        <span>Follows L{lvl} → L{lvl + 1}</span>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Right 4 Cols: Selected Node Inspector + Review & Blocker Escalation Queue */}
        <div className="lg:col-span-4 space-y-5">
          {/* Selected Node Card */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-[#2563EB]">
                  {selectedNode.levelLabel}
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

            <p className="text-xs text-slate-600 bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
              {selectedNode.focusSummary}
            </p>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                {selectedNode.level === 4 ? 'Assigned Tasks' : 'Direct Subordinates (L' + (selectedNode.level + 1) + ')'}
              </div>
              {selectedNode.level === 4 ? (
                <div className="space-y-2">
                  {tasks
                    .filter((t) => t.assigneeId === selectedNode.id)
                    .map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onInspectTask(t)}
                        className="w-full text-left p-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0F172A] truncate">{t.title}</div>
                          <div className="text-[11px] text-slate-400">{t.stage} · {t.progress}%</div>
                        </div>
                        <StatusPill status={t.status} />
                      </button>
                    ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {hierarchy
                    .filter((h) => h.reportsTo === selectedNode.id)
                    .map((sub) => {
                      const load = computePersonLoad(sub, tasks);
                      return (
                        <div
                          key={sub.id}
                          onClick={() => setSelectedNodeId(sub.id)}
                          className="p-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-semibold text-[#0F172A]">{sub.name}</div>
                            <div className="text-[11px] text-slate-400">{sub.role}</div>
                          </div>
                          <span className="text-xs font-mono-tabular font-semibold text-slate-700">
                            {load.pct}% load
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* ★ Approval & Escalation Loop */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 fill-amber-500 text-amber-600" />
                <h3 className="text-sm font-bold text-[#0F172A]">Approval &amp; Escalation Loop</h3>
              </div>
              <span className="text-xs font-mono-tabular text-slate-500">
                {pendingReports.length + blockedTasks.length} active
              </span>
            </div>

            {pendingReports.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Daily Reports Awaiting L3 Review
                </div>
                {pendingReports.map((rep) => {
                  const p = peopleById[rep.personId];
                  const hrs = rep.entries.reduce((s, e) => s + Number(e.hours || 0), 0);
                  return (
                    <div key={`${rep.personId}::${rep.date}`} className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0F172A]">{p?.name}</span>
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
                  <ShieldAlert className="w-3.5 h-3.5" /> Escalated Blockers
                </div>
                {blockedTasks.map((t) => {
                  const owner = peopleById[t.assigneeId];
                  return (
                    <div key={t.id} className="p-3 rounded-lg bg-red-50/70 border border-red-200 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0F172A]">{t.title}</span>
                        <span className="text-[11px] text-red-700 font-mono-tabular">{owner?.name}</span>
                      </div>
                      <p className="text-[11px] text-red-900">{t.blockerNote}</p>
                      <button
                        type="button"
                        onClick={() => onResolveBlocker(t.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F172A] text-white text-[11px] font-semibold hover:bg-[#1E293B] cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> Clear Blocker &amp; Resume
                      </button>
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
