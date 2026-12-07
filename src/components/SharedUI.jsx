import React from 'react';
import { Star, ArrowRight, CheckCircle2, AlertTriangle, Clock, ShieldCheck, X, Layers } from 'lucide-react';
import { WORKFLOW_STAGES, getStageMeta } from '../data/workflowData';

/**
 * Distinct ★ Star badge used exclusively on newly added functions beyond the reference screenshots.
 */
export function StarBadge({ label = 'Added Workflow Feature', compact = false, onClick }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title="Added capability beyond reference screenshots"
      className={`inline-flex items-center gap-1 rounded-full border border-amber-300/90 bg-amber-50 text-amber-900 font-medium tracking-tight shadow-[0_1px_0_rgba(217,119,6,0.08)] ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${onClick ? 'hover:bg-amber-100 cursor-pointer transition-colors' : ''}`}
    >
      <Star className="w-3 h-3 fill-amber-500 text-amber-600 shrink-0" />
      <span>{label}</span>
    </Tag>
  );
}

export function StatusPill({ status }) {
  const styles = {
    Allocated: 'bg-slate-100 text-slate-700 border-slate-200',
    'In progress': 'bg-sky-50 text-sky-800 border-sky-200',
    'For review': 'bg-violet-50 text-violet-800 border-violet-200',
    Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Awaiting review': 'bg-amber-50 text-amber-800 border-amber-200',
    Returned: 'bg-orange-50 text-orange-800 border-orange-200',
    Blocked: 'bg-red-50 text-red-700 border-red-200',
    Behind: 'bg-red-50 text-red-700 border-red-200',
    'On Track': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === 'Accepted' || status === 'Approved' || status === 'On Track'
            ? 'bg-emerald-600'
            : status === 'Blocked' || status === 'Behind'
              ? 'bg-red-600'
              : status === 'Awaiting review' || status === 'Returned'
                ? 'bg-amber-600'
                : status === 'For review'
                  ? 'bg-violet-600'
                  : status === 'In progress'
                    ? 'bg-sky-600'
                    : 'bg-slate-500'
        }`}
      />
      {status}
    </span>
  );
}

export function PriorityTag({ priority }) {
  if (!priority || priority === 'Normal') return null;
  const cls =
    priority === 'High'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-slate-50 text-slate-600 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${cls}`}>
      {priority}
    </span>
  );
}

/**
 * Clean architectural SVG Line Chart for Allocated vs Completed tasks
 */
export function AllocatedCompletedChart({ series, showNumbers = false }) {
  const width = 960;
  const height = 180;
  const padL = 32;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(2, ...series.map((d) => Math.max(d.allocated, d.completed)));

  const xAt = (i) => padL + (series.length <= 1 ? 0 : (i / (series.length - 1)) * plotW);
  const yAt = (v) => padT + plotH - (v / maxVal) * plotH;

  const allocPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i)} ${yAt(d.allocated)}`).join(' ');
  const compPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i)} ${yAt(d.completed)}`).join(' ');

  const yTicks = [0, Math.ceil(maxVal / 2), maxVal];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 select-none">
        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E5E4DE" strokeDasharray={tick === 0 ? undefined : '3 3'} />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono-tabular">
                {tick}
              </text>
            </g>
          );
        })}

        <path d={allocPath} fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        <path d={compPath} fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />

        {series.map((d, i) => {
          const showLabel = i === 0 || i === series.length - 1 || i % 3 === 0;
          return (
            <g key={d.label}>
              {(d.allocated > 0 || showNumbers) && (
                <circle cx={xAt(i)} cy={yAt(d.allocated)} r={d.allocated > 0 ? 3.5 : 2} fill="#0F172A" />
              )}
              {(d.completed > 0 || showNumbers) && (
                <circle cx={xAt(i)} cy={yAt(d.completed)} r={d.completed > 0 ? 3.5 : 2} fill="#2563EB" />
              )}
              {showNumbers && d.allocated > 0 && (
                <text x={xAt(i)} y={yAt(d.allocated) - 7} textAnchor="middle" className="fill-[#0F172A] text-[10px] font-semibold">
                  {d.allocated}
                </text>
              )}
              {showNumbers && d.completed > 0 && (
                <text x={xAt(i)} y={yAt(d.completed) - 7} textAnchor="middle" className="fill-[#2563EB] text-[10px] font-semibold">
                  {d.completed}
                </text>
              )}
              {showLabel && (
                <text x={xAt(i)} y={height - 6} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono-tabular">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * ★ Value-Added Modal / Drawer: Task Output Visualizer & Hierarchy Lineage Inspector
 */
export function TaskLineageDrawer({ task, hierarchy, onClose, onOpenDailyWorkflow }) {
  if (!task) return null;
  const peopleMap = Object.fromEntries(hierarchy.map((p) => [p.id, p]));
  const totalStageHours = Object.values(task.stageBreakdown || {}).reduce((acc, n) => acc + n, 0);
  const coreStages = WORKFLOW_STAGES.slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]" onClick={onClose}>
      <div
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StarBadge label="★ Hierarchy Lineage & Stage Output" />
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-mono-tabular font-semibold">
                {task.centre}
              </span>
              <StatusPill status={task.status} />
            </div>
            <h2 className="text-lg font-bold text-[#121619]">{task.title}</h2>
            <p className="text-xs text-slate-600">{task.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Blocker Callout */}
          {task.status === 'Blocked' && task.blockerNote && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-red-800">Active Blocker Escalated</div>
                <p className="text-sm text-red-900 mt-0.5">{task.blockerNote}</p>
              </div>
            </div>
          )}

          {/* One-Level-Follows-One-Level Chain of Command */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                One-Level-Follows-One-Level Execution Chain
              </h3>
              <span className="text-xs font-mono-tabular text-slate-500">4-Tier Traceability</span>
            </div>
            <div className="space-y-2.5">
              {(task.lineage || []).map((step, idx) => {
                const actor = peopleMap[step.actorId];
                const isBlocked = step.status === 'Blocked' || step.status === 'Escalated' || step.status === 'Halted';
                const isDone = step.status === 'Signed' || step.status === 'Cascaded' || step.status === 'Approved' || step.status === 'Completed';
                return (
                  <div
                    key={idx}
                      className={`relative flex items-center justify-between gap-3 p-3 rounded-xl border ${
                        isBlocked
                          ? 'bg-red-50/60 border-red-200'
                          : isDone
                            ? 'bg-emerald-50/40 border-emerald-200/80'
                            : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono-tabular shrink-0 ${
                            step.level === 1
                              ? 'bg-slate-900 text-white'
                              : step.level === 2
                                ? 'bg-[#2563EB] text-white'
                                : step.level === 3
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                        L{step.level}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#121619] truncate">
                          {actor ? actor.name : step.actorId}{' '}
                          <span className="text-xs font-normal text-slate-500">· {actor?.role}</span>
                        </div>
                        <div className="text-xs text-slate-600 truncate">{step.action}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                          isBlocked
                            ? 'bg-red-100 text-red-800'
                            : isDone
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {step.status}
                      </span>
                      <div className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">{step.time}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6-Stage Workflow Gate Visualizer */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#2563EB]" />
                Centre Stage-Gate Output Breakdown
              </h3>
              <span className="text-xs font-mono-tabular text-slate-600 font-medium">
                {totalStageHours}h logged · {task.progress}% complete
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {coreStages.map((stg) => {
                const hrs = task.stageBreakdown?.[stg.id] || 0;
                const isCurrent = task.stage === stg.id;
                const meta = getStageMeta(stg.id);
                return (
                  <div
                    key={stg.id}
                    className={`p-3 rounded-xl border transition-all ${
                      isCurrent
                        ? 'border-[#2563EB] bg-blue-50/60 ring-1 ring-blue-500/20'
                        : hrs > 0
                          ? 'border-slate-200 bg-white'
                          : 'border-dashed border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                      <span className="font-semibold text-slate-500">0{stg.number}</span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded bg-[#2563EB] text-white text-[10px] font-sans font-semibold">
                          Active
                        </span>
                      )}
                      {!isCurrent && hrs > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>
                    <div className="text-xs font-semibold text-[#121619] mt-1">{stg.label}</div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-bold" style={{ color: meta.color }}>
                        {hrs}h
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {totalStageHours > 0 ? `${Math.round((hrs / totalStageHours) * 100)}%` : '0%'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Progress & Metadata */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Allocated</div>
              <div className="text-sm font-semibold font-mono-tabular text-slate-900 mt-0.5">{task.allocatedDate}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Target Due</div>
              <div className="text-sm font-semibold font-mono-tabular text-slate-900 mt-0.5">{task.dueDate}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Completion</div>
              <div className="text-sm font-bold font-mono-tabular text-[#2563EB] mt-0.5">{task.progress}%</div>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="w-3.5 h-3.5" />
            <span>Est. {task.estimatedHours}h budget</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDailyWorkflow();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <span>Map Work in Daily Workflow</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
