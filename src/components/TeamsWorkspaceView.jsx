import React, { useRef, useState } from 'react';
import {
  AtSign,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crown,
  FileText,
  FolderKanban,
  Hash,
  Info,
  Lock,
  MessageSquare,
  Paperclip,
  PhoneCall,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Trash2,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { StarBadge, StatusPill } from './SharedUI';
import JitsiMeetingEmbed from './JitsiMeetingEmbed';
import { SAMPLE_CHAT_FILES, WORKFLOW_STAGES, getCapacityTone } from '../data/workflowData';

function getMemberLoadPct(person, tasks) {
  const openTasks = tasks.filter((t) => t.assigneeId === person.id && t.status !== 'Accepted');
  const openHrs = openTasks.reduce(
    (s, t) => s + Math.round((t.estimatedHours || 8) * (1 - t.progress / 100)),
    0
  );
  const committed = Math.min(44, Math.round(person.baseHoursCommitted * 0.55 + openHrs));
  return Math.round((committed / person.weeklyCapacityHours) * 100);
}

const MESSAGE_TAGS = [
  { id: 'Discussion', label: 'Message', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  { id: 'Stage Handoff', label: 'Stage Handoff', badge: 'bg-blue-50 text-[#1D4ED8] border-blue-200' },
  { id: 'Blocker Alert', label: 'Blocker Alert', badge: 'bg-red-50 text-red-700 border-red-200' },
  { id: 'Deliverable', label: 'Deliverable', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { id: 'Assignment', label: 'Assignment', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
];

const QUICK_EMOJIS = ['👍', '✅', '👀', '🚀', '⚠️', '👏'];

export function TeamsWorkspaceView({
  activeUser,
  hierarchy,
  tasks,
  teams,
  directChats,
  onSwitchUser,
  onCreateTeam,
  onSendTeamMessage,
  onReplyTeamMessage,
  onToggleReaction,
  onPinTeamMessage,
  onDeleteTeamMessage,
  onCreateChannel,
  onCreateTeamMeeting,
  onJoinTeamMeeting,
  onEndTeamMeeting,
  onSubmitMeetingReport,
  onStartDirectChat,
  onSendDirectMessage,
  onInspectTask,
}) {
  const peopleById = Object.fromEntries(hierarchy.map((p) => [p.id, p]));
  const canCreateTeam = activeUser.level === 2 || activeUser.level === 3;

  const visibleTeams = teams.filter((team) => {
    if (activeUser.level <= 2) return true;
    if (activeUser.level === 3) {
      return (
        team.centre === activeUser.centre ||
        team.createdById === activeUser.id ||
        team.members.some((m) => peopleById[m.userId]?.centre === activeUser.centre)
      );
    }
    return team.members.some((m) => m.userId === activeUser.id);
  });

  const visibleDms = directChats.filter((dm) => dm.participants.includes(activeUser.id));

  // Top-level MS Teams App Rail: 'chat' (Channels & DMs) | 'calls' (Live Meetings & Calls)
  const [workspaceArea, setWorkspaceArea] = useState('chat');
  const [chatMode, setChatMode] = useState('channel');
  const [selectedTeamId, setSelectedTeamId] = useState(visibleTeams[0]?.id || teams[0]?.id || '');
  const [selectedChannel, setSelectedChannel] = useState('General');
  const [selectedDmId, setSelectedDmId] = useState(visibleDms[0]?.id || directChats[0]?.id || '');
  const [channelTab, setChannelTab] = useState('posts'); // 'posts' | 'tasks' | 'members'
  const [activeMeetingId, setActiveMeetingId] = useState(null);
  const [showSideChat, setShowSideChat] = useState(false);
  const [showCreateMeetingModal, setShowCreateMeetingModal] = useState(false);
  const [reportTargetMeeting, setReportTargetMeeting] = useState(null);
  const fullscreenMeetingRef = useRef(null);

  const [railQuery, setRailQuery] = useState('');
  const [msgSearch, setMsgSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [showInfoPane, setShowInfoPane] = useState(false);
  const [creatingChannelForTeam, setCreatingChannelForTeam] = useState(null);
  const [newChannelName, setNewChannelName] = useState('');

  const [expandedTeams, setExpandedTeams] = useState(() =>
    Object.fromEntries(teams.map((t) => [t.id, true]))
  );
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showNewDmMenu, setShowNewDmMenu] = useState(false);

  // Composer state
  const [subject, setSubject] = useState('');
  const [showSubject, setShowSubject] = useState(false);
  const [msgText, setMsgText] = useState('');
  const [msgTag, setMsgTag] = useState('Discussion');
  const [attachedTaskId, setAttachedTaskId] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [showFileMenu, setShowFileMenu] = useState(false);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);

  // Inline thread reply state
  const [replyOpenId, setReplyOpenId] = useState(null);
  const [replyText, setReplyText] = useState('');

  const selectedTeam =
    visibleTeams.find((t) => t.id === selectedTeamId) || visibleTeams[0] || null;
  const teamChannels = selectedTeam?.channels || ['General', 'Stage Handoffs', 'Blockers & Approvals'];
  const activeChannel = teamChannels.includes(selectedChannel) ? selectedChannel : 'General';
  const teamMeetings = selectedTeam?.meetings || [];
  const totalLiveCallsCount = visibleTeams.reduce(
    (sum, t) => sum + (t.meetings || []).filter((m) => m.status === 'Live').length,
    0
  );
  const activeMeeting =
    workspaceArea === 'calls' && selectedTeam
      ? teamMeetings.find((m) => m.id === activeMeetingId && m.status !== 'Ended') || null
      : null;

  const handleJoinMeeting = (meeting, teamOverride) => {
    const targetTeam = teamOverride || selectedTeam;
    if (!targetTeam || !meeting) return;
    setSelectedTeamId(targetTeam.id);
    onJoinTeamMeeting?.(targetTeam.id, meeting.id, activeUser.id);
    setActiveMeetingId(meeting.id);
    setWorkspaceArea('calls');
  };

  const handleInstantMeetNow = (teamOverride) => {
    const targetTeam = teamOverride || selectedTeam;
    if (!targetTeam || !onCreateTeamMeeting) return;
    const created = onCreateTeamMeeting(targetTeam.id, {
      title: `${targetTeam.name} — Live Call`,
      agenda: 'Instant live team call & collaboration session.',
      startNow: true,
    });
    if (created) {
      setSelectedTeamId(targetTeam.id);
      setActiveMeetingId(created.id);
      setWorkspaceArea('calls');
    }
  };

  const selectedDm = visibleDms.find((d) => d.id === selectedDmId) || visibleDms[0] || null;
  const dmPeerId = selectedDm?.participants.find((id) => id !== activeUser.id);
  const dmPeer = dmPeerId ? peopleById[dmPeerId] : null;

  const filteredTeams = visibleTeams.filter(
    (t) =>
      !railQuery.trim() ||
      t.name.toLowerCase().includes(railQuery.toLowerCase()) ||
      t.centre.toLowerCase().includes(railQuery.toLowerCase())
  );

  const rawChannelMessages = (selectedTeam?.messages || []).filter(
    (m) => (m.channel || 'General') === activeChannel
  );
  const channelMessages = msgSearch.trim()
    ? rawChannelMessages.filter(
        (m) =>
          m.text.toLowerCase().includes(msgSearch.toLowerCase()) ||
          (m.subject || '').toLowerCase().includes(msgSearch.toLowerCase()) ||
          (peopleById[m.senderId]?.name || '').toLowerCase().includes(msgSearch.toLowerCase())
      )
    : rawChannelMessages;

  const pinnedMessages = rawChannelMessages.filter((m) => m.pinned);

  const rawDmMessages = selectedDm?.messages || [];
  const dmMessages = msgSearch.trim()
    ? rawDmMessages.filter((m) => m.text.toLowerCase().includes(msgSearch.toLowerCase()))
    : rawDmMessages;

  const isMemberOrSupervisor =
    selectedTeam &&
    (activeUser.level === 2 ||
      activeUser.level === 3 ||
      selectedTeam.members.some((m) => m.userId === activeUser.id));
  const canPost =
    chatMode === 'dm'
      ? Boolean(selectedDm)
      : selectedTeam && activeUser.level !== 1 && isMemberOrSupervisor;

  const handleSend = (e) => {
    if (e) e.preventDefault();
    if (!msgText.trim() || !canPost) return;
    if (chatMode === 'dm' && selectedDm) {
      onSendDirectMessage(selectedDm.id, {
        senderId: activeUser.id,
        text: msgText.trim(),
        attachment: attachedFile,
      });
    } else if (selectedTeam) {
      onSendTeamMessage(selectedTeam.id, {
        channel: activeChannel,
        senderId: activeUser.id,
        subject: subject.trim(),
        tag: msgTag,
        attachedTaskId: attachedTaskId || null,
        attachment: attachedFile,
        text: msgText.trim(),
      });
    }
    setSubject('');
    setShowSubject(false);
    setMsgText('');
    setAttachedTaskId('');
    setAttachedFile(null);
    setShowMentionMenu(false);
    setShowFileMenu(false);
    setShowEmojiMenu(false);
  };

  const handleReplySubmit = (e, messageId) => {
    e.preventDefault();
    if (!selectedTeam || !replyText.trim() || !canPost) return;
    onReplyTeamMessage(selectedTeam.id, messageId, {
      senderId: activeUser.id,
      text: replyText.trim(),
    });
    setReplyText('');
    setReplyOpenId(null);
  };

  const insertMention = (person) => {
    setMsgText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${person.name} `);
    setShowMentionMenu(false);
  };

  const renderMessageText = (text) => {
    // Highlight @Name mentions and #hashtags cleanly
    const parts = text.split(/(@(?:Dr\.|Mr\.|Ms\.)\s[A-Za-z.\s]+?(?=\s|$|,|\.)|#[A-Za-z0-9_-]+)/g);
    return parts.map((part, i) =>
      part.startsWith('@') ? (
        <span key={i} className="font-semibold text-[#2563EB] bg-blue-50 px-1 rounded">
          {part}
        </span>
      ) : part.startsWith('#') ? (
        <span key={i} className="font-semibold text-indigo-700 bg-indigo-50 px-1 rounded">
          {part}
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  const handleCreateNewChannelSubmit = (e, teamId) => {
    e.preventDefault();
    const created = onCreateChannel(teamId, newChannelName);
    if (created) {
      setSelectedTeamId(teamId);
      setSelectedChannel(created);
      setChatMode('channel');
      setChannelTab('posts');
      setExpandedTeams((prev) => ({ ...prev, [teamId]: true }));
    }
    setNewChannelName('');
    setCreatingChannelForTeam(null);
  };

  return (
    <div className="space-y-2.5">
      {/* Microsoft Teams-Style Full-Height Workspace */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.05)] overflow-hidden flex flex-col lg:flex-row h-[calc(100vh-10.5rem)] min-h-[620px]">
        {/* UNIFIED CLEAN LIGHT SIDEBAR WITH SEGMENTED SWITCHER (Chat & Teams | Live Calls) */}
        <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/80 flex flex-col shrink-0 max-h-72 lg:max-h-none">
          {/* Clean Segmented Mode Switcher */}
          <div className="px-3 pt-3 pb-2 bg-white border-b border-slate-200 space-y-2.5">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceArea('chat');
                  setActiveMeetingId(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  workspaceArea === 'chat'
                    ? 'bg-white text-[#2563EB] shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Chat</span>
              </button>

              <button
                type="button"
                onClick={() => setWorkspaceArea('calls')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  workspaceArea === 'calls'
                    ? 'bg-white text-[#2563EB] shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span>Live Calls</span>
                {totalLiveCallsCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-mono-tabular font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {totalLiveCallsCount}
                  </span>
                )}
              </button>
            </div>

            {workspaceArea === 'chat' ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Teams &amp; Chat
                    </span>
                    <StarBadge compact label="★ MS Teams" />
                  </div>
                  {canCreateTeam && (
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#2563EB] text-white text-[11px] font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                      title="Create Work Team"
                    >
                      <Plus className="w-3 h-3" /> Team
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={railQuery}
                    onChange={(e) => setRailQuery(e.target.value)}
                    placeholder="Search teams or chats..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Team Call Rooms
                  </span>
                </div>
                {selectedTeam && isMemberOrSupervisor && activeUser.level !== 1 && (
                  <button
                    type="button"
                    onClick={() => setShowCreateMeetingModal(true)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#2563EB] text-white text-[11px] font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Meeting
                  </button>
                )}
              </div>
            )}
          </div>

          {workspaceArea === 'chat' ? (
          <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
            {/* DIRECT MESSAGES (1:1 Chat) */}
            <div className="space-y-1">
              <div className="px-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Direct Messages ({visibleDms.length})
                </span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowNewDmMenu((v) => !v)}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> Chat
                  </button>
                  {showNewDmMenu && (
                    <div className="absolute right-0 mt-1 w-56 rounded-xl bg-white border border-slate-200 shadow-xl z-30 p-1.5 space-y-0.5">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                        Start 1:1 Chat With
                      </div>
                      {hierarchy
                        .filter((h) => h.id !== activeUser.id)
                        .map((person) => (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => {
                              const dmId = onStartDirectChat(person.id);
                              setSelectedDmId(dmId);
                              setChatMode('dm');
                              setShowNewDmMenu(false);
                            }}
                            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-xs cursor-pointer"
                          >
                            <span className="font-medium text-slate-800 truncate">{person.name}</span>
                            <span className="text-[10px] font-mono-tabular text-slate-400">L{person.level}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {visibleDms.length === 0 ? (
                <div className="px-2 py-1.5 text-[11px] text-slate-400">
                  Click + Chat to message any colleague
                </div>
              ) : (
                visibleDms
                  .filter((dm) => {
                    const pid = dm.participants.find((id) => id !== activeUser.id);
                    const p = peopleById[pid];
                    return (
                      !railQuery.trim() ||
                      (p?.name || '').toLowerCase().includes(railQuery.toLowerCase())
                    );
                  })
                  .map((dm) => {
                    const pid = dm.participants.find((id) => id !== activeUser.id);
                    const peer = peopleById[pid];
                    if (!peer) return null;
                    const isSel = chatMode === 'dm' && selectedDm?.id === dm.id;
                    return (
                      <button
                        key={dm.id}
                        type="button"
                        onClick={() => {
                          setSelectedDmId(dm.id);
                          setChatMode('dm');
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-blue-50 text-[#1D4ED8] border-l-2 border-[#2563EB]'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="relative shrink-0">
                            <div className="w-6 h-6 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center">
                              {peer.initials}
                            </div>
                            <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white absolute -bottom-0.5 -right-0.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{peer.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">
                              L{peer.level} · {peer.centre}
                            </div>
                          </div>
                        </div>
                        {dm.messages.length > 0 && (
                          <span className="text-[10px] font-mono-tabular text-slate-400">
                            {dm.messages.length}
                          </span>
                        )}
                      </button>
                    );
                  })
              )}
            </div>

            {/* TEAMS & CHANNELS */}
            <div className="space-y-1">
              <div className="px-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Work Teams ({filteredTeams.length})
                </span>
                {!canCreateTeam && (
                  <Lock className="w-3 h-3 text-slate-400" title="L2/L3 create teams" />
                )}
              </div>

              {filteredTeams.map((team) => {
                const isOpen = expandedTeams[team.id] ?? true;
                const isTeamSel = chatMode === 'channel' && selectedTeam?.id === team.id;
                const channels = team.channels || ['General', 'Stage Handoffs', 'Blockers & Approvals'];
                return (
                  <div key={team.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedTeams((prev) => ({ ...prev, [team.id]: !isOpen }));
                        setSelectedTeamId(team.id);
                        setChatMode('channel');
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                        isTeamSel ? 'bg-slate-200/70 text-slate-900' : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <div className="w-5 h-5 rounded bg-[#2563EB] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                          {team.name
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')}
                        </div>
                        <span className="text-xs font-bold truncate">{team.name}</span>
                      </div>
                      <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                        {team.centre}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="pl-6 space-y-0.5">
                        {channels.map((ch) => {
                          const isChActive = isTeamSel && activeChannel === ch;
                          const count = (team.messages || []).filter(
                            (m) => (m.channel || 'General') === ch
                          ).length;
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                setSelectedTeamId(team.id);
                                setSelectedChannel(ch);
                                setChatMode('channel');
                                setChannelTab('posts');
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                                isChActive
                                  ? 'bg-blue-50 text-[#1D4ED8] font-semibold border-l-2 border-[#2563EB]'
                                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <Hash className="w-3 h-3 shrink-0 opacity-70" />
                                <span className="truncate">{ch}</span>
                              </span>
                              {count > 0 && (
                                <span className="text-[10px] font-mono-tabular text-slate-400">{count}</span>
                              )}
                            </button>
                          );
                        })}

                        {/* ★ Create New # Hashtag / Channel */}
                        {creatingChannelForTeam === team.id ? (
                          <form
                            onSubmit={(e) => handleCreateNewChannelSubmit(e, team.id)}
                            className="flex items-center gap-1 pt-1"
                          >
                            <div className="relative flex-1">
                              <Hash className="w-3 h-3 text-[#2563EB] absolute left-2 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                autoFocus
                                value={newChannelName}
                                onChange={(e) => setNewChannelName(e.target.value)}
                                placeholder="new-hashtag"
                                className="w-full pl-6 pr-2 py-1 rounded border border-[#2563EB] bg-white text-[11px] focus:outline-none"
                              />
                            </div>
                            <button
                              type="submit"
                              className="px-2 py-1 rounded bg-[#2563EB] text-white text-[10px] font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                            >
                              Add
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCreatingChannelForTeam(null);
                                setNewChannelName('');
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </form>
                        ) : (
                          activeUser.level !== 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setCreatingChannelForTeam(team.id);
                                setNewChannelName('');
                              }}
                              className="w-full flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50/70 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add # channel</span>
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          ) : (
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Select Team ({visibleTeams.length})
            </div>
            {visibleTeams.map((team) => {
              const tMeetings = team.meetings || [];
              const tLive = tMeetings.filter((m) => m.status === 'Live');
              const isSelected = selectedTeam?.id === team.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => {
                    setSelectedTeamId(team.id);
                    if (activeMeeting && !tMeetings.some((m) => m.id === activeMeeting.id)) {
                      setActiveMeetingId(null);
                    }
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    isSelected
                      ? 'bg-white border-[#2563EB] ring-1 ring-[#2563EB]/20 shadow-2xs'
                      : 'bg-white/70 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{team.name}</span>
                    {tLive.length > 0 ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold uppercase shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                        Live
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                        {tMeetings.length}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center justify-between">
                    <span>{team.centre}</span>
                    <span>{team.members.length} members</span>
                  </div>
                </button>
              );
            })}
          </div>
          )}
        </aside>

        {/* CENTER STAGE: Separate Chat Workspace OR Dedicated Live Calls Lobby */}
        {workspaceArea === 'calls' ? (
          <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
            {selectedTeam ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Calls Header */}
                <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Video className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {selectedTeam.name} — Live Calls &amp; Meetings
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {selectedTeam.members.length} team members · Embedded Jitsi rooms inside the website
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50/70 border border-blue-200 text-xs">
                      <UserCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      <span className="text-[11px] font-semibold text-slate-600 hidden sm:inline">Call as:</span>
                      <select
                        value={activeUser.id}
                        onChange={(e) => onSwitchUser(e.target.value)}
                        aria-label="Switch active login inside calls"
                        className="bg-transparent text-xs font-bold text-[#1D4ED8] focus:outline-none cursor-pointer max-w-[165px]"
                      >
                        {hierarchy.map((h) => (
                          <option key={h.id} value={h.id}>
                            L{h.level} · {h.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {isMemberOrSupervisor && activeUser.level !== 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInstantMeetNow(selectedTeam)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Meet Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCreateMeetingModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create Team Meeting</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Live & Scheduled Meetings Lobby */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {teamMeetings.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                        <Video className="w-6 h-6" />
                      </div>
                      <div className="text-sm font-bold text-slate-900">
                        No live or scheduled calls for {selectedTeam.name}
                      </div>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Start an instant live call or schedule a team meeting. All audio, video, and screen sharing stay inside this window via Jitsi.
                      </p>
                      {isMemberOrSupervisor && activeUser.level !== 1 && (
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleInstantMeetNow(selectedTeam)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            Meet Now
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCreateMeetingModal(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Schedule Meeting
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {teamMeetings.map((mtg) => {
                        const host = peopleById[mtg.createdById];
                        const isLive = mtg.status === 'Live';
                        const isEnded = mtg.status === 'Ended';
                        const reports = mtg.reports || [];
                        return (
                          <div
                            key={mtg.id}
                            className={`rounded-xl bg-white border p-4 space-y-3 ${
                              isLive ? 'border-emerald-300 ring-1 ring-emerald-200 shadow-xs' : 'border-slate-200'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="space-y-1.5 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                      isLive
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : isEnded
                                          ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                          : 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
                                    }`}
                                  >
                                    {isLive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />}
                                    {isLive ? 'Live Call' : mtg.status}
                                  </span>
                                  <span className="text-sm font-bold text-slate-900">{mtg.title}</span>
                                </div>
                                <p className="text-xs text-slate-600">{mtg.agenda}</p>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3 h-3" /> {mtg.scheduledFor}
                                  </span>
                                  <span>Host: <strong className="text-slate-700">{host?.name}</strong></span>
                                  <span className="font-mono-tabular">Room: {mtg.roomName}</span>
                                  <span className="font-mono-tabular">{mtg.attendees?.length || 1} participant(s)</span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {!isEnded && (
                                  <button
                                    type="button"
                                    onClick={() => handleJoinMeeting(mtg, selectedTeam)}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer ${
                                      isLive ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                                    }`}
                                  >
                                    <Video className="w-3.5 h-3.5" />
                                    {isLive ? 'Join Fullscreen Call' : 'Start Fullscreen Call'}
                                  </button>
                                )}
                                {isMemberOrSupervisor && activeUser.level !== 1 && (
                                  <button
                                    type="button"
                                    onClick={() => setReportTargetMeeting(mtg)}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                                    <span>Submit Report</span>
                                  </button>
                                )}
                                {!isEnded && (activeUser.level <= 3 || mtg.createdById === activeUser.id) && (
                                  <button
                                    type="button"
                                    onClick={() => onEndTeamMeeting?.(selectedTeam.id, mtg.id)}
                                    className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  >
                                    End Call
                                  </button>
                                )}
                              </div>
                            </div>

                            {reports.length > 0 && (
                              <div className="pt-3 border-t border-slate-100 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Submitted Section / Session Reports ({reports.length})
                                </div>
                                <div className="space-y-2">
                                  {reports.map((rep) => {
                                    const author = peopleById[rep.authorId];
                                    return (
                                      <div
                                        key={rep.id}
                                        className="rounded-lg bg-[#F8FAFC] border border-slate-200 px-3 py-2.5 text-xs space-y-1"
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex items-center gap-2">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                            <span className="font-bold text-slate-900">{rep.sectionLabel}</span>
                                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1D4ED8] text-[10px] font-semibold">
                                              {rep.stage}
                                            </span>
                                            <span className="font-mono-tabular text-[10px] text-slate-500">
                                              {rep.hours}h
                                            </span>
                                          </div>
                                          <span className="text-[10px] text-slate-500 font-mono-tabular">
                                            {author?.name} · {rep.time}
                                          </span>
                                        </div>
                                        <p className="text-slate-700">{rep.summary}</p>
                                        {rep.actionItems && (
                                          <p className="text-[11px] text-slate-500">
                                            <strong>Action Items:</strong> {rep.actionItems}
                                          </p>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
        <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
          {/* Chat Header */}
          <div className="bg-white border-b border-slate-200 px-5 pt-3 pb-2.5 flex flex-col gap-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Active Channel or DM Identity */}
              {chatMode === 'dm' && dmPeer ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-8 h-8 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center">
                      {dmPeer.initials}
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute -bottom-0.5 -right-0.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">{dmPeer.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono-tabular font-semibold">
                        L{dmPeer.level} · {dmPeer.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium">
                      Online · Direct Hierarchy Chat
                    </div>
                  </div>
                </div>
              ) : selectedTeam ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    <Hash className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">{activeChannel}</span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-semibold text-slate-600 truncate">{selectedTeam.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {selectedTeam.members.length} members · Created by {peopleById[selectedTeam.createdById]?.name}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Chat Header Controls: Quick Login Switch + Search + Clear Chat + Squad Info */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* ★ Quick Multi-Login Switcher right inside Chat */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50/70 border border-blue-200 text-xs">
                  <UserCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <span className="text-[11px] font-semibold text-slate-600 hidden sm:inline">Chat as:</span>
                  <select
                    value={activeUser.id}
                    onChange={(e) => onSwitchUser(e.target.value)}
                    aria-label="Switch active login inside chat"
                    className="bg-transparent text-xs font-bold text-[#1D4ED8] focus:outline-none cursor-pointer max-w-[165px]"
                  >
                    {hierarchy.map((h) => (
                      <option key={h.id} value={h.id}>
                        L{h.level} · {h.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Search Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setShowSearchBar((v) => !v);
                    setMsgSearch('');
                  }}
                  className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                    showSearchBar
                      ? 'bg-blue-50 border-blue-200 text-[#2563EB]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                  title="Search messages in this chat"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>

                {/* Add # Hashtag Channel shortcut in Header */}
                {chatMode === 'channel' && selectedTeam && activeUser.level !== 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedTeams((prev) => ({ ...prev, [selectedTeam.id]: true }));
                      setCreatingChannelForTeam(selectedTeam.id);
                      setNewChannelName('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB] hover:text-[#2563EB] text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                    title="Create a new # hashtag channel in this team"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#2563EB]" />
                    <Hash className="w-3 h-3 text-[#2563EB] -ml-0.5" />
                    <span className="hidden md:inline">New Channel</span>
                  </button>
                )}

                {chatMode === 'channel' && selectedTeam && (
                  <button
                    type="button"
                    onClick={() => setShowInfoPane((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      showInfoPane
                        ? 'bg-blue-50 border-blue-200 text-[#1D4ED8]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Squad Info</span>
                  </button>
                )}
              </div>
            </div>

            {/* Optional Search Input Row */}
            {showSearchBar && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={msgSearch}
                  onChange={(e) => setMsgSearch(e.target.value)}
                  placeholder="Search messages, subjects, or sender names..."
                  className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
                {msgSearch && (
                  <button
                    type="button"
                    onClick={() => setMsgSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Channel Tabs when in Team Channel Mode */}
            {chatMode === 'channel' && selectedTeam && (
              <div className="flex flex-wrap items-center gap-5 text-xs pt-0.5 -mb-2.5">
                {[
                  { id: 'posts', label: 'Chat & Posts', icon: MessageSquare },
                  {
                    id: 'tasks',
                    label: `Assigned Tasks (${selectedTeam.taskIds.length})`,
                    icon: FolderKanban,
                  },
                  {
                    id: 'members',
                    label: `Members & Roles (${selectedTeam.members.length})`,
                    icon: Users,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = channelTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChannelTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 pb-2.5 pt-1 border-b-2 font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2563EB] text-[#2563EB]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pinned Banner in Channel Mode */}
          {chatMode === 'channel' && channelTab === 'posts' && pinnedMessages.length > 0 && (
            <div className="bg-amber-50/80 border-b border-amber-200 px-5 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-950 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Pin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="font-semibold shrink-0">Pinned:</span>
                <span className="truncate">
                  {pinnedMessages[0].subject || pinnedMessages[0].text}
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-amber-700 shrink-0">
                {pinnedMessages.length} pinned
              </span>
            </div>
          )}

          {/* DIRECT MESSAGE STREAM */}
          {chatMode === 'dm' && selectedDm && (
            <>
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {dmMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      Direct chat with {dmPeer?.name}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      No messages here yet. Send a message or attach a file below to start communicating.
                    </p>
                  </div>
                ) : (
                  dmMessages.map((m) => {
                    const sender = peopleById[m.senderId];
                    const isMine = m.senderId === activeUser.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex items-end gap-2.5 ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isMine && (
                          <div className="w-7 h-7 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                            {sender?.initials}
                          </div>
                        )}
                        <div
                          className={`max-w-xl rounded-2xl px-4 py-2.5 space-y-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
                            isMine
                              ? 'bg-[#2563EB] text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4 text-[10px] opacity-80">
                            <span className="font-semibold">
                              {isMine ? 'You' : sender?.name} · L{sender?.level}
                            </span>
                            <span className="font-mono-tabular">{m.time}</span>
                          </div>
                          <p className="text-xs leading-relaxed">{m.text}</p>
                          {m.attachment && (
                            <div
                              className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
                                isMine ? 'bg-white/15 text-white' : 'bg-slate-50 border border-slate-200 text-slate-700'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span>{m.attachment.name}</span>
                              <span className="opacity-70">{m.attachment.size}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* TEAM CHANNEL POSTS FEED */}
          {chatMode === 'channel' && channelTab === 'posts' && selectedTeam && (
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {channelMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {msgSearch ? 'No matching messages' : `Channel #${activeChannel} is clear`}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    {msgSearch
                      ? 'Try clearing your search query.'
                      : 'Start communicating below — mention teammates with @, attach files, or link deliverables.'}
                  </p>
                </div>
              ) : (
                channelMessages.map((m) => {
                  const sender = peopleById[m.senderId];
                  const isMine = m.senderId === activeUser.id;
                  const tagMeta = MESSAGE_TAGS.find((t) => t.id === m.tag) || MESSAGE_TAGS[0];
                  const attachedTask = m.attachedTaskId
                    ? tasks.find((t) => t.id === m.attachedTaskId)
                    : null;
                  const replies = m.replies || [];
                  const reactions = m.reactions || {};

                  return (
                    <div
                      key={m.id}
                      className={`group rounded-xl border shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden transition-colors ${
                        isMine
                          ? 'bg-blue-50/40 border-blue-200/80'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="p-4 space-y-2">
                        {/* Header Row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                sender?.level === 2
                                  ? 'bg-slate-900 text-white'
                                  : sender?.level === 3
                                    ? 'bg-[#2563EB] text-white'
                                    : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {sender?.initials || 'U'}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="text-xs font-bold text-slate-900">
                                {sender?.name} {isMine ? '(You)' : ''}
                              </span>
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px] font-mono-tabular font-semibold">
                                L{sender?.level} · {sender?.centre}
                              </span>
                              <span
                                className={`px-2 py-0.2 rounded-full border text-[10px] font-semibold ${tagMeta.badge}`}
                              >
                                {tagMeta.label}
                              </span>
                              {m.pinned && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                                  <Pin className="w-3 h-3" /> Pinned
                                </span>
                              )}
                              <span className="text-[11px] font-mono-tabular text-slate-400">
                                {m.time}
                              </span>
                            </div>
                          </div>

                          {/* Hover / Quick Actions: React + Pin + Delete */}
                          <div className="flex items-center gap-1 shrink-0">
                            {['👍', '✅', '👀'].map((emoji) => {
                              const count = reactions[emoji] || 0;
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => onToggleReaction(selectedTeam.id, m.id, emoji)}
                                  className={`px-1.5 py-0.5 rounded-md border text-[11px] transition-colors cursor-pointer ${
                                    count > 0
                                      ? 'bg-blue-50 border-blue-200 text-[#1D4ED8] font-semibold'
                                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                                  }`}
                                >
                                  {emoji} {count > 0 ? count : ''}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => onPinTeamMessage(selectedTeam.id, m.id)}
                              className={`p-1 rounded-md border text-xs cursor-pointer ${
                                m.pinned
                                  ? 'bg-amber-50 border-amber-300 text-amber-700'
                                  : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                              }`}
                              title={m.pinned ? 'Unpin message' : 'Pin message'}
                            >
                              <Pin className="w-3 h-3" />
                            </button>
                            {(isMine || activeUser.level <= 3) && (
                              <button
                                type="button"
                                onClick={() => onDeleteTeamMessage(selectedTeam.id, m.id)}
                                className="p-1 rounded-md border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 cursor-pointer"
                                title="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {m.subject && (
                          <div className="text-sm font-bold text-slate-900 pl-10">{m.subject}</div>
                        )}

                        <p className="text-[13px] text-slate-700 leading-relaxed pl-10">
                          {renderMessageText(m.text)}
                        </p>

                        {/* File + Task Attachments */}
                        {(m.attachment || attachedTask) && (
                          <div className="pl-10 flex flex-wrap items-center gap-2 pt-0.5">
                            {m.attachment && (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                                <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                                <span className="font-semibold">{m.attachment.name}</span>
                                <span className="text-[11px] font-mono-tabular text-slate-400">
                                  {m.attachment.size}
                                </span>
                              </span>
                            )}
                            {attachedTask && (
                              <button
                                type="button"
                                onClick={() => onInspectTask(attachedTask)}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#2563EB] text-xs transition-colors cursor-pointer"
                              >
                                <Paperclip className="w-3.5 h-3.5 text-[#2563EB]" />
                                <span className="font-semibold text-slate-800">{attachedTask.title}</span>
                                <span className="text-[11px] font-mono-tabular text-slate-500">
                                  {attachedTask.progress}%
                                </span>
                                <StatusPill status={attachedTask.status} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Nested Thread Replies */}
                      {replies.length > 0 && (
                        <div className="bg-slate-50/80 border-t border-slate-100 px-4 py-2.5 pl-14 space-y-2">
                          {replies.map((rep) => {
                            const rSender = peopleById[rep.senderId];
                            return (
                              <div key={rep.id} className="flex items-start gap-2.5">
                                <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-800 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                  {rSender?.initials || 'U'}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-900">{rSender?.name}</span>
                                    <span className="text-[10px] font-mono-tabular text-slate-400">
                                      L{rSender?.level} · {rep.time}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-700 mt-0.5">{renderMessageText(rep.text)}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {canPost && (
                        <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-1.5 pl-14">
                          {replyOpenId === m.id ? (
                            <form
                              onSubmit={(e) => handleReplySubmit(e, m.id)}
                              className="flex items-center gap-2 py-0.5"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={`Reply as ${activeUser.name}...`}
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#2563EB]"
                              />
                              <button
                                type="submit"
                                className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                              >
                                Reply
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyOpenId(null);
                                  setReplyText('');
                                }}
                                className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setReplyOpenId(m.id);
                                setReplyText('');
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#2563EB] cursor-pointer"
                            >
                              <Reply className="w-3.5 h-3.5" />
                              <span>Reply</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ASSIGNED TASKS TAB */}
          {chatMode === 'channel' && channelTab === 'tasks' && selectedTeam && (
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Deliverables Assigned to {selectedTeam.name}
              </div>
              {selectedTeam.taskIds.map((tid) => {
                const t = tasks.find((x) => x.id === tid);
                if (!t) return null;
                const owner = peopleById[t.assigneeId];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onInspectTask(t)}
                    className="w-full text-left p-4 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] transition-colors flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900">{t.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{t.description}</div>
                      <div className="text-[11px] text-slate-500 mt-1.5">
                        Owner: <strong className="text-slate-700">{owner?.name}</strong> · Stage: {t.stage} · Due {t.dueDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-28">
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-[#2563EB]" style={{ width: `${t.progress}%` }} />
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500 text-right mt-1">
                          {t.progress}%
                        </div>
                      </div>
                      <StatusPill status={t.status} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* MEMBERS & ROLES TAB */}
          {chatMode === 'channel' && channelTab === 'members' && selectedTeam && (
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Squad Roster &amp; Workload Allocation
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {selectedTeam.members.map((m) => {
                  const person = peopleById[m.userId];
                  if (!person) return null;
                  const isLead = selectedTeam.leadId === person.id;
                  const loadPct = getMemberLoadPct(person, tasks);
                  const tone = getCapacityTone(loadPct);
                  return (
                    <div
                      key={person.id}
                      className="p-4 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {person.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900 truncate">{person.name}</span>
                            {isLead && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                                <Crown className="w-3 h-3" /> Lead
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{m.teamRole}</div>
                          <div className="text-[11px] text-slate-400">L{person.level} · {person.centre}</div>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full border text-xs font-mono-tabular font-semibold ${tone.badge}`}>
                        {loadPct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* COMPLETE COMPOSER (Channel Posts & Direct Messages) */}
          {(chatMode === 'dm' || channelTab === 'posts') && (
            canPost ? (
              <form
                onSubmit={handleSend}
                className="bg-white border-t border-slate-200 px-5 py-3 shrink-0"
              >
                <div className="rounded-xl border border-slate-300 bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-500/15 transition-all p-3 space-y-2 relative">
                  {/* Optional Subject Row (Channel mode) */}
                  {chatMode === 'channel' && showSubject && (
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Subject (e.g., Stage Handoff or Review Ready)"
                      className="w-full text-xs font-bold text-slate-900 placeholder:text-slate-400 border-b border-slate-100 pb-1.5 focus:outline-none"
                    />
                  )}

                  {/* Selected File Preview Pill */}
                  {attachedFile && (
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#1D4ED8]">
                      <FileText className="w-3.5 h-3.5" />
                      <span className="font-semibold">{attachedFile.name}</span>
                      <span className="text-[10px] opacity-75">{attachedFile.size}</span>
                      <button
                        type="button"
                        onClick={() => setAttachedFile(null)}
                        className="hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Message Input */}
                  <textarea
                    rows={2}
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={
                      chatMode === 'dm'
                        ? `Message ${dmPeer?.name || ''}... (Press Enter to send)`
                        : `Type a message in #${activeChannel}... (Press Enter to send, @ to mention)`
                    }
                    className="w-full text-xs text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none"
                  />

                  {/* Rich Composer Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-1.5 relative">
                      {/* @Mention Picker */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setShowMentionMenu((v) => !v);
                            setShowFileMenu(false);
                            setShowEmojiMenu(false);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          title="Mention a team member or supervisor"
                        >
                          <AtSign className="w-3 h-3 text-[#2563EB]" /> Mention
                        </button>
                        {showMentionMenu && (
                          <div className="absolute bottom-8 left-0 w-56 rounded-xl bg-white border border-slate-200 shadow-xl z-30 p-1.5 space-y-0.5 max-h-48 overflow-y-auto">
                            {hierarchy.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => insertMention(p)}
                                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-xs cursor-pointer"
                              >
                                <span className="font-medium text-slate-800 truncate">{p.name}</span>
                                <span className="text-[10px] font-mono-tabular text-slate-400">L{p.level}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Attach File Picker */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setShowFileMenu((v) => !v);
                            setShowMentionMenu(false);
                            setShowEmojiMenu(false);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          title="Attach deliverable file"
                        >
                          <Paperclip className="w-3 h-3 text-[#2563EB]" /> File
                        </button>
                        {showFileMenu && (
                          <div className="absolute bottom-8 left-0 w-64 rounded-xl bg-white border border-slate-200 shadow-xl z-30 p-1.5 space-y-0.5">
                            <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                              Attach Lab / CAD Document
                            </div>
                            {SAMPLE_CHAT_FILES.map((file) => (
                              <button
                                key={file.name}
                                type="button"
                                onClick={() => {
                                  setAttachedFile(file);
                                  setShowFileMenu(false);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-xs cursor-pointer"
                              >
                                <span className="truncate font-medium text-slate-800">{file.name}</span>
                                <span className="text-[10px] text-slate-400 shrink-0 ml-2">{file.size}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Quick Emoji Picker */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setShowEmojiMenu((v) => !v);
                            setShowMentionMenu(false);
                            setShowFileMenu(false);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          <Smile className="w-3 h-3 text-amber-500" /> Emoji
                        </button>
                        {showEmojiMenu && (
                          <div className="absolute bottom-8 left-0 rounded-xl bg-white border border-slate-200 shadow-xl z-30 p-1.5 flex items-center gap-1">
                            {QUICK_EMOJIS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => {
                                  setMsgText((prev) => `${prev}${em} `);
                                  setShowEmojiMenu(false);
                                }}
                                className="p-1.5 rounded-lg hover:bg-slate-100 text-sm cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {chatMode === 'channel' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowSubject((v) => !v)}
                            className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                              showSubject
                                ? 'bg-blue-50 border-blue-200 text-[#1D4ED8]'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            + Subject
                          </button>

                          <select
                            value={msgTag}
                            onChange={(e) => setMsgTag(e.target.value)}
                            aria-label="Message tag"
                            className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            <option value="Discussion">Tag: Message</option>
                            <option value="Stage Handoff">Tag: Stage Handoff</option>
                            <option value="Deliverable">Tag: Deliverable</option>
                            <option value="Blocker Alert">Tag: Blocker Alert</option>
                          </select>

                          <select
                            value={attachedTaskId}
                            onChange={(e) => setAttachedTaskId(e.target.value)}
                            aria-label="Attach task"
                            className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] text-slate-700 cursor-pointer max-w-[170px]"
                          >
                            <option value="">+ Link task</option>
                            {(selectedTeam?.taskIds || []).map((tid) => {
                              const t = tasks.find((x) => x.id === tid);
                              return t ? (
                                <option key={t.id} value={t.id}>
                                  {t.title}
                                </option>
                              ) : null;
                            })}
                          </select>
                        </>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={!msgText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="bg-white border-t border-slate-200 px-5 py-3 text-xs text-slate-500 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  Read-only L1 Principal oversight — switch to L2, L3, or L4 in "Chat as" above to post messages.
                </span>
              </div>
            )
          )}
        </div>
        )}

        {/* OPTIONAL RIGHT INFO DRAWER (Hidden by default so chat stays roomy) */}
        {workspaceArea === 'chat' && chatMode === 'channel' && selectedTeam && showInfoPane && (
          <aside className="hidden xl:flex w-72 border-l border-slate-200 bg-white flex-col overflow-y-auto shrink-0 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Squad Charter
              </span>
              <button
                type="button"
                onClick={() => setShowInfoPane(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{selectedTeam.name}</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{selectedTeam.objective}</p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Formed By</span>
              </div>
              <div className="text-slate-700 font-medium">{peopleById[selectedTeam.createdById]?.name}</div>
              <div className="text-[11px] text-slate-500">
                Level {peopleById[selectedTeam.createdById]?.level} · {selectedTeam.createdAt}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Members ({selectedTeam.members.length})
              </div>
              <div className="space-y-2">
                {selectedTeam.members.map((m) => {
                  const p = peopleById[m.userId];
                  if (!p) return null;
                  const loadPct = getMemberLoadPct(p, tasks);
                  const tone = getCapacityTone(loadPct);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate flex items-center gap-1">
                          <span>{p.name}</span>
                          {selectedTeam.leadId === p.id && <Crown className="w-3 h-3 text-amber-600 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{m.teamRole}</div>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-mono-tabular font-semibold shrink-0 ${tone.badge}`}>
                        {loadPct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Linked Tasks ({selectedTeam.taskIds.length})
              </div>
              <div className="space-y-1.5">
                {selectedTeam.taskIds.map((tid) => {
                  const t = tasks.find((x) => x.id === tid);
                  if (!t) return null;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onInspectTask(t)}
                      className="w-full text-left p-2 rounded-lg border border-slate-200 hover:border-[#2563EB] text-xs cursor-pointer transition-colors"
                    >
                      <div className="font-semibold text-slate-800 truncate">{t.title}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-0.5">
                        <span>{t.stage}</span>
                        <span className="font-mono-tabular font-semibold text-[#2563EB]">{t.progress}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* ★ FULL-SCREEN IN-APP JITSI MEETING OVERLAY */}
      {activeMeeting && selectedTeam && (
        <div
          ref={fullscreenMeetingRef}
          className="fixed inset-0 z-50 bg-slate-950 flex flex-col xl:flex-row overflow-hidden"
        >
          <JitsiMeetingEmbed
            meeting={activeMeeting}
            team={selectedTeam}
            activeUser={activeUser}
            showSideChat={showSideChat}
            onToggleSideChat={() => setShowSideChat((v) => !v)}
            onOpenReportModal={
              isMemberOrSupervisor && activeUser.level !== 1
                ? () => setReportTargetMeeting(activeMeeting)
                : null
            }
            onLeaveMeeting={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen?.().catch(() => {});
              }
              setActiveMeetingId(null);
            }}
            onEndMeeting={
              activeUser.level <= 3 || activeMeeting.createdById === activeUser.id
                ? () => {
                    if (document.fullscreenElement) {
                      document.exitFullscreen?.().catch(() => {});
                    }
                    onEndTeamMeeting?.(selectedTeam.id, activeMeeting.id);
                    setActiveMeetingId(null);
                  }
                : null
            }
            fullscreenTargetRef={fullscreenMeetingRef}
          />

          {showSideChat && (
            <div className="w-full xl:w-96 border-t xl:border-t-0 xl:border-l border-slate-800 bg-white flex flex-col min-h-[240px] max-h-[340px] xl:max-h-none shrink-0">
              <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Hash className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {selectedTeam.name} · #{activeChannel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSideChat(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#F8FAFC]">
                {rawChannelMessages.map((m) => {
                  const sender = peopleById[m.senderId];
                  const isMine = m.senderId === activeUser.id;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                        isMine ? 'bg-blue-50/70 border-blue-200' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate">{sender?.name}</span>
                        <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                          {m.time}
                        </span>
                      </div>
                      {m.subject && <div className="font-semibold text-slate-800">{m.subject}</div>}
                      <p className="text-slate-700 leading-relaxed">{renderMessageText(m.text)}</p>
                    </div>
                  );
                })}
              </div>

              {selectedTeam && activeUser.level !== 1 && isMemberOrSupervisor && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!msgText.trim()) return;
                    onSendTeamMessage(selectedTeam.id, {
                      channel: activeChannel,
                      senderId: activeUser.id,
                      subject: '',
                      tag: 'Discussion',
                      attachedTaskId: null,
                      attachment: null,
                      text: msgText.trim(),
                    });
                    setMsgText('');
                  }}
                  className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder={`Message #${activeChannel}...`}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="submit"
                    disabled={!msgText.trim()}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* ★ Submit Section / Session Report Modal */}
      {reportTargetMeeting && selectedTeam && (
        <SubmitMeetingReportModal
          team={selectedTeam}
          meeting={reportTargetMeeting}
          tasks={tasks}
          activeUser={activeUser}
          onClose={() => setReportTargetMeeting(null)}
          onSubmit={(payload) => {
            onSubmitMeetingReport?.(selectedTeam.id, reportTargetMeeting.id, payload);
            setReportTargetMeeting(null);
          }}
        />
      )}

      {/* ★ Create Team Meeting Modal (In-App Jitsi) */}
      {showCreateMeetingModal && selectedTeam && (
        <CreateTeamMeetingModal
          team={selectedTeam}
          onClose={() => setShowCreateMeetingModal(false)}
          onCreate={(payload) => {
            const created = onCreateTeamMeeting?.(selectedTeam.id, payload);
            setShowCreateMeetingModal(false);
            setWorkspaceArea('calls');
            if (created && payload.startNow) {
              setActiveMeetingId(created.id);
            }
          }}
        />
      )}

      {/* ★ Create Work Team Modal (L2 Dean / L3 Centre Head Only) */}
      {showCreateModal && (
        <CreateTeamModal
          activeUser={activeUser}
          hierarchy={hierarchy}
          tasks={tasks}
          onClose={() => setShowCreateModal(false)}
          onCreate={(payload) => {
            const newId = onCreateTeam(payload);
            if (newId) {
              setSelectedTeamId(newId);
              setSelectedChannel('General');
              setChatMode('channel');
              setExpandedTeams((prev) => ({ ...prev, [newId]: true }));
            }
            setShowCreateModal(false);
          }}
        />
      )}
    </div>
  );
}

function CreateTeamModal({ activeUser, hierarchy, tasks, onClose, onCreate }) {
  const eligibleMembers = hierarchy.filter((h) => {
    if (activeUser.level === 3) return h.level === 4 && h.centre === activeUser.centre;
    if (activeUser.level === 2) return h.level === 3 || h.level === 4;
    return false;
  });

  const scopedTasks =
    activeUser.level === 3
      ? tasks.filter((t) => t.centre === activeUser.centre && t.status !== 'Accepted')
      : tasks.filter((t) => t.status !== 'Accepted');

  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [selectedMembers, setSelectedMembers] = useState(
    eligibleMembers.slice(0, 2).map((m) => m.id)
  );
  const [leadId, setLeadId] = useState(eligibleMembers[0]?.id || '');
  const [linkedTaskId, setLinkedTaskId] = useState(scopedTasks[0]?.id || '');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [memberRoles, setMemberRoles] = useState({});

  const toggleMember = (id) => {
    setSelectedMembers((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (!next.includes(leadId) && next.length > 0) {
        setLeadId(next[0]);
      }
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || selectedMembers.length === 0) return;
    onCreate({
      name: name.trim(),
      objective: objective.trim() || 'Coordinated deliverable execution and stage-gate review.',
      centre: activeUser.level === 2 ? 'CROSS-CENTRE' : activeUser.centre,
      leadId: selectedMembers.includes(leadId) ? leadId : selectedMembers[0],
      linkedTaskId: newTaskTitle.trim() ? null : linkedTaskId,
      newTaskTitle: newTaskTitle.trim(),
      members: selectedMembers.map((id) => ({
        userId: id,
        teamRole:
          memberRoles[id]?.trim() ||
          (id === leadId ? 'Team Lead · Deliverable Owner' : 'Squad Contributor'),
      })),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="space-y-1">
            <StarBadge label={`★ Created by L${activeUser.level} (${activeUser.role})`} />
            <h2 className="text-base font-bold text-slate-900">Create Work Team &amp; Assign Staff</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Team / Squad Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Polymer Fatigue Testing Squad"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Team Lead</label>
              <select
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {eligibleMembers
                  .filter((m) => selectedMembers.includes(m.id))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (L{m.level} · {m.centre})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Team Objective</label>
            <input
              type="text"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Deliverable goal & collaboration scope"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-[#2563EB]" />
              Assign Work to This Team
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Link Existing Task</label>
                <select
                  value={linkedTaskId}
                  onChange={(e) => setLinkedTaskId(e.target.value)}
                  disabled={Boolean(newTaskTitle.trim())}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white disabled:opacity-50"
                >
                  {scopedTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Or Create New Team Task
                </label>
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Optional: create a fresh deliverable"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Select Members &amp; Assign Squad Roles (Workload Checked)
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {eligibleMembers.map((m) => {
                const checked = selectedMembers.includes(m.id);
                const loadPct = getMemberLoadPct(m, tasks);
                const tone = getCapacityTone(loadPct);
                return (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                      checked ? 'border-[#2563EB] bg-blue-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-[200px]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(m.id)}
                        className="rounded border-slate-300 text-[#2563EB]"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {m.name} <span className="font-normal text-slate-500">· L{m.level} {m.centre}</span>
                        </div>
                        <span className={`inline-block px-1.5 py-0.2 rounded-full border text-[10px] font-mono-tabular font-semibold ${tone.badge}`}>
                          {loadPct}% load ({tone.label})
                        </span>
                      </div>
                    </label>
                    {checked && (
                      <input
                        type="text"
                        value={memberRoles[m.id] || ''}
                        onChange={(e) => setMemberRoles((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        placeholder="Role in team (e.g., CAD & Testing)"
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={selectedMembers.length === 0}
              className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-40 cursor-pointer"
            >
              Create Team &amp; Open Channel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateTeamMeetingModal({ team, onClose, onCreate }) {
  const [title, setTitle] = useState('');
  const [agenda, setAgenda] = useState('');
  const [startNow, setStartNow] = useState(true);
  const [scheduledFor, setScheduledFor] = useState('Today · 16:30');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      agenda: agenda.trim(),
      startNow,
      scheduledFor: scheduledFor.trim() || 'Today · 16:30',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Video className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Create Live Call / Team Meeting</h2>
              <p className="text-[11px] text-slate-500">
                For <strong>{team.name}</strong> · Opens in the Live Calls workspace
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Stage 3 Testing & Blocker Sync"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Discussion Agenda</label>
            <textarea
              rows={2}
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              placeholder="Topics, deliverables, or blockers to resolve in this call..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Call Timing</label>
            <select
              value={startNow ? 'now' : 'later'}
              onChange={(e) => setStartNow(e.target.value === 'now')}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="now">Start Live Call Now (Join Immediately)</option>
              <option value="later">Schedule for Later Today</option>
            </select>
          </div>

          {!startNow && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Scheduled Time Label</label>
              <input
                type="text"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                placeholder="e.g., Today · 16:30 or 08 Dec · 10:00"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>{startNow ? 'Start & Join Live Call' : 'Schedule in Live Calls'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SubmitMeetingReportModal({ team, meeting, tasks, activeUser, onClose, onSubmit }) {
  const teamTasks = (team.taskIds || [])
    .map((tid) => tasks.find((t) => t.id === tid))
    .filter(Boolean);
  const availableTasks = teamTasks.length
    ? teamTasks
    : tasks.filter((t) => t.assigneeId === activeUser.id || t.centre === activeUser.centre);

  const [taskId, setTaskId] = useState(availableTasks[0]?.id || '');
  const [sectionLabel, setSectionLabel] = useState('');
  const [stage, setStage] = useState(availableTasks[0]?.stage || 'Execution');
  const [hours, setHours] = useState('1.5');
  const [summary, setSummary] = useState('');
  const [actionItems, setActionItems] = useState('');
  const [syncToDailyReport, setSyncToDailyReport] = useState(activeUser.level === 4);

  const handleTaskChange = (nextId) => {
    setTaskId(nextId);
    const matched = availableTasks.find((t) => t.id === nextId);
    if (matched) setStage(matched.stage);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!summary.trim()) return;
    onSubmit({
      taskId,
      sectionLabel: sectionLabel.trim() || availableTasks.find((t) => t.id === taskId)?.title || meeting.title,
      stage,
      hours: Number(hours) || 1,
      summary: summary.trim(),
      actionItems: actionItems.trim(),
      syncToDailyReport,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Submit Section / Session Report</h2>
              <p className="text-[11px] text-slate-500">
                For <strong>{meeting.title}</strong> ({team.name})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Linked Task / Section
              </label>
              <select
                value={taskId}
                onChange={(e) => handleTaskChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {availableTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
                <option value="">General Team Section</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Section Title (Optional)
              </label>
              <input
                type="text"
                value={sectionLabel}
                onChange={(e) => setSectionLabel(e.target.value)}
                placeholder="e.g., Board #3 Shunt Trip Review"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Workflow Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {WORKFLOW_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Hours)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="12"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Section Discussion Summary &amp; Outcomes
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Summarize what was covered, verified, or decided in this section..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Action Items / Next Steps
            </label>
            <input
              type="text"
              value={actionItems}
              onChange={(e) => setActionItems(e.target.value)}
              placeholder="e.g., Upload final CAD tolerance sheet before 5 PM"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          {activeUser.level === 4 && (
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToDailyReport}
                onChange={(e) => setSyncToDailyReport(e.target.checked)}
                className="rounded border-slate-300 text-[#2563EB]"
              />
              <span>Also submit this section report to Today&apos;s Daily Reports (L3 review queue)</span>
            </label>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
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
  );
}
