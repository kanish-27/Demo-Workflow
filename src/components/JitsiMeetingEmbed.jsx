import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  KeyRound,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Settings2,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'strataflow_jitsi_config';
const scriptLoadCache = new Map();

function getDefaultJitsiConfig() {
  const envDomain = import.meta.env.VITE_JITSI_DOMAIN || '';
  const envAppId = import.meta.env.VITE_JITSI_APP_ID || '';
  const envJwt = import.meta.env.VITE_JITSI_JWT || '';

  let saved = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = null;
  }

  return {
    domain: saved?.domain || envDomain || (envAppId ? '8x8.vc' : 'meet.jit.si'),
    appId: saved?.appId ?? envAppId,
    jwt: saved?.jwt ?? envJwt,
  };
}

function saveJitsiConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

function loadJitsiExternalApiScript(domain, appId) {
  const cleanDomain = (domain || 'meet.jit.si').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const cleanAppId = (appId || '').trim().replace(/^\/+|\/+$/g, '');
  const scriptUrl =
    cleanDomain === '8x8.vc' && cleanAppId
      ? `https://8x8.vc/${cleanAppId}/external_api.js`
      : `https://${cleanDomain}/external_api.js`;

  if (typeof window !== 'undefined' && window.JitsiMeetExternalAPI) {
    // Reload only if domain/appId changed and scriptUrl wasn't loaded yet
    if (scriptLoadCache.has(scriptUrl)) {
      return scriptLoadCache.get(scriptUrl);
    }
  }

  if (scriptLoadCache.has(scriptUrl)) {
    return scriptLoadCache.get(scriptUrl);
  }

  const promise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${scriptUrl}"]`);
    if (existing && window.JitsiMeetExternalAPI) {
      resolve(window.JitsiMeetExternalAPI);
      return;
    }
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => {
      if (window.JitsiMeetExternalAPI) {
        resolve(window.JitsiMeetExternalAPI);
      } else {
        scriptLoadCache.delete(scriptUrl);
        reject(new Error(`Jitsi External API did not initialize from ${scriptUrl}`));
      }
    };
    script.onerror = () => {
      scriptLoadCache.delete(scriptUrl);
      reject(new Error(`Could not load Jitsi API script from ${scriptUrl}`));
    };
    document.head.appendChild(script);
  });

  scriptLoadCache.set(scriptUrl, promise);
  return promise;
}

export default function JitsiMeetingEmbed({
  meeting,
  team,
  activeUser,
  showSideChat,
  onToggleSideChat,
  onOpenReportModal,
  onLeaveMeeting,
  onEndMeeting,
  fullscreenTargetRef,
}) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const onLeaveRef = useRef(onLeaveMeeting);
  onLeaveRef.current = onLeaveMeeting;

  const [jitsiConfig, setJitsiConfig] = useState(getDefaultJitsiConfig);
  const [draftConfig, setDraftConfig] = useState(jitsiConfig);
  const [showConfigPanel, setShowConfigPanel] = useState(false);

  const [status, setStatus] = useState('connecting'); // 'connecting' | 'connected' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [participantCount, setParticipantCount] = useState(1);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (fullscreenTargetRef?.current || containerRef.current)?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore if browser blocks fullscreen without direct gesture
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function mountJitsi() {
      if (!containerRef.current || !meeting?.roomName) return;
      setStatus('connecting');
      setErrorMsg('');

      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          // Ignore dispose error
        }
        apiRef.current = null;
      }
      containerRef.current.innerHTML = '';

      const cleanDomain = (jitsiConfig.domain || 'meet.jit.si')
        .replace(/^https?:\/\//i, '')
        .replace(/\/+$/, '');
      const cleanAppId = (jitsiConfig.appId || '').trim().replace(/^\/+|\/+$/g, '');
      const cleanJwt = (jitsiConfig.jwt || '').trim();

      try {
        const JitsiMeetExternalAPI = await loadJitsiExternalApiScript(cleanDomain, cleanAppId);
        if (cancelled || !containerRef.current) return;

        const fullRoomName =
          cleanDomain === '8x8.vc' && cleanAppId
            ? `${cleanAppId}/${meeting.roomName}`
            : meeting.roomName;

        const options = {
          roomName: fullRoomName,
          width: '100%',
          height: '100%',
          parentNode: containerRef.current,
          userInfo: {
            displayName: `${activeUser.name} (L${activeUser.level} · ${activeUser.centre})`,
          },
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            subject: `${team.name} — ${meeting.title}`,
          },
          interfaceConfigOverwrite: {
            MOBILE_APP_PROMO: false,
            SHOW_CHROME_EXTENSION_BANNER: false,
            SHOW_JITSI_WATERMARK: false,
          },
          ...(cleanJwt ? { jwt: cleanJwt } : {}),
        };

        const api = new JitsiMeetExternalAPI(cleanDomain, options);
        apiRef.current = api;

        const iframe = api.getIFrame?.();
        if (iframe) {
          iframe.allow = 'camera; microphone; fullscreen; display-capture; autoplay; clipboard-write';
          iframe.style.border = '0';
          iframe.style.width = '100%';
          iframe.style.height = '100%';
        }

        api.addListener('videoConferenceJoined', () => {
          if (cancelled) return;
          setStatus('connected');
          try {
            setParticipantCount(api.getNumberOfParticipants?.() || 1);
          } catch {
            setParticipantCount(1);
          }
        });

        api.addListener('participantJoined', () => {
          if (cancelled) return;
          try {
            setParticipantCount(api.getNumberOfParticipants?.() || 1);
          } catch {
            setParticipantCount((c) => c + 1);
          }
        });

        api.addListener('participantLeft', () => {
          if (cancelled) return;
          try {
            setParticipantCount(Math.max(1, api.getNumberOfParticipants?.() || 1));
          } catch {
            setParticipantCount((c) => Math.max(1, c - 1));
          }
        });

        api.addListener('audioMuteStatusChanged', ({ muted }) => {
          if (!cancelled) setIsAudioMuted(Boolean(muted));
        });

        api.addListener('videoMuteStatusChanged', ({ muted }) => {
          if (!cancelled) setIsVideoMuted(Boolean(muted));
        });

        api.addListener('readyToClose', () => {
          if (!cancelled) onLeaveRef.current?.();
        });

        // Fallback connected transition if iframe renders before event fires
        setTimeout(() => {
          if (!cancelled && apiRef.current === api) {
            setStatus((prev) => (prev === 'connecting' ? 'connected' : prev));
          }
        }, 2500);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setErrorMsg(err?.message || 'Unable to initialize embedded Jitsi meeting.');
      }
    }

    mountJitsi();

    return () => {
      cancelled = true;
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          // Ignore dispose error
        }
        apiRef.current = null;
      }
    };
  }, [meeting.id, meeting.roomName, meeting.title, team.name, activeUser.name, activeUser.level, activeUser.centre, jitsiConfig]);

  const handleToggleAudio = () => {
    try {
      apiRef.current?.executeCommand('toggleAudio');
    } catch {
      // Ignore if not ready
    }
  };

  const handleToggleVideo = () => {
    try {
      apiRef.current?.executeCommand('toggleVideo');
    } catch {
      // Ignore if not ready
    }
  };

  const handleApplyConfig = (e) => {
    e.preventDefault();
    const next = {
      domain: draftConfig.domain.trim() || 'meet.jit.si',
      appId: draftConfig.appId.trim(),
      jwt: draftConfig.jwt.trim(),
    };
    saveJitsiConfig(next);
    setJitsiConfig(next);
    setShowConfigPanel(false);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-slate-950 text-white relative">
      {/* Embedded Meeting Control Header */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              status === 'connected'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : status === 'error'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status === 'connected'
                  ? 'bg-emerald-400 animate-pulse'
                  : status === 'error'
                    ? 'bg-red-400'
                    : 'bg-blue-400 animate-pulse'
              }`}
            />
            {status === 'connected' ? 'In-App Jitsi Live' : status === 'error' ? 'API Error' : 'Connecting...'}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{meeting.title}</div>
            <div className="text-[10px] text-slate-400 font-mono-tabular truncate">
              {team.name} · Room: {meeting.roomName}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-mono-tabular">
            <Users className="w-3 h-3 text-blue-400" />
            {participantCount}
          </span>

          <button
            type="button"
            onClick={handleToggleAudio}
            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
              isAudioMuted
                ? 'bg-red-600/90 border-red-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title={isAudioMuted ? 'Unmute Mic' : 'Mute Mic'}
          >
            {isAudioMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleToggleVideo}
            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
              isVideoMuted
                ? 'bg-red-600/90 border-red-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title={isVideoMuted ? 'Start Camera' : 'Stop Camera'}
          >
            {isVideoMuted ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftConfig(jitsiConfig);
              setShowConfigPanel((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              showConfigPanel || jitsiConfig.jwt || jitsiConfig.appId
                ? 'bg-blue-600/25 border-blue-400/50 text-blue-200'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title="Configure Jitsi / JaaS API Key"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {jitsiConfig.jwt || jitsiConfig.appId ? 'API Key Set' : 'Jitsi API Key'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleSideChat}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              showSideChat
                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{showSideChat ? 'Hide Chat' : 'Group Chat'}</span>
          </button>

          {onOpenReportModal && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 text-[11px] font-semibold cursor-pointer"
              title="Submit section / session report"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Submit Report</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleBrowserFullscreen}
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title={isBrowserFullscreen ? 'Exit Browser Fullscreen' : 'Browser Fullscreen'}
          >
            {isBrowserFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onLeaveMeeting}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
          >
            Leave
          </button>

          {onEndMeeting && (
            <button
              type="button"
              onClick={onEndMeeting}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
              title="End meeting for the whole team"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span className="hidden md:inline">End</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Jitsi API Key / JaaS Configuration Drawer */}
      {showConfigPanel && (
        <form
          onSubmit={handleApplyConfig}
          className="bg-slate-900 border-b border-slate-700 px-4 py-3 space-y-3 text-xs shrink-0"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-white">
              <Settings2 className="w-4 h-4 text-blue-400" />
              <span>Jitsi / 8x8 JaaS API Key Configuration (In-Website Embed)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowConfigPanel(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Jitsi Domain
              </label>
              <input
                type="text"
                value={draftConfig.domain}
                onChange={(e) => setDraftConfig((p) => ({ ...p, domain: e.target.value }))}
                placeholder="8x8.vc or meet.jit.si"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                JaaS App ID (Optional for meet.jit.si)
              </label>
              <input
                type="text"
                value={draftConfig.appId}
                onChange={(e) => setDraftConfig((p) => ({ ...p, appId: e.target.value }))}
                placeholder="vpaas-magic-cookie-..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Jitsi API Key / JWT Token
              </label>
              <input
                type="password"
                value={draftConfig.jwt}
                onChange={(e) => setDraftConfig((p) => ({ ...p, jwt: e.target.value }))}
                placeholder="Paste Jitsi JWT API key..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs font-mono-tabular"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              For 8x8 JaaS, set Domain to <code className="text-blue-300">8x8.vc</code> with your App ID &amp; JWT. Runs embedded with deep-linking disabled.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const reset = { domain: 'meet.jit.si', appId: '', jwt: '' };
                  setDraftConfig(reset);
                  saveJitsiConfig(reset);
                  setJitsiConfig(reset);
                  setShowConfigPanel(false);
                }}
                className="px-3 py-1 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Use Default (meet.jit.si)
              </button>
              <button
                type="submit"
                className="px-3.5 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer"
              >
                Save &amp; Reconnect
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Embedded Jitsi IFrame Host */}
      <div className="flex-1 relative min-h-[380px] bg-slate-950">
        {status === 'error' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center">
              <VideoOff className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-white">Could not load embedded Jitsi room</div>
            <p className="text-xs text-slate-400 max-w-md">{errorMsg}</p>
            <button
              type="button"
              onClick={() => {
                setDraftConfig(jitsiConfig);
                setShowConfigPanel(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              Configure Jitsi API Key / Domain
            </button>
          </div>
        ) : (
          <div ref={containerRef} className="w-full h-full min-h-[380px]" />
        )}
      </div>
    </div>
  );
}
