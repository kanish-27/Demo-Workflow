import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  GitBranch,
  Layers,
  LayoutGrid,
  Lock,
  Menu,
  Play,
  RotateCcw,
  Star,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import {
  DEMO_TODAY,
  INITIAL_DAILY_LOGS,
  INITIAL_DIRECT_CHATS,
  INITIAL_HIERARCHY,
  INITIAL_PUBLICATION_PLAN,
  INITIAL_TASKS,
  INITIAL_TEAMS,
  LOGIN_PROFILES,
} from './data/workflowData';
import { StarBadge, TaskLineageDrawer } from './components/SharedUI';
import { DashboardView, TasksView } from './components/OverviewAndTasks';
import { DailyWorkflowView } from './components/DailyWorkflowView';
import {
  CalendarView,
  DailyReportsView,
  PerformanceView,
  PublicationsView,
} from './components/CalendarReportsPubsPerf';
import { DelegateTaskModal, HierarchyFlowView } from './components/HierarchyFlowView';
import { TeamsWorkspaceView } from './components/TeamsWorkspaceView';

const ADDED_INNOVATIONS = [
  {
    id: 'inn-1',
    title: 'Login-Type-Adaptive Tabs & Role Action Matrix (L1–L4)',
    description:
      'Dedicated login-type tabs (Principal, Dean, Centre Head, Staff) dynamically reshape visible module tabs and list exact allowed actions & boundaries.',
    tab: 'overview',
  },
  {
    id: 'inn-2',
    title: 'Visual Hierarchy Tree & Workload Capacity Balancer',
    description:
      'Interactive org-flow showing real-time weekly capacity meters (Balanced / High Load / Overloaded) and subordinate queues.',
    tab: 'hierarchy',
  },
  {
    id: 'inn-3',
    title: 'One-Level Cascade Delegation + Capacity Guardrail',
    description:
      'Managers can only delegate to the immediate level below, with automated overload detection before assigning.',
    tab: 'tasks',
  },
  {
    id: 'inn-4',
    title: 'Closed-Loop Report Approval, Return & Blocker Escalation',
    description:
      'Staff reports and blockers flow up to L3 Centre Head for 1-click Approve & Lock, Return with notes, or Blocker Resolution.',
    tab: 'daily-reports',
  },
  {
    id: 'inn-5',
    title: 'Task Stage-Gate Output & 4-Tier Lineage Drawer',
    description:
      'Click any task to visualize hours per centre stage (Planning → Review) alongside the full L1–L4 sign-off trail.',
    tab: 'overview',
  },
  {
    id: 'inn-6',
    title: 'Interactive Client Demo Scenario Bar & Live Publication Logger',
    description:
      'Guided 1-click demo triggers and live publication entry so clients can watch dashboards and scorecards react instantly.',
    tab: 'publications',
  },
  {
    id: 'inn-7',
    title: 'Work Team Creation, Assignment & Live Collaboration Channel',
    description:
      'L3 Centre Heads and L2 Dean form work teams, assign staff with capacity checks, and run dedicated Stage Handoff & Blocker threads.',
    tab: 'teams',
  },
  {
    id: 'inn-8',
    title: "Copy Yesterday's Map & Saved Stage Snippets",
    description:
      'Clone the latest logged work map into today in 1 click or pre-fill recurring stage entries using saved snippets.',
    tab: 'daily-workflow',
  },
  {
    id: 'inn-9',
    title: 'DOI / Patent Number Auto-Fill & Proof Attachment',
    description:
      'Enter a DOI or Patent Application No. to auto-populate title, venue, index tier, and attach filing proof to 2026 targets.',
    tab: 'publications',
  },
  {
    id: 'inn-10',
    title: 'Personal SLA & EOD Nudge + 1-Click Submit & Log Off',
    description:
      'End-of-day SLA reminder for Draft workflows plus a single-click Submit & Log Off flow with EOD compliance confirmation.',
    tab: 'daily-workflow',
  },
];

export default function App() {
  const [hierarchy] = useState(INITIAL_HIERARCHY);
  const [activeUserId, setActiveUserId] = useState('l4-tamil');
  const [activeTab, setActiveTab] = useState('overview');
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [teams, setTeams] = useState(INITIAL_TEAMS);
  const [directChats, setDirectChats] = useState(INITIAL_DIRECT_CHATS);
  const [dailyLogs, setDailyLogs] = useState(INITIAL_DAILY_LOGS);
  const [publicationPlan, setPublicationPlan] = useState(INITIAL_PUBLICATION_PLAN);
  const [showPermissionsStrip, setShowPermissionsStrip] = useState(false);

  const [selectedDate, setSelectedDate] = useState(DEMO_TODAY);
  const [inspectedPersonId, setInspectedPersonId] = useState('l4-tamil');
  const [inspectedTask, setInspectedTask] = useState(null);
  const [showDelegateModal, setShowDelegateModal] = useState(false);
  const [showInnovationsDrawer, setShowInnovationsDrawer] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const activeUser = hierarchy.find((h) => h.id === activeUserId) || hierarchy[4];

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  // Add entry to daily work map and update task progress/status/stageBreakdown live
  const handleAddWorkEntry = (personId, dateIso, entry) => {
    const key = `${personId}::${dateIso}`;
    const nowTime = new Date().toTimeString().slice(0, 5);
    const newEntry = {
      id: `e-${Date.now()}`,
      time: nowTime,
      ...entry,
    };

    setDailyLogs((prev) => {
      const existing = prev[key] || {
        date: dateIso,
        personId,
        status: 'Draft',
        reviewedBy: '',
        reviewNote: '',
        nextDayPlan: '',
        issuesForHead: '',
        entries: [],
      };
      return {
        ...prev,
        [key]: {
          ...existing,
          status: existing.status === 'Returned' ? 'Draft' : existing.status,
          entries: [...existing.entries, newEntry],
        },
      };
    });

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== entry.taskId) return t;
        const nextBreakdown = { ...(t.stageBreakdown || {}) };
        if (Object.prototype.hasOwnProperty.call(nextBreakdown, entry.stage)) {
          nextBreakdown[entry.stage] = Number(nextBreakdown[entry.stage] || 0) + Number(entry.hours);
        }
        return {
          ...t,
          progress: entry.progressAfter,
          status: entry.blocker ? 'Blocked' : entry.statusAfter === 'Allocated' ? t.status : entry.statusAfter,
          stage: entry.stage,
          blockerNote: entry.blocker || t.blockerNote,
          stageBreakdown: nextBreakdown,
        };
      })
    );

    notify(
      entry.blocker
        ? `Work mapped + Blocker flagged to L3 Centre Head for "${entry.taskTitle}".`
        : `Added ${entry.hours}h (${entry.stage}) to ${dateIso} workflow map.`
    );
  };

  const handleSubmitDailyReport = (personId, dateIso, nextDayPlan, issuesForHead, isLogOff = false) => {
    const key = `${personId}::${dateIso}`;
    const nowTime = new Date().toTimeString().slice(0, 5);
    setDailyLogs((prev) => {
      const existing = prev[key];
      if (!existing) return prev;
      return {
        ...prev,
        [key]: {
          ...existing,
          status: 'Awaiting review',
          nextDayPlan: nextDayPlan?.trim() || 'Continue scheduled stage deliverables',
          issuesForHead,
          loggedOffAt: isLogOff ? nowTime : existing.loggedOffAt,
        },
      };
    });
    notify(
      isLogOff
        ? `EOD SLA Met ✓ — Daily report (${dateIso}) submitted & logged off at ${nowTime}.`
        : `Daily report for ${dateIso} submitted up the hierarchy to Centre Head (L3).`
    );
  };

  const handleClonePreviousDayMap = (personId, targetDateIso) => {
    const previousLogs = Object.values(dailyLogs)
      .filter((l) => l.personId === personId && l.date < targetDateIso && l.entries.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date));

    if (previousLogs.length === 0) {
      notify('No previous work map found to copy.');
      return null;
    }

    const sourceLog = previousLogs[0];
    const clonedEntries = sourceLog.entries.map((e, idx) => ({
      ...e,
      id: `clone-${Date.now()}-${idx}`,
      blocker: '',
    }));

    const key = `${personId}::${targetDateIso}`;
    setDailyLogs((prev) => {
      const existing = prev[key] || {
        date: targetDateIso,
        personId,
        status: 'Draft',
        reviewedBy: '',
        reviewNote: '',
        nextDayPlan: '',
        issuesForHead: '',
        entries: [],
      };
      return {
        ...prev,
        [key]: {
          ...existing,
          status: existing.status === 'Returned' ? 'Draft' : existing.status,
          entries: [...existing.entries, ...clonedEntries],
        },
      };
    });
    notify(`Cloned ${clonedEntries.length} work map step(s) from ${sourceLog.date} into ${targetDateIso}.`);
    return sourceLog.date;
  };

  const handleReviewDailyReport = (personId, dateIso, decision, note) => {
    const key = `${personId}::${dateIso}`;
    setDailyLogs((prev) => {
      const existing = prev[key];
      if (!existing) return prev;
      return {
        ...prev,
        [key]: {
          ...existing,
          status: decision,
          reviewedBy: `${activeUser.name} (${activeUser.role})`,
          reviewNote: note,
        },
      };
    });
    notify(
      decision === 'Approved'
        ? `Report ${dateIso} approved and locked.`
        : `Report ${dateIso} returned to staff with review comments.`
    );
  };

  const handleResolveBlocker = (taskId) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'In progress',
              blockerNote: '',
              lineage: [
                ...(t.lineage || []),
                {
                  level: activeUser.level,
                  actorId: activeUser.id,
                  action: 'Cleared blocker & authorized work resumption',
                  time: 'Just now',
                  status: 'Approved',
                },
              ],
            }
          : t
      )
    );
    notify('Blocker cleared and task resumed in hierarchy.');
  };

  const handleRebalanceTask = (taskId, newAssigneeId) => {
    const newAssignee = hierarchy.find((h) => h.id === newAssigneeId);
    if (!newAssignee) return;
    let movedTitle = '';
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId || t.assigneeId === newAssignee.id) return t;
        movedTitle = t.title;
        const prevOwner = hierarchy.find((h) => h.id === t.assigneeId);
        return {
          ...t,
          assigneeId: newAssignee.id,
          centre:
            newAssignee.centre === 'R&I DIRECTORATE' || newAssignee.centre === 'INSTITUTION'
              ? t.centre
              : newAssignee.centre,
          lineage: [
            ...(t.lineage || []),
            {
              level: activeUser.level,
              actorId: activeUser.id,
              action: `Rebalanced from ${prevOwner?.name || 'previous owner'} to ${newAssignee.name}`,
              time: 'Just now',
              status: 'Cascaded',
            },
          ],
        };
      })
    );
    if (movedTitle) {
      notify(`Rebalanced "${movedTitle}" to ${newAssignee.name} (${newAssignee.centre}).`);
    }
  };

  const handleCreateTask = ({ title, description, recipientId, stage, priority, dueDate, estimatedHours }) => {
    const recipient = hierarchy.find((h) => h.id === recipientId);
    if (!recipient) return;
    const newTask = {
      id: `task-${Date.now()}`,
      title,
      description,
      centre: recipient.centre === 'R&I DIRECTORATE' || recipient.centre === 'INSTITUTION' ? 'CAMT' : recipient.centre,
      stage,
      priority,
      status: 'Allocated',
      progress: 0,
      allocatedDate: DEMO_TODAY,
      dueDate,
      closedDate: null,
      assigneeId: recipient.id,
      assignedById: activeUser.id,
      estimatedHours,
      blockerNote: '',
      lineage: [
        {
          level: activeUser.level,
          actorId: activeUser.id,
          action: `Cascaded "${title}" down to L${recipient.level}`,
          time: 'Just now',
          status: 'Cascaded',
        },
        {
          level: recipient.level,
          actorId: recipient.id,
          action: `Received allocation · Ready for ${stage}`,
          time: 'Pending',
          status: 'Current',
        },
      ],
      stageBreakdown: { Planning: 0, 'Literature / Design': 0, Execution: 0, Analysis: 0, Documentation: 0, Review: 0 },
    };
    setTasks((prev) => [newTask, ...prev]);
    notify(`Task "${title}" cascaded from L${activeUser.level} to ${recipient.name} (L${recipient.level}).`);
  };

  const handleAddPublication = ({
    title,
    category,
    venue,
    identifier = '',
    proofFile = '',
    authors = '',
    year = '',
    sourceUrl = '',
    pdfUrl = '',
  }) => {
    setPublicationPlan((prev) => ({
      ...prev,
      quotas: prev.quotas.map((q) => (q.id === category ? { ...q, current: q.current + 1 } : q)),
      records: [
        { title, category, venue, identifier, proofFile, authors, year, sourceUrl, pdfUrl },
        ...prev.records,
      ],
    }));
    notify(`Recorded "${title}" in 2026 Publication Action Plan.`);
  };

  const handleResetDemo = () => {
    setTasks(INITIAL_TASKS);
    setTeams(INITIAL_TEAMS);
    setDirectChats(INITIAL_DIRECT_CHATS);
    setDailyLogs(INITIAL_DAILY_LOGS);
    setPublicationPlan(INITIAL_PUBLICATION_PLAN);
    setActiveUserId('l4-tamil');
    setSelectedDate(DEMO_TODAY);
    setActiveTab('overview');
    notify('Demo prototype reset to initial institutional baseline.');
  };

  const handleCreateTeam = ({ name, objective, centre, leadId, linkedTaskId, newTaskTitle, members }) => {
    const teamId = `team-${Date.now()}`;
    let finalTaskIds = linkedTaskId ? [linkedTaskId] : [];
    const leadPerson = hierarchy.find((h) => h.id === leadId);

    if (newTaskTitle) {
      const newTid = `task-${Date.now()}`;
      const newTask = {
        id: newTid,
        title: newTaskTitle,
        description: `Team deliverable for ${name}: ${objective}`,
        centre: centre === 'CROSS-CENTRE' ? (leadPerson?.centre || 'CAMT') : centre,
        stage: 'Planning',
        priority: 'High',
        status: 'Allocated',
        progress: 0,
        allocatedDate: DEMO_TODAY,
        dueDate: '2026-12-22',
        closedDate: null,
        assigneeId: leadId,
        assignedById: activeUser.id,
        estimatedHours: 16,
        blockerNote: '',
        lineage: [
          {
            level: activeUser.level,
            actorId: activeUser.id,
            action: `Formed Team "${name}" & assigned deliverable`,
            time: 'Just now',
            status: 'Cascaded',
          },
          {
            level: leadPerson?.level || 4,
            actorId: leadId,
            action: `Team Lead coordinating ${members.length} squad members`,
            time: 'Pending',
            status: 'Current',
          },
        ],
        stageBreakdown: { Planning: 0, 'Literature / Design': 0, Execution: 0, Analysis: 0, Documentation: 0, Review: 0 },
      };
      setTasks((prev) => [newTask, ...prev]);
      finalTaskIds = [newTid];
    }

    const nowTime = new Date().toTimeString().slice(0, 5);
    const newTeam = {
      id: teamId,
      name,
      centre,
      createdById: activeUser.id,
      createdAt: '07 Dec 2026',
      leadId,
      taskIds: finalTaskIds,
      channels: ['General', 'Stage Handoffs', 'Blockers & Approvals'],
      objective,
      meetings: [],
      members,
      messages: [
        {
          id: `tm-${Date.now()}`,
          channel: 'General',
          senderId: activeUser.id,
          time: `Today · ${nowTime}`,
          subject: `Team Charter: ${name}`,
          tag: 'Assignment',
          attachedTaskId: finalTaskIds[0] || null,
          text: `Team "${name}" created by ${activeUser.name} (L${activeUser.level}) with ${members.length} assigned member(s). Lead: ${leadPerson?.name}. Use this channel for stage handoffs and blocker alerts.`,
          reactions: { '👍': 1 },
          replies: [],
        },
      ],
    };
    setTeams((prev) => [newTeam, ...prev]);
    notify(`Team "${name}" created & assigned to ${members.length} staff member(s).`);
    return teamId;
  };

  const handleSendTeamMessage = (teamId, { channel, senderId, subject, tag, attachedTaskId, attachment, text }) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              messages: [
                ...team.messages,
                {
                  id: `tm-${Date.now()}`,
                  channel: channel || 'General',
                  senderId,
                  time: `Today · ${nowTime}`,
                  subject: subject || '',
                  tag,
                  pinned: false,
                  attachedTaskId: attachedTaskId || null,
                  attachment: attachment || null,
                  text,
                  reactions: {},
                  replies: [],
                },
              ],
            }
          : team
      )
    );
    notify(`Sent message in #${channel || 'General'}.`);
  };

  const handlePinTeamMessage = (teamId, messageId) => {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              messages: team.messages.map((m) =>
                m.id === messageId ? { ...m, pinned: !m.pinned } : m
              ),
            }
          : team
      )
    );
  };

  const handleDeleteTeamMessage = (teamId, messageId) => {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              messages: team.messages.filter((m) => m.id !== messageId),
            }
          : team
      )
    );
    notify('Message removed.');
  };

  const handleCreateChannel = (teamId, rawName) => {
    const cleaned = rawName.trim().replace(/^#+/, '').trim();
    if (!cleaned) return null;
    setTeams((prev) =>
      prev.map((team) => {
        if (team.id !== teamId) return team;
        const existing = team.channels || ['General', 'Stage Handoffs', 'Blockers & Approvals'];
        if (existing.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
          return team;
        }
        return {
          ...team,
          channels: [...existing, cleaned],
        };
      })
    );
    notify(`Created channel #${cleaned}.`);
    return cleaned;
  };

  const handleCreateTeamMeeting = (teamId, { title, agenda, scheduledFor, startNow, channel }) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const meetingId = `mtg-${Date.now()}`;
    const safeSlug = teamId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18);
    const roomName = `StrataFlow-${safeSlug}-${Date.now().toString(36)}`;
    const newMeeting = {
      id: meetingId,
      title: title.trim(),
      roomName,
      status: startNow ? 'Live' : 'Scheduled',
      scheduledFor: startNow ? `Today · ${nowTime}` : scheduledFor || `Today · ${nowTime}`,
      createdById: activeUser.id,
      channel: channel || 'General',
      agenda: agenda.trim() || 'Team sync and deliverable discussion.',
      attendees: [activeUser.id],
      reports: [],
    };

    let targetTeamName = 'team';
    setTeams((prev) =>
      prev.map((team) => {
        if (team.id !== teamId) return team;
        targetTeamName = team.name;
        return {
          ...team,
          meetings: [newMeeting, ...(team.meetings || [])],
        };
      })
    );
    notify(`Meeting "${newMeeting.title}" created in Live Calls for ${targetTeamName}.`);
    return newMeeting;
  };

  const handleJoinTeamMeeting = (teamId, meetingId, userId) => {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              meetings: (team.meetings || []).map((m) =>
                m.id === meetingId
                  ? {
                      ...m,
                      status: m.status === 'Ended' ? 'Live' : 'Live',
                      attendees: m.attendees?.includes(userId)
                        ? m.attendees
                        : [...(m.attendees || []), userId],
                    }
                  : m
              ),
            }
          : team
      )
    );
  };

  const handleEndTeamMeeting = (teamId, meetingId) => {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              meetings: (team.meetings || []).map((m) =>
                m.id === meetingId ? { ...m, status: 'Ended' } : m
              ),
            }
          : team
      )
    );
    notify('Team meeting marked as ended.');
  };

  const handleSubmitMeetingReport = (
    teamId,
    meetingId,
    { sectionLabel, taskId, stage, hours, summary, actionItems, syncToDailyReport }
  ) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const linkedTask = tasks.find((t) => t.id === taskId);
    const reportRecord = {
      id: `mrep-${Date.now()}`,
      authorId: activeUser.id,
      time: `Today · ${nowTime}`,
      sectionLabel: sectionLabel?.trim() || linkedTask?.title || 'Team Session',
      taskId: taskId || null,
      stage: stage || 'Execution',
      hours: Number(hours) || 1,
      summary: summary.trim(),
      actionItems: actionItems?.trim() || '',
      status: 'Submitted',
    };

    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              meetings: (team.meetings || []).map((m) =>
                m.id === meetingId
                  ? { ...m, reports: [reportRecord, ...(m.reports || [])] }
                  : m
              ),
            }
          : team
      )
    );

    if (syncToDailyReport && activeUser.level === 4) {
      const targetTask = linkedTask || tasks.find((t) => t.assigneeId === activeUser.id) || tasks[0];
      const entryObj = {
        taskId: targetTask?.id || 'session-task',
        taskTitle: reportRecord.sectionLabel,
        stage: reportRecord.stage,
        hours: reportRecord.hours,
        progressAfter: targetTask?.progress ?? 50,
        statusAfter: targetTask?.status === 'Accepted' ? 'Accepted' : 'In progress',
        notes: `${reportRecord.summary}${reportRecord.actionItems ? ` | Next: ${reportRecord.actionItems}` : ''}`,
        blocker: '',
      };
      const logKey = `${activeUser.id}::${DEMO_TODAY}`;
      setDailyLogs((prev) => {
        const current = prev[logKey] || {
          date: DEMO_TODAY,
          personId: activeUser.id,
          status: 'Draft',
          reviewedBy: '',
          reviewNote: '',
          nextDayPlan: '',
          issuesForHead: '',
          entries: [],
        };
        return {
          ...prev,
          [logKey]: {
            ...current,
            status: 'Awaiting review',
            nextDayPlan: reportRecord.actionItems || current.nextDayPlan || 'Follow up on section deliverables',
            entries: [
              ...current.entries,
              { id: `e-${Date.now()}`, time: nowTime, ...entryObj },
            ],
          },
        };
      });
      if (targetTask) {
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id !== targetTask.id) return t;
            const nextBreakdown = { ...t.stageBreakdown };
            if (Object.prototype.hasOwnProperty.call(nextBreakdown, reportRecord.stage)) {
              nextBreakdown[reportRecord.stage] =
                Number(nextBreakdown[reportRecord.stage] || 0) + Number(reportRecord.hours);
            }
            return { ...t, stageBreakdown: nextBreakdown };
          })
        );
      }
    }

    notify(
      `Report submitted for "${reportRecord.sectionLabel}"${
        syncToDailyReport && activeUser.level === 4 ? ' & sent to L3 Daily Reports.' : '.'
      }`
    );
  };

  const handleSubmitSectionDailyReport = ({ taskId, sectionLabel, stage, hours, summary, nextDayPlan, blocker }) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const titleLabel = sectionLabel?.trim() || targetTask?.title || 'Section Deliverable';
    const entry = {
      id: `e-${Date.now()}`,
      time: nowTime,
      taskId: targetTask?.id || 'section-report',
      taskTitle: titleLabel,
      stage: stage || targetTask?.stage || 'Execution',
      hours: Number(hours) || 1.5,
      progressAfter: targetTask?.progress ?? 50,
      statusAfter: blocker ? 'Blocked' : 'In progress',
      notes: summary.trim(),
      blocker: blocker?.trim() || '',
    };

    const key = `${activeUser.id}::${DEMO_TODAY}`;
    setDailyLogs((prev) => {
      const existing = prev[key] || {
        date: DEMO_TODAY,
        personId: activeUser.id,
        status: 'Draft',
        reviewedBy: '',
        reviewNote: '',
        nextDayPlan: '',
        issuesForHead: '',
        entries: [],
      };
      return {
        ...prev,
        [key]: {
          ...existing,
          status: 'Awaiting review',
          nextDayPlan: nextDayPlan?.trim() || existing.nextDayPlan || 'Continue section milestones',
          issuesForHead: blocker?.trim() || existing.issuesForHead || '',
          entries: [...existing.entries, entry],
        },
      };
    });

    if (targetTask) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== targetTask.id) return t;
          const nextBreakdown = { ...t.stageBreakdown };
          if (Object.prototype.hasOwnProperty.call(nextBreakdown, entry.stage)) {
            nextBreakdown[entry.stage] = Number(nextBreakdown[entry.stage] || 0) + Number(entry.hours);
          }
          return {
            ...t,
            stage: entry.stage,
            status: blocker ? 'Blocked' : t.status,
            blockerNote: blocker?.trim() || t.blockerNote,
            stageBreakdown: nextBreakdown,
          };
        })
      );
    }

    notify(`Section report for "${titleLabel}" submitted to L3 Centre Head.`);
  };

  const handleStartOrSelectDirectChat = (peerId) => {
    const existing = directChats.find(
      (dm) => dm.participants.includes(activeUser.id) && dm.participants.includes(peerId)
    );
    if (existing) return existing.id;
    const newId = `dm-${Date.now()}`;
    setDirectChats((prev) => [
      {
        id: newId,
        participants: [activeUser.id, peerId],
        messages: [],
      },
      ...prev,
    ]);
    return newId;
  };

  const handleSendDirectMessage = (dmId, { senderId, text, attachment }) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    setDirectChats((prev) =>
      prev.map((dm) =>
        dm.id === dmId
          ? {
              ...dm,
              messages: [
                ...dm.messages,
                {
                  id: `dm-msg-${Date.now()}`,
                  senderId,
                  time: `Today · ${nowTime}`,
                  text,
                  attachment: attachment || null,
                },
              ],
            }
          : dm
      )
    );
  };

  const handleReplyTeamMessage = (teamId, messageId, { senderId, text }) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              messages: team.messages.map((m) =>
                m.id === messageId
                  ? {
                      ...m,
                      replies: [
                        ...(m.replies || []),
                        {
                          id: `r-${Date.now()}`,
                          senderId,
                          time: `Today · ${nowTime}`,
                          text,
                        },
                      ],
                    }
                  : m
              ),
            }
          : team
      )
    );
    notify('Reply posted to conversation thread.');
  };

  const handleToggleReaction = (teamId, messageId, emoji) => {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? {
              ...team,
              messages: team.messages.map((m) => {
                if (m.id !== messageId) return m;
                const next = { ...(m.reactions || {}) };
                next[emoji] = (next[emoji] || 0) + 1;
                return { ...m, reactions: next };
              }),
            }
          : team
      )
    );
  };

  const pendingTodayAlert =
    activeUser.level === 4 &&
    !(
      dailyLogs[`${activeUser.id}::${DEMO_TODAY}`] &&
      dailyLogs[`${activeUser.id}::${DEMO_TODAY}`].status !== 'Draft'
    );

  const pendingReviewBadge = Object.values(dailyLogs).filter((l) => l.status === 'Awaiting review').length;

  const TAB_ICONS = {
    overview: LayoutGrid,
    hierarchy: GitBranch,
    teams: Users,
    'daily-workflow': Workflow,
    tasks: ClipboardList,
    calendar: CalendarIcon,
    'daily-reports': FileCheck2,
    publications: BookOpen,
    performance: BarChart3,
  };

  const activeProfile = LOGIN_PROFILES[activeUser.level] || LOGIN_PROFILES[4];
  const peersAtLevel = hierarchy.filter((h) => h.level === activeUser.level);

  const switchLoginLevel = (lvl) => {
    const profile = LOGIN_PROFILES[lvl];
    if (!profile) return;
    setActiveUserId(profile.defaultUserId);
    const person = hierarchy.find((h) => h.id === profile.defaultUserId);
    if (person?.level === 4) setInspectedPersonId(person.id);
    const allowedIds = profile.tabs.map((t) => t.id);
    if (!allowedIds.includes(activeTab)) {
      setActiveTab('overview');
    }
    notify(`Switched to ${profile.loginType} (${person?.name}).`);
  };

  const navTabs = activeProfile.tabs.map((t) => ({
    ...t,
    icon: TAB_ICONS[t.id] || LayoutGrid,
    badge:
      t.id === 'daily-workflow' && pendingTodayAlert
        ? 1
        : t.id === 'daily-reports' && activeUser.level <= 3 && pendingReviewBadge > 0
          ? pendingReviewBadge
          : 0,
  }));

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation — Clean Porcelain White & Cobalt SaaS Aesthetic */}
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-40 w-64 h-screen bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1 overflow-y-auto">
          {/* Standalone App Brand */}
          <div className="px-4 h-16 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shrink-0 shadow-xs">
                <Layers className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-900 leading-tight">
                  StrataFlow
                </div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#2563EB] font-semibold truncate">
                  Workflow Suite
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Active Login Scope Card */}
          <div className="px-3.5 pt-4 pb-2">
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-500 font-semibold">
                  Active Login
                </span>
                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#1D4ED8] text-[10px] font-mono-tabular font-bold">
                  Level {activeUser.level}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 truncate">{activeProfile.loginType}</div>
              <div className="text-[11px] text-slate-600 truncate">{activeUser.name}</div>
              {peersAtLevel.length > 1 && (
                <select
                  value={activeUserId}
                  onChange={(e) => {
                    setActiveUserId(e.target.value);
                    const chosen = hierarchy.find((h) => h.id === e.target.value);
                    if (chosen?.level === 4) setInspectedPersonId(chosen.id);
                  }}
                  aria-label="Select user within login level"
                  className="mt-1.5 w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-800 focus:outline-none focus:border-[#2563EB] cursor-pointer"
                >
                  {peersAtLevel.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.centre})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Role-Tailored Side Tabs */}
          <div className="px-4 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace · {activeProfile.shortTag}
          </div>
          <nav className="px-2.5 pb-4 space-y-0.5">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-l-[3px] ${
                    active
                      ? 'bg-blue-50/90 text-[#1D4ED8] border-[#2563EB]'
                      : 'text-slate-600 border-transparent hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#2563EB]' : 'text-slate-400'}`} />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {tab.star && (
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    )}
                    {tab.badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold ${
                          active ? 'bg-[#2563EB] text-white' : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Controls */}
        <div className="p-3.5 border-t border-slate-200 space-y-1.5 bg-slate-50/60">
          <button
            type="button"
            onClick={() => setShowInnovationsDrawer(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
            <span>Added Innovations ({ADDED_INNOVATIONS.length})</span>
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Streamlined Top Executive Header */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 truncate">
                    {navTabs.find((t) => t.id === activeTab)?.label || 'Overview'}
                  </span>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-mono-tabular font-semibold text-slate-600">
                    Sri Eshwar R&amp;D Workflow
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {activeProfile.scopeSummary}
                </div>
              </div>
            </div>

            {/* ★ Login Type Segmented Switcher */}
            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-xl p-1 shrink-0">
              <span className="hidden xl:inline-flex items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                Login:
              </span>
              {[1, 2, 3, 4].map((lvl) => {
                const prof = LOGIN_PROFILES[lvl];
                const isCurrent = activeUser.level === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => switchLoginLevel(lvl)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-white text-[#2563EB] shadow-xs ring-1 ring-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {prof.shortTag}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Compact Single-Line Role Summary & Demo Bar (Collapsible Permissions Matrix) */}
        <div className="bg-slate-50/90 border-b border-slate-200">
          <div className="w-full px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StarBadge label={`★ ${activeProfile.loginType}`} />
              <span className="font-semibold text-slate-800">{activeUser.name}</span>
              <button
                type="button"
                onClick={() => setShowPermissionsStrip((v) => !v)}
                className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50 cursor-pointer"
              >
                {showPermissionsStrip ? 'Hide Role Actions ▴' : 'View Role Actions ▾'}
              </button>
              {pendingTodayAlert && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(DEMO_TODAY);
                    setActiveTab('daily-workflow');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold hover:bg-amber-100 cursor-pointer"
                  title="Personal SLA Reminder: Submit today's work map before 17:30 EOD"
                >
                  <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                  <span>EOD SLA Nudge · Today&apos;s Report in Draft (Due 17:30)</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-0.5">
                ★ Demo:
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveUserId('l2-dean');
                  setActiveTab('hierarchy');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] text-slate-700 font-medium cursor-pointer transition-colors"
              >
                <Play className="w-2.5 h-2.5 text-[#2563EB]" /> 1. Hierarchy
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveUserId('l3-camt-head');
                  setActiveTab('tasks');
                  setShowDelegateModal(true);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] text-slate-700 font-medium cursor-pointer transition-colors"
              >
                <Play className="w-2.5 h-2.5 text-[#2563EB]" /> 2. Cascade Task
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveUserId('l4-tamil');
                  setSelectedDate('2026-11-20');
                  setActiveTab('daily-workflow');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] text-slate-700 font-medium cursor-pointer transition-colors"
              >
                <Play className="w-2.5 h-2.5 text-[#2563EB]" /> 3. Daily Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveUserId('l3-camt-head');
                  setInspectedPersonId('l4-divya');
                  setSelectedDate('2026-12-03');
                  setActiveTab('daily-workflow');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] text-slate-700 font-medium cursor-pointer transition-colors"
              >
                <Play className="w-2.5 h-2.5 text-[#2563EB]" /> 4. L3 Approve
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveUserId('l3-camt-head');
                  setActiveTab('teams');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] text-slate-700 font-medium cursor-pointer transition-colors"
              >
                <Play className="w-2.5 h-2.5 text-[#2563EB]" /> 5. Teams &amp; Chat
              </button>
            </div>
          </div>

          {showPermissionsStrip && (
            <div className="w-full px-4 sm:px-6 lg:px-8 pb-2.5 pt-1 border-t border-slate-200/70 flex flex-wrap items-center gap-2 text-[11px]">
              {activeProfile.allowedActions.map((act, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium"
                >
                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                  {act}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600">
                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                {activeProfile.restrictedNote}
              </span>
            </div>
          )}
        </div>

        {/* Main Content Canvas */}
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'overview' && (
          <DashboardView
            activeUser={activeUser}
            hierarchy={hierarchy}
            tasks={tasks}
            dailyLogs={dailyLogs}
            onNavigate={setActiveTab}
            onInspectTask={setInspectedTask}
            onOpenDelegateModal={() => setShowDelegateModal(true)}
          />
        )}

        {activeTab === 'hierarchy' && (
          <HierarchyFlowView
            activeUser={activeUser}
            hierarchy={hierarchy}
            tasks={tasks}
            dailyLogs={dailyLogs}
            onSelectUser={(id) => {
              setActiveUserId(id);
              const u = hierarchy.find((h) => h.id === id);
              if (u?.level === 4) setInspectedPersonId(u.id);
              const allowedIds = (LOGIN_PROFILES[u?.level] || LOGIN_PROFILES[4]).tabs.map((t) => t.id);
              if (!allowedIds.includes(activeTab)) {
                setActiveTab('overview');
              }
              notify(`Switched to ${LOGIN_PROFILES[u?.level]?.loginType}: ${u?.name}`);
            }}
            onOpenDelegateModal={() => setShowDelegateModal(true)}
            onInspectTask={setInspectedTask}
            onReviewDailyReport={handleReviewDailyReport}
            onResolveBlocker={handleResolveBlocker}
            onRebalanceTask={handleRebalanceTask}
          />
        )}

        {activeTab === 'teams' && (
          <TeamsWorkspaceView
            activeUser={activeUser}
            hierarchy={hierarchy}
            tasks={tasks}
            teams={teams}
            directChats={directChats}
            onSwitchUser={(uid) => {
              setActiveUserId(uid);
              const u = hierarchy.find((h) => h.id === uid);
              if (u?.level === 4) setInspectedPersonId(u.id);
              notify(`Chatting as ${u?.name} (L${u?.level})`);
            }}
            onCreateTeam={handleCreateTeam}
            onSendTeamMessage={handleSendTeamMessage}
            onReplyTeamMessage={handleReplyTeamMessage}
            onToggleReaction={handleToggleReaction}
            onPinTeamMessage={handlePinTeamMessage}
            onDeleteTeamMessage={handleDeleteTeamMessage}
            onCreateChannel={handleCreateChannel}
            onCreateTeamMeeting={handleCreateTeamMeeting}
            onJoinTeamMeeting={handleJoinTeamMeeting}
            onEndTeamMeeting={handleEndTeamMeeting}
            onSubmitMeetingReport={handleSubmitMeetingReport}
            onStartDirectChat={handleStartOrSelectDirectChat}
            onSendDirectMessage={handleSendDirectMessage}
            onInspectTask={setInspectedTask}
          />
        )}

        {activeTab === 'daily-workflow' && (
          <DailyWorkflowView
            activeUser={activeUser}
            hierarchy={hierarchy}
            tasks={tasks}
            dailyLogs={dailyLogs}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            inspectedPersonId={inspectedPersonId}
            setInspectedPersonId={setInspectedPersonId}
            onAddWorkEntry={handleAddWorkEntry}
            onClonePreviousMap={handleClonePreviousDayMap}
            onSubmitDailyReport={handleSubmitDailyReport}
            onReviewDailyReport={handleReviewDailyReport}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksView
            activeUser={activeUser}
            hierarchy={hierarchy}
            tasks={tasks}
            onInspectTask={setInspectedTask}
            onOpenDelegateModal={() => setShowDelegateModal(true)}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            activeUser={activeUser}
            tasks={tasks}
            dailyLogs={dailyLogs}
            onOpenDay={(iso) => {
              setSelectedDate(iso);
              setActiveTab('daily-workflow');
            }}
          />
        )}

        {activeTab === 'daily-reports' && (
          <DailyReportsView
            activeUser={activeUser}
            hierarchy={hierarchy}
            tasks={tasks}
            dailyLogs={dailyLogs}
            onViewDay={(personId, dateIso) => {
              setInspectedPersonId(personId);
              setSelectedDate(dateIso);
              setActiveTab('daily-workflow');
            }}
            onReviewDailyReport={handleReviewDailyReport}
            onSubmitSectionReport={handleSubmitSectionDailyReport}
          />
        )}

        {activeTab === 'publications' && (
          <PublicationsView
            publicationPlan={publicationPlan}
            onAddPublication={handleAddPublication}
          />
        )}

        {activeTab === 'performance' && (
          <PerformanceView
            hierarchy={hierarchy}
            tasks={tasks}
            dailyLogs={dailyLogs}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-3 px-4 sm:px-6 lg:px-8 text-[11px] text-slate-500">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>StrataFlow</strong> · Independent Workflow &amp; Hierarchical Workload Prototype (Decoupled from Staff HRMS)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
            <span>Star badges denote added capabilities beyond the reference screenshots</span>
          </span>
        </div>
      </footer>
      </div>

      {/* ★ Task Lineage & Stage Output Drawer */}
      <TaskLineageDrawer
        task={inspectedTask ? tasks.find((t) => t.id === inspectedTask.id) || inspectedTask : null}
        hierarchy={hierarchy}
        onClose={() => setInspectedTask(null)}
        onOpenDailyWorkflow={() => {
          setSelectedDate(DEMO_TODAY);
          setActiveTab('daily-workflow');
        }}
      />

      {/* ★ Cascade Task Modal */}
      {showDelegateModal && (
        <DelegateTaskModal
          activeUser={activeUser}
          hierarchy={hierarchy}
          tasks={tasks}
          onClose={() => setShowDelegateModal(false)}
          onCreateTask={handleCreateTask}
        />
      )}

      {/* ★ Added Innovations Legend Drawer */}
      {showInnovationsDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35"
          onClick={() => setShowInnovationsDrawer(false)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">★ Value-Added Features Guide</h2>
                  <p className="text-[11px] text-slate-500">
                    Distinguishing new capabilities from reference screens
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInnovationsDrawer(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {ADDED_INNOVATIONS.map((item, i) => (
                <div key={item.id} className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#121619]">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600 shrink-0" />
                      {i + 1}. {item.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(item.tab);
                      setShowInnovationsDrawer(false);
                    }}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Open in workspace →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Feedback Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-slate-900 text-white px-4 py-3 shadow-xl border border-blue-400/30 flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
