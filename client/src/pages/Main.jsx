// Helper function to get state from localStorage
const getStoredState = (key, defaultValue) => {
  try {
    const item = localStorage.getItem(`hearsona_${key}`);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.warn(`Error loading ${key} from localStorage:`, error);
    return defaultValue;
  }
};

import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import useWebSocket from 'react-use-websocket';
import { SyncLoader, PuffLoader} from 'react-spinners';
import { RotateCcw, HelpCircle, ArrowUp, Clock, Volume2, Activity,  Menu, Plus, MessageSquareShare, X, RectangleGoggles, Shuffle, Square, CircleStop} from 'lucide-react';
import { mockAPI } from '../mock_services/mockAPI';

import VersionsComponent from '../components/versionsComponent';

function MainApplication() {
  // --- Config ---
  const USE_MOCK_API = false;
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const WEBSOCKET_URL = `${wsProtocol}//${window.location.host}/api/chat/ws`;

  // --- State ---
  const [messages, setMessages] = useState(() => getStoredState('messages', []));
  const [userInput, setUserInput] = useState(() => getStoredState('userInput', ''));
  const [versions, setVersions] = useState(() => getStoredState('versions', []));
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("idle");
  const [countdown, setCountdown] = useState(10);
  const [activeControl, setActiveControl] = useState(null);
  const [activeTooltip, setActiveTooltip] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [expandedVersion, setExpandedVersion] = useState(() => getStoredState('expandedVersion', null));
  const [logs, setLogs] = useState(() => getStoredState('logs', []));
  const [currentIdeas, setCurrentIdeas] = useState(() => getStoredState('currentIdeas', [
    'waves', 'dogs barking', 'birds chirping', 'gong'
  ]));
  const [isShuffling, setIsShuffling] = useState(false);
  const [abortMessage, setAbortMessage] = useState(null);

  // --- Sound Parameter State ---
  const [pitch, setPitch] = useState(() => getStoredState('pitch', 2));
  const [loudness, setLoudness] = useState(() => getStoredState('loudness', 3));
  const [duration, setDuration] = useState(() => getStoredState('duration', 0));
  const [isPitchAdjusted, setIsPitchAdjusted] = useState(false);
  const [isLoudnessAdjusted, setIsLoudnessAdjusted] = useState(false);
  const [isDurationAdjusted, setIsDurationAdjusted] = useState(false);
  const [abortSignal, setAbortSignal] = useState(false);

  // --- Refs ---
  const chatRef = useRef(null);
  const versionRef = useRef(null);
  const pitchPanelRef = useRef(null);
  const loudnessPanelRef = useRef(null);
  const durationPanelRef = useRef(null);
  const infoPanelRef = useRef(null);
  const optionsPanelRef = useRef(null);

  const pitchButtonRef = useRef(null);
  const loudnessButtonRef = useRef(null);
  const durationButtonRef = useRef(null);
  const infoButtonRef = useRef(null);
  const optionsButtonRef = useRef(null);

  // Ref to track whether a request is currently active (synchronous flag)
  //const requestActiveRef = useRef(false);

  const { sendMessage, lastMessage, readyState } = useWebSocket(WEBSOCKET_URL, {
    shouldReconnect: (closeEvent) => true,
  });

  // --- Memoized Constants ---
  const pitchOptions = useMemo(() => ['lower', 'low', 'normal', 'high', 'higher'], []);
  const loudnessOptions = useMemo(() => ['quiet', 'very soft', 'soft', 'medium', 'loud', 'very loud'], []);
  const durationOptions = useMemo(() => [5, 6, 7, 8, 9, 10], []);
  const ideaOptions = useMemo(() => [
    'audience cheering', 'cat meowing', 'children playing', 'person walking',
    'thunder', 'piano', 'high tide beach', 'person shouting',
    'chopping vegetables', 'baby crying'
  ], []);
  const tooltips = useMemo(() => ({
    pitch: { title: "Pitch", text: "Controls how high or low a sound feels. Lower values make it deeper, while higher values make it sharper or squeaky." },
    loudness: { title: "Loudness", text: "Controls the volume of the sound. Softer values are quieter, while louder values make it stand out more." },
    duration: { title: "Duration", text: "Controls how long the sound plays. Shorter durations give quick sounds, while longer durations sustain the sound." }
  }), []);

  // --- Default Sound Parameter Indices ---
  const defaultPitchIndex = useMemo(() => pitchOptions.findIndex(o => o.toLowerCase() === "normal"), [pitchOptions]);
  const defaultLoudnessIndex = useMemo(() => loudnessOptions.findIndex(o => o.toLowerCase() === "medium"), [loudnessOptions]);
  const defaultDurationIndex = useMemo(() => durationOptions.indexOf(5), [durationOptions]);

  // --- Core Functions ---

  const logEvent = useCallback((event) => {
    const timestamp = new Date().toISOString();
    setLogs((prev) => [...prev, `[${timestamp}] ${event}`]);
  }, []);

  const base64ToBlob = (base64, mimeType = 'audio/wav') => {
    try {
      const binaryString = atob(base64);
      const byteNumbers = new Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        byteNumbers[i] = binaryString.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      return new Blob([byteArray], { type: mimeType });
    } catch (error) {
      console.error('Error converting base64 to Blob:', error);
      return null;
    }
  };

  const clearPersistedState = () => {
    const keys = ['messages', 'versions', 'userInput', 'pitch', 'loudness', 'duration', 'currentIdeas', 'expandedVersion', 'logs'];
    keys.forEach(key => localStorage.removeItem(`hearsona_${key}`));
  };

  // --- Effects ---

  // Save state to localStorage before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      localStorage.setItem('hearsona_messages', JSON.stringify(messages));
      localStorage.setItem('hearsona_versions', JSON.stringify(versions.map(v => ({ versionNumber: v.versionNumber, base64: v.base64 }))));
      localStorage.setItem('hearsona_userInput', JSON.stringify(userInput));
      localStorage.setItem('hearsona_pitch', JSON.stringify(pitch));
      localStorage.setItem('hearsona_loudness', JSON.stringify(loudness));
      localStorage.setItem('hearsona_duration', JSON.stringify(duration));
      localStorage.setItem('hearsona_currentIdeas', JSON.stringify(currentIdeas));
      localStorage.setItem('hearsona_expandedVersion', JSON.stringify(expandedVersion));
      localStorage.setItem('hearsona_logs', JSON.stringify(logs));
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [messages, versions, userInput, pitch, loudness, duration, currentIdeas, expandedVersion, logs]);

  useEffect(()=>{
    if (lastMessage !== null) {
      const data = JSON.parse(lastMessage.data);

      // A. Handle "progress" messages
      if (data.type === 'progress') {
        setProgress(data.percent);
      }

      // B. Handle "complete" messages
      if (data.type === 'complete') {
        const systemMessage = { role: 'assistant', text: data.message };
        setMessages((prev) => [...prev, systemMessage]);

        if (data.audio_base64) {
          const audioBlob = base64ToBlob(data.audio_base64);
          if (audioBlob) {
            const audioUrl = URL.createObjectURL(audioBlob);
            setVersions((prev) => {
              const newVersionNumber = prev.length + 1;
              setExpandedVersion(newVersionNumber);
              return [...prev, {
                versionNumber: newVersionNumber,
                base64: data.audio_base64,
                audioUrl: audioUrl
              }];
            });
          }
        }
        setIsLoading(false); // Generation is finished
        setProgress(0);
      }

      // C. Handle "error" messages
      if (data.type === 'error') {
        const errorMessage = { role: 'assistant', text: data.message };
        setMessages((prev) => [...prev, errorMessage]);
        setIsLoading(false); // Generation is finished
        setProgress(0);
      }

      // D. Handle "abort" confirmations
      if (data.type === 'abort_status' && data.status === 'success') {
        setIsLoading(false);
        setProgress(0);
        setAbortMessage("Sound generation aborted.");
        setTimeout(() => setAbortMessage(null), 3000);
      }
    }
  }, [lastMessage]);

  // Auto-scroll chat and version panels
  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (versionRef.current) versionRef.current.scrollTop = versionRef.current.scrollHeight;
  }, [versions]);

  // Update 'adjusted' flags for sound parameters
  useEffect(() => {
    setIsPitchAdjusted(pitch !== defaultPitchIndex);
  }, [pitch, defaultPitchIndex]);

  useEffect(() => {
    setIsLoudnessAdjusted(loudness !== defaultLoudnessIndex);
  }, [loudness, defaultLoudnessIndex]);

  useEffect(() => {
    setIsDurationAdjusted(duration !== defaultDurationIndex);
  }, [duration, defaultDurationIndex]);

  // Restore audio URLs from base64 on mount
  useEffect(() => {
    const restoredVersions = getStoredState('versions', []).map(version => {
      if (version.base64 && !version.audioUrl) {
        const audioBlob = base64ToBlob(version.base64);
        if (audioBlob) {
          const audioUrl = URL.createObjectURL(audioBlob);
          return { ...version, audioUrl };
        }
      }
      return version;
    });
    setVersions(restoredVersions);
    // This effect should only run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Polling for export status
  useEffect(() => {
    let pollingIntervalId;
    if (exportStatus === 'ready') {
      pollingIntervalId = setInterval(async () => {
        try {
          const polling_res = await fetch('/api/export/status/');
          const polling_data = await polling_res.json();
          if (polling_data.status === "picked_up" || polling_data.status === "idle") {
            setExportStatus(polling_data.status);
            clearInterval(pollingIntervalId);
          } else {
            setExportStatus(polling_data.status);
          }
        } catch (pollError) {
          console.error('Polling error:', pollError);
          setExportStatus("idle");
          clearInterval(pollingIntervalId);
        }
      }, 2000);
    }
    return () => clearInterval(pollingIntervalId);
  }, [exportStatus]);

  // Countdown after export pickup
  useEffect(() => {
    if (exportStatus === 'picked_up') {
      setCountdown(5);
      const countdownIntervalId = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownIntervalId);
            setExportStatus('idle');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(countdownIntervalId);
    }
  }, [exportStatus]);

  // Panel close for outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!activeControl) return;

      const refs = {
        pitch: { panel: pitchPanelRef, button: pitchButtonRef },
        loudness: { panel: loudnessPanelRef, button: loudnessButtonRef },
        duration: { panel: durationPanelRef, button: durationButtonRef },
        info: { panel: infoPanelRef, button: infoButtonRef },
        options: { panel: optionsPanelRef, button: optionsButtonRef }
      };

      const current = refs[activeControl];
      
      if (!current) return;

      const clickedInsidePanel = current.panel?.current?.contains(event.target);
      const clickedButton = current.button?.current?.contains(event.target);
      
      // Only close if we clicked outside both the panel AND its button
      if (!clickedInsidePanel && !clickedButton) {
        setActiveControl(null);
        setActiveTooltip(null);
      }
    };

    // Only add listener when a control is active
    if (activeControl) {
      document.addEventListener('mousedown', handleClickOutside);
      
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [activeControl]);

  // --- API & Message Handling ---

  /*const handleSendMessage = useCallback(async () => {
    const trimmedInput = userInput.trim();
    if (!trimmedInput) return;

    // mark request active synchronously via ref
    requestActiveRef.current = true;
    setIsLoading(true);
    setAbortSignal(true);

    const newUserMessage = { role: 'user', text: trimmedInput };
    setMessages((prev) => [...prev, newUserMessage]);
    setUserInput('');

    const settings = {
      pitch: pitchOptions[pitch],
      loudness: loudnessOptions[loudness],
      duration: durationOptions[duration],
    };

    try {
      const data = USE_MOCK_API
        ? await mockAPI.chatQuery(trimmedInput, settings)
        : await fetch('api/chat/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_input: trimmedInput, settings }),
          }).then(res => res.json());

      // if request was aborted (via ref), do nothing
      if (!requestActiveRef.current) return;

      if (data && data.status === "success") {
        const systemMessage = { role: 'assistant', text: data.message };
        setMessages((prev) => [...prev, systemMessage]);
        if (data.audio_base64) {
          const audioBlob = base64ToBlob(data.audio_base64);
          if (audioBlob) {
            const audioUrl = URL.createObjectURL(audioBlob);
            setVersions((prev) => [...prev, {
              versionNumber: prev.length + 1,
              base64: data.audio_base64,
              audioUrl: audioUrl
            }]);
            setExpandedVersion(versions.length + 1);
          }
        }
      }
    } catch (error) {
      if (error && error.name !== 'AbortError') console.error(error);
    } finally {
      // always clear loading and abort flag, and mark ref inactive
      requestActiveRef.current = false;
      setIsLoading(false);
      setAbortSignal(false);
    }
  }, [userInput, pitch, loudness, duration, pitchOptions, loudnessOptions, durationOptions, versions.length, USE_MOCK_API]);
  */

  const handleSendMessage = useCallback(async () => {
    const trimmedInput = userInput.trim();
    if (!trimmedInput || isLoading) return;

    setIsLoading(true);
    setProgress(0); // Reset progress

    const newUserMessage = { role: 'user', text: trimmedInput };
    setMessages((prev) => [...prev, newUserMessage]);
    setUserInput('');

    const settings = {
      pitch: pitchOptions[pitch],
      loudness: loudnessOptions[loudness],
      duration: durationOptions[duration],
    };

    if (readyState === WebSocket.OPEN) {
      sendMessage(JSON.stringify({
        type: "generate",
        user_input: trimmedInput,
        settings: settings
      }));
    } else {
      console.error("WebSocket is not connected.");
      setIsLoading(false);
    }
  }, [userInput, pitch, loudness, duration, pitchOptions, loudnessOptions, durationOptions, isLoading, readyState, sendMessage]);



  // --- Session & Export Functions ---

  const handleStartOver = useCallback(async () => {
    try {
      const response = USE_MOCK_API
        ? await mockAPI.sessionRestart()
        : await fetch('/api/sessions/restart/', { method: 'POST' }).then(res => res.json());
      if (response.status === "success") {
        alert("New session started");
        versions.forEach(version => {
          if (version.audioUrl?.startsWith('blob:')) URL.revokeObjectURL(version.audioUrl);
        });
        setMessages([]);
        setVersions([]);
        clearPersistedState();
        setShowConfirm(false);
      } else {
        alert("Failed to restart session: " + (response.message || "Unknown error"));
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred while creating new session.");
    }
  }, [versions]);

  const newUser = useCallback(async () => {
    try {
      const response = USE_MOCK_API
        ? await mockAPI.sessionNew()
        : await fetch('/api/sessions/new/', { method: 'POST' }).then(res => res.json());
      if (response.status === "success") {
        const logText = logs.join('\n');
        const blob = new Blob([logText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${new Date().toISOString()}_logs.txt`;
        a.click();
        URL.revokeObjectURL(url);

        versions.forEach(version => {
          if (version.audioUrl?.startsWith('blob:')) URL.revokeObjectURL(version.audioUrl);
        });
        setMessages([]);
        setVersions([]);
        clearPersistedState();
        setActiveControl(null);
        setLogs([]);
        alert("New user session started");
      } else {
        alert("Failed to start new user session: " + (response.message || "Unknown error"));
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred while creating new user session.");
    }
  }, [logs, versions]);

  const exportChat = useCallback(async () => {
    const fileName = prompt("Enter ID:", "Id Here");
    if (!fileName) return;
    try {
      const response = await fetch('/api/sessions/export/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_input: fileName }),
      });
      const data = await response.json();
      alert(data.status === "success" ? "Export successful!" : "Export failed: " + (data.message || "Unknown error"));
    } catch (error) {
      console.error(error);
      alert("An error occurred while exporting the chat.");
    }
  }, []);

  const audioExport = useCallback(async (version) => {
    if (!version) return;
    try {
      const response = await fetch('/api/export/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sound_data: version.base64 }),
      });
      const data = await response.json();
      setExportStatus(data.status === "ready" ? "ready" : "idle");
    } catch (error) {
      console.error(error);
      setExportStatus("idle");
      alert("An error occurred while exporting the audio.");
    }
  }, []);

  // --- UI Interaction Handlers ---

  /*const handleAbortGeneration = useCallback(async () => {
    // if no request appears active, nothing to do
    if (!requestActiveRef.current && !abortSignal) return;

    try {
      const response = USE_MOCK_API
        ? await mockAPI.sessionNew()
        : await fetch('api/chat/interrupt', { method: 'POST' });
      const data = await response.json();

      // mark request as stopped
      requestActiveRef.current = false;
      setAbortSignal(false);
      setIsLoading(false);

      if (data && data.status === "success") {
        setTimeout(() => {
          setAbortMessage("Sound generation aborted.");
          setTimeout(() => setAbortMessage(null), 3000);
        }, 100);
      }
      console.log("Interrupt signal sent to server.");
    } catch (error) {
      console.error("Failed to send interrupt signal:", error);
      requestActiveRef.current = false;
      setAbortSignal(false);
      setIsLoading(false);
      setTimeout(() => {
        setAbortMessage("Sound generation stopped.");
        setTimeout(() => setAbortMessage(null), 3000);
      }, 100);
    }
  }, [USE_MOCK_API, abortSignal]);*/

  const handleAbortGeneration = useCallback(async () => {
    if (!isLoading) return;

    if (readyState === WebSocket.OPEN) {
      sendMessage(JSON.stringify({ type: "abort" }));
      console.log("Interrupt signal sent to server.");
    } else {
      console.error("WebSocket is not connected. Cannot abort.");
    }

  }, [isLoading, readyState, sendMessage]);


  const handleResetPitch = useCallback(() => {
    setPitch(defaultPitchIndex);
    setActiveControl(null);
  }, [defaultPitchIndex]);

  const handleResetLoudness = useCallback(() => {
    setLoudness(defaultLoudnessIndex);
    setActiveControl(null);
  }, [defaultLoudnessIndex]);

  const handleResetDuration = useCallback(() => {
    setDuration(defaultDurationIndex);
    setActiveControl(null);
  }, [defaultDurationIndex]);

  const shuffleIdeas = useCallback(() => {
    if (isShuffling) return;
    setIsShuffling(true);
    logEvent("Clicked shuffle ideas button");
    setTimeout(() => {
      const shuffled = [...ideaOptions].sort(() => 0.5 - Math.random()).slice(0, 4);
      setCurrentIdeas(shuffled);
      setIsShuffling(false);
    }, 300);
  }, [isShuffling, ideaOptions, logEvent]);

  const selectIdea = (idea) => {
    setUserInput(idea);
    logEvent(`Clicked idea: ${idea}`);
  };

  // --- Render ---
  return (
    <div className="flex flex-col bg-[var(--background)] p-4 sm:p-6 md:p-8 lg:p-11 h-screen min-w-screen">

      <div className="flex flex-col lg:flex-row h-[100%] gap-4 md:gap-6 lg:gap-10">
        
        {/* Left Panel */}
        <div className="flex flex-col h-full w-full lg:w-[50%] gap-3 md:gap-4 lg:gap-5 bg-[]">
          
          <div className="flex h-auto lg:h-[10%] items-center justify-between py-1 w-full">
            {/* Logo */}
            <img
              src="/src/assets//logo.png"
              alt="Hearsona"
              className="h-10 sm:h-10 md:h-12 w-auto"
            />
            {/* Buttons */}
            <div className="flex items-center gap-2 md:gap-3">
              
              {/* Start Over */}
              <button
                onClick={() => {
                  logEvent ("Clicked start over button")
                  if (messages.length > 0) setShowConfirm(true);
                }}
                disabled={messages.length === 0 || isLoading}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl transition
                  ${messages.length === 0 || isLoading
                    ? 'bg-[var(--disabled-button)] text-[var(--disabled-text)]'
                    : 'bg-[var(--background-2)] text-[var(--font-white)] hover:bg-[#3a3a3a]'}
                `}
              >
                <RotateCcw size={20} />
                <span className="text-lg font-medium">
                  Start Over
                </span>
              </button>

              {/* Tooltip */}
              <div className="relative group inline-block">
                <button
                  ref={infoButtonRef}
                  onClick={() =>{
                    logEvent ("Clicked tooltip button")
                    setActiveControl(activeControl === 'info' ? null : 'info')
                  }}
                  className="bg-[var(--background-2)] text-[var(--font-white)] p-3 rounded-2xl hover:bg-[#3a3a3a] transition"
                >
                  <HelpCircle size={22} />
                </button>

                {/* Tooltip Panel */}
                {activeControl === 'info' && (
                  <div
                    ref={infoPanelRef}
                    className="absolute top-full left-1/2 -translate-x-[75%] mt-4 w-80 p-5 bg-[var(--sound-button)] text-white rounded-2xl shadow-xl z-50"
                  >
                    <h3 className="text-lg font-medium text-[var(--font-white)] mb-2">About Hearsona</h3>
                    <p className="text-sm text-[var(--font-gray)]">
                      Hearsona is a tool that helps you create sounds using just words. Type what you want to hear, and the system will turn it into audio for you.
                      You can also adjust Pitch, Loudness, and Duration to make the sound match your needs.
                      <br /><br />
                      It's designed to be easy to use, with live previews and simple controls, so you can explore and adjust your sound until it feels just right.
                    </p>
                  </div>
                )}
              </div>

              {/* More Options (New User and Export Chat) */}
              <div className="relative inline-block">
                <button
                  ref={optionsButtonRef}
                  onClick={() =>{
                    logEvent ("Clicked burger button")
                    setActiveControl(activeControl === 'options' ? null : 'options')
                  }}
                  className="bg-[var(--background-2)] text-[var(--font-white)] p-3 rounded-2xl hover:bg-[#3a3a3a] transition"
                >
                  <Menu size={22} />
                </button>

                {/* More Options Panel */}
                {activeControl === 'options' && (
                  <div
                    ref={optionsPanelRef}
                    className="absolute top-full left-1/2 -translate-x-[85%] mt-4 mt-2 w-44 p-3 bg-[var(--sound-button)] text-white rounded-2xl shadow-xl z-50"
                  >
                    {/* New User */}
                    <button
                      onClick={() => {
                          newUser();
                          logEvent ("Clicked New user button");
                      }}
                      disabled={isLoading}
                      className="flex items-center gap-2.5 px-3 py-2 w-39 rounded-2xl transition bg-[var(--sound-button)] text-[var(--font-white)] hover:bg-[#3a3a3a]"
                    >
                      <Plus size={20} />
                      <span className="text-lg font-medium">
                        New User
                      </span>
                    </button>

                    {/* Export Chat */}
                    <button
                      onClick={() => {
                        logEvent ("Clicked Export chat")
                        exportChat();
                        setActiveControl(null);
                      }}
                      disabled={isLoading}
                      className="flex items-center gap-2.5 px-3 py-2 w-39 mt-2 rounded-2xl transition bg-[var(--sound-button)] text-[var(--font-white)] hover:bg-[#3a3a3a]"
                    >
                      <MessageSquareShare size={20} />
                      <span className="text-lg font-medium">
                        Export Chat
                      </span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Chat Area */}
          <div
            onClick={() => setActiveControl(null)}
            className="flex flex-col justify-end text-center h-[70%] mb-5 w-full overflow-hidden"
          >
            {messages.length === 0 && (
            <div className="mb-2">
              {/* Prompt Question */}
              <p className="text-[var(--font-white)] text-3xl">
                What sound are you imagining today?
              </p>
              
              {/* Helper Text */}
              <p className="text-[var(--font-white)] opacity-50 text-lg mt-2">
                Can't think? Choose a starting point.
              </p>
              
              {/* Idea Grid */}
              <div className="grid grid-cols-2 gap-2 mt-4 max-w-[18rem] mx-auto">
                {currentIdeas.map((idea, index) => (
                  <button
                    key={`${idea}-${index}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectIdea(idea);
                    }}
                    className={`px-2 py-2 bg-[var(--sound-button)] text-[var(--font-white)] opacity-50
                    rounded-xl shadow hover:bg-[#3a3a3a] hover:brightness-110 active:scale-95 active:brightness-95
                    transition-all duration-200 ease-in-out min-h-[40px] flex items-center justify-center
                    text-center text-xs leading-tight
                    ${isShuffling ? 'opacity-60 scale-95' : ''}
                    `}
                    disabled={isShuffling}
                  >
                    {idea}
                  </button>
                ))}
              </div>
              
              {/* Shuffle Button */}
            <div className="flex justify-center mt-4">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  shuffleIdeas();
                }}
                disabled={isShuffling}
                className="flex items-center gap-1 px-3 py-2.5 bg-[var(--sound-button)] text-[var(--font-white)] opacity-50
                  text-xs rounded-xl shadow hover:bg-[#3a3a3a] hover:shadow-md active:scale-95
                  transition-all duration-200 ease-in-out
                  disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span
                  className={`transition-transform duration-400 ${
                    isShuffling ? "animate-spin" : ""
                  }`}
                >
                  <Shuffle className="w-4 h-4" />
                </span>
                {isShuffling ? 'Shuffling...' : 'Shuffle'}
              </button>
            </div>
            </div>
            )}
            <div
              className="flex flex-col gap-2 px-4 py-2 overflow-y-auto scroll-smooth"
              ref={chatRef}
            >
              {/* Chat Boxes */}
              {messages.map((msg, index) => (
                <div key={index} className="flex items-start">
                  <div
                    className={`px-5 py-4 rounded-xl w-full flex items-start gap-4 ${
                      msg.role === 'user'
                        ? 'bg-[var(--background-2)]'
                        : ''
                    } text-[var(--font-white)]`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex-shrink-0 flex items-center h-full">
                      <img
                        src="/src/assets/icon.png"
                        alt="System Icon"
                        className="w-9 h-9 object-contain"
                      />
                    </div>
                    )}
                    <span className="break-words whitespace-pre-wrap w-full text-left overflow-hidden">
                      {msg.text}
                    </span>
                  </div>
                </div>
              ))}
              {isLoading &&(
                <div className="flex items-start">
                  <div
                    className={`px-5 py-4 rounded-xl w-full flex items-start gap-4 text-[var(--font-white)]`}
                  >
                      <div className="flex-shrink-0 flex items-center h-full">
                        <img
                          src="/src/assets/icon.png"
                          alt="System Icon"
                          className="w-9 h-9 object-contain"
                        />
                      </div>

                    <div className="w-full self-center">
                      { progress > 0 ? (
                        // --- WHEN PROGRESS > 0 ---
                        // Show the bar and the percentage text
                        <div className="flex items-center w-full gap-2">
                          {/* 1. The Bar (takes up most of the space) */}
                          <div className="flex-1 bg-[var(--sound-button)] rounded-full h-2.5">
                            <div 
                              className="bg-white h-2.5 rounded-full transition-all duration-300 ease-linear"
                              style={{ width: `${progress}%` }}
                            ></div>
                          </div>
                          
                          {/* 2. The Percentage Text (next to the bar) */}
                          <span className="text-xs text-[var(--font-gray)]">{`${progress}%`}</span>
                        </div>

                      ) : (
                        <div className="flex items-center h-2.5">
                          <span className="text-xs text-[var(--font-gray)]">Generating...</span>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              )}

          {abortMessage && (
            <div className={`text-center mt-5 text-[var(--font-gray)] text-sm transition-all duration-500 ease-in-out ${
              abortMessage ? 'opacity-100 max-h-20' : 'opacity-0 max-h-0 mt-0 mb-0'
            }`}>
              {abortMessage}
            </div>
          )}
            </div>

          </div>

          {/* Prompt Area */}
          <div className="flex flex-col bg-[var(--background-2)] p-4 md:p-5 lg:p-6 gap-3 md:gap-4 lg:gap-5 h-auto lg:h-[17.5%] w-full rounded-2xl md:rounded-3xl overflow-hidden">

            <input
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onClick={() => {setActiveControl(null)
                logEvent ("Clicked prompt area")
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              type="text"
              placeholder={
                messages.length === 0
                  ? "Describe it here. Try 'calm beach waves' or 'birds chirping.'"
                  : "Not quite right? Say what to change—or use the controls."
              }
              className="w-full bg-transparent text-[var(--font-white)] placeholder-[var(--font-gray)] text-base md:text-lg focus:outline-none"
            />

            {/* Controls */}
            <div className="flex justify-between items-center relative z-10">
              <div className="flex gap-1.5 md:gap-2 lg:gap-2.5 flex-wrap">

                {/* Pitch */}
                <button
                  ref={pitchButtonRef}
                  onClick={() => {
                    logEvent("Clicked pitch button");
                    setActiveControl(activeControl === 'pitch' ? null : 'pitch');
                  }}
                  disabled={isLoading}
                  className={`flex items-center gap-2 text-lg font-medium px-4 py-2 rounded-2xl transition ${
                  isLoading
                    ? 'bg-[var(--disabled-button)] text-[#353535] cursor-not-allowed'
                    : isPitchAdjusted
                      ? 'bg-white text-black'
                    : 'bg-[var(--sound-button)] text-[var(--font-white)] hover:bg-[#3a3a3a]'
                }`}
                >
                  <Activity
                    size={20}
                    className={ isLoading? `text-[#353535]` :isPitchAdjusted ? 'text-black' : 'text-[var(--font-white)]'}
                  />
                  Pitch
                </button>

                {/* Loudness */}
                <button
                  ref={loudnessButtonRef}
                  onClick={() => {
                    logEvent("Clicked loudness button");
                    setActiveControl(activeControl === 'loudness' ? null : 'loudness');
                  }}
                    disabled={isLoading}
                    className={`flex items-center gap-2 text-lg font-medium px-4 py-2 rounded-2xl transition ${
                    isLoading
                      ? 'bg-[var(--disabled-button)] text-[#353535] cursor-not-allowed'
                      : isLoudnessAdjusted
                        ? 'bg-white text-black'
                      : 'bg-[var(--sound-button)] text-[var(--font-white)] hover:bg-[#3a3a3a]'
                  }`}
                >
                  <Volume2
                    size={20}
                    className={isLoading?  `text-[#353535]`:isLoudnessAdjusted ? 'text-black' : 'text-[var(--font-white)]'}
                  />
                  Loudness
                </button>

                {/* Duration */}
                <button
                  ref={durationButtonRef}
                  onClick={() => {
                    logEvent("Clicked duration button");
                    setActiveControl(activeControl === 'duration' ? null : 'duration');
                  }}
                    disabled={isLoading}
                  className={`flex items-center gap-2 text-lg font-medium px-4 py-2 rounded-2xl transition ${
                    isLoading
                    ? 'bg-[var(--disabled-button)] text-[#353535] cursor-not-allowed':
                    isDurationAdjusted
                      ? 'bg-white text-black'
                      : 'bg-[var(--sound-button)] text-[var(--font-white)] hover:bg-[#3a3a3a]'
                  }`}
                >
                  <Clock
                    size={20}
                    className={isLoading? `text-[#353535]` : isDurationAdjusted ? 'text-black' : 'text-[var(--font-white)]'}
                  />
                  Duration
                </button>
              </div>

              {/* Submit Arrow / Stop Button */}
              {isLoading ? (
                <button
                  onClick={() => {
                    logEvent("Clicked Stop button");
                    handleAbortGeneration();
                  }}
                  className="p-3 rounded-2xl bg-[var(--sound-button)] hover:bg-[#3a3a3a] text-white transition"
                >
                  <CircleStop size={25} />
                </button>
              ) : (
                <button
                  onClick={() => {
                    logEvent("Clicked Submit button");
                    handleSendMessage();
                  }}
                  disabled={isLoading}
                  className={`p-3 rounded-2xl ${isLoading ? `bg-[var(--disabled-button)]` : `bg-[var(--sound-button)] text-[var(--font-white)] hover:bg-[#3a3a3a] transition`}`}
                >
                  <ArrowUp size={25} className={`${isLoading ? `text-[#353535]` : ``}`} />
                </button>
              )}
            </div>

            {/*Pitch Panel*/}
            {activeControl === 'pitch' && (
              <div
                ref={pitchPanelRef}
                className="absolute left-17 translate-y-[-78%] w-90 p-6 bg-[var(--sound-button)] text-[var(--font-white)] rounded-3xl shadow-xl z-10">
                <div className="flex justify-between items-center mb-3">

                <span className="text-lg font-medium text-[var(--font-white)]">
                  Pitch
                </span>

                {/* Tooltip and Reset */}
                <div className="flex items-center">
                  {activeTooltip === 'pitch' ? (
                    <button
                      onClick={() => setActiveTooltip(null)}
                      className="text-[var(--font-white)] p-2 rounded-xl hover:bg-[#3a3a3a] transition"
                    >
                      <X size={18} />
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={handleResetPitch}
                        disabled={pitch === defaultPitchIndex}
                        aria-disabled={pitch === defaultPitchIndex}
                        className={[
                          "text-[var(--font-white)] p-2 rounded-xl transition",
                          pitch === defaultPitchIndex
                            ? "opacity-40 cursor-not-allowed"
                            : "hover:bg-[#3a3a3a] cursor-pointer"
                        ].join(" ")}
                        title={pitch === defaultPitchIndex ? "Already at default" : "Reset to default"}
                      >
                        <RotateCcw size={16} />
                      </button>
                      <button
                        onClick={() => setActiveTooltip('pitch')}
                        className="text-[var(--font-white)] p-2 rounded-xl hover:bg-[#3a3a3a] transition"
                      >
                        <HelpCircle size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Slider, ticks, labels */}
              <div className="relative w-full h-[70px]">
                {activeTooltip === 'pitch' ? (
                    <p className="text-sm text-[var(--font-gray)]">
                      {tooltips.pitch.text}
                    </p>
                ) : (
                  <>
                    <div style={{"--pad": "19px"}}>
                    <input
                      type="range"
                      min="0"
                      max={pitchOptions.length - 1}
                      step={1}
                      value={pitch}
                      onChange={(e) => {
                        const next = parseInt(e.target.value, 10);
                        setPitch(next);
                        setIsPitchAdjusted(next !== defaultPitchIndex);
                      }}
                      className="absolute left-[var(--pad)] right-[var(--pad)] z-20 appearance-none bg-transparent opacity-0 cursor-pointer"
                    />
                      {/* Slider */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-1">
                        <div className="relative h-2 rounded-full bg-white/15">
                          <div
                            className="absolute left-0 top-0 h-full rounded-full bg-white/40 transition-all duration-200"
                            style={{ width: `${(pitch / (pitchOptions.length - 1)) * 100}%` }}
                          />
                          <div
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2
                                      w-5 h-5 rounded-full bg-white border border-gray-400 shadow-lg z-10 pointer-events-none
                                      transition-all duration-200"
                            style={{ left: `${(pitch / (pitchOptions.length - 1)) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Ticks */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-8">
                        <div className="relative">
                          {pitchOptions.map((_, i) => (
                            <span
                              key={`tick-${i}`}
                              className={`absolute -translate-x-1/2 w-[2px] h-[10px] rounded-full pointer-events-none ${
                                i === pitch ? "bg-white/90" : "bg-white/25"
                              }`}
                              style={{ left: `${(i / (pitchOptions.length - 1)) * 100}%` }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Labels */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-13">
                        <div className="relative">
                          {pitchOptions.map((option, i) => (
                            <button
                              key={`label-${option}`}
                              type="button"
                              onClick={() => {
                                setPitch(i);
                                setIsPitchAdjusted(i !== defaultPitchIndex);
                              }}
                              className={`absolute -translate-x-1/2 leading-none tracking-tight text-[13px] ${
                                i === pitch ? "text-white font-medium" : "text-white/60"
                              }`}
                              style={{ left: `${(i / (pitchOptions.length - 1)) * 100}%` }}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
              </div>
            )}

            {/*Loudness Panel*/}
            {activeControl === 'loudness' && (
              <div
                ref={loudnessPanelRef}
                className="absolute left-45 translate-y-[-78%] w-100 p-6 bg-[var(--sound-button)] text-[var(--font-white)] rounded-3xl shadow-xl z-10">
                <div className="flex justify-between items-center mb-3">

                <span className="text-lg font-medium text-[var(--font-white)]">
                  Loudness
                </span>

                {/* Tooltip and Reset */}
                <div className="flex items-center">
                  {activeTooltip === 'loudness' ? (
                    <button
                      onClick={() => setActiveTooltip(null)}
                      className="text-[var(--font-white)] p-2 rounded-xl hover:bg-[#3a3a3a] transition"
                    >
                      <X size={18} />
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={handleResetLoudness}
                        disabled={loudness === defaultLoudnessIndex}
                        aria-disabled={loudness === defaultLoudnessIndex}
                        className={[
                          "text-[var(--font-white)] p-2 rounded-xl transition",
                          loudness === defaultLoudnessIndex
                            ? "opacity-40 cursor-not-allowed"
                            : "hover:bg-[#3a3a3a] cursor-pointer"
                        ].join(" ")}
                        title={loudness === defaultLoudnessIndex ? "Already at default" : "Reset to default"}
                      >
                        <RotateCcw size={16} />
                      </button>
                      <button
                        onClick={() => setActiveTooltip('loudness')}
                        className="text-[var(--font-white)] p-2 rounded-xl hover:bg-[#3a3a3a] transition"
                      >
                        <HelpCircle size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Slider, ticks, labels */}
                <div className="relative w-[340px] h-[70px]">
                  {activeTooltip === 'loudness' ? (
                    <p className="text-sm text-[var(--font-gray)]">
                      {tooltips.loudness.text}
                      </p>
                  ) : (
                  <>
                    <div style={{ "--pad": "19px" }}>
                      <input
                        type="range"
                        min="0"
                        max={loudnessOptions.length - 1}
                        step={1}
                        value={loudness}
                        onChange={(e) => {
                          const next = parseInt(e.target.value, 10);
                          setLoudness(next);
                          setIsLoudnessAdjusted(next !== defaultLoudnessIndex);
                        }}
                        aria-label="Loudness"
                        className="absolute left-[var(--pad)] right-[var(--pad)] z-20 appearance-none bg-transparent opacity-0 cursor-pointer"
                      />

                      {/* Slider */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-1">
                        <div className="relative h-2 rounded-full bg-white/15">
                          <div
                            className="absolute left-0 top-0 h-full rounded-full bg-white/40 transition-all duration-200"
                            style={{ width: `${(loudness / (loudnessOptions.length - 1)) * 100}%` }}
                          />
                          <div
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2
                                      w-5 h-5 rounded-full bg-white border border-gray-400 shadow-lg z-10 pointer-events-none
                                      transition-all duration-200"
                            style={{ left: `${(loudness / (loudnessOptions.length - 1)) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Ticks */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-8">
                        <div className="relative">
                          {loudnessOptions.map((_, i) => (
                            <span
                              key={`loud-tick-${i}`}
                              className={`absolute -translate-x-1/2 w-[2px] h-[10px] rounded-full pointer-events-none ${
                                i === loudness ? "bg-white/90" : "bg-white/25"
                              }`}
                              style={{ left: `${(i / (loudnessOptions.length - 1)) * 100}%` }}
                            />
                          ))}
                        </div>
                      </div>
                          
                      {/* Labels */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-13">
                        <div className="relative">
                          {loudnessOptions.map((option, i) => (
                            <button
                              key={`loud-label-${option}`}
                              type="button"
                              onClick={() => {
                                setLoudness(i);
                                setIsLoudnessAdjusted(i !== defaultLoudnessIndex);
                              }}
                              className={`absolute -translate-x-1/2 whitespace-nowrap leading-none tracking-tight text-[13px] ${
                                i === loudness ? "text-white font-medium" : "text-white/60"
                              }`}
                              style={{ left: `${(i / (loudnessOptions.length - 1)) * 100}%` }}
                              aria-pressed={i === loudness}
                              aria-label={`Set Loudness to ${option}`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
                </div>
              </div>
            )}

                  
            {/*Duration Panel*/}
            {activeControl === 'duration' && (
              <div
                ref={durationPanelRef}
                className="absolute left-82.5 translate-y-[-78%] w-90 p-6 bg-[var(--sound-button)] text-[var(--font-white)] rounded-3xl shadow-xl z-10">
                <div className="flex justify-between items-center mb-3">
                  
                  <span className="text-lg font-medium text-[var(--font-white)]">
                    Duration
                  </span>

                  {/* Tooltip and Reset */}
                  <div className="flex items-center">
                    {activeTooltip === "duration" ? (
                      <button
                        onClick={() => setActiveTooltip(null)}
                        className="text-[var(--font-white)] p-2 rounded-xl hover:bg-[#3a3a3a] transition"
                      >
                        <X size={18} />
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={handleResetDuration}
                          disabled={duration === defaultDurationIndex}
                          aria-disabled={duration === defaultDurationIndex}
                          className={[
                            "text-[var(--font-white)] p-2 rounded-xl transition",
                            duration === defaultDurationIndex
                              ? "opacity-40 cursor-not-allowed"
                              : "hover:bg-[#3a3a3a] cursor-pointer"
                          ].join(" ")}
                          title={duration === defaultDurationIndex ? "Already at default" : "Reset to default"}
                        >
                          <RotateCcw size={16} />
                        </button>
                        <button
                          onClick={() => setActiveTooltip('duration')}
                          className="text-[var(--font-white)] p-2 rounded-xl hover:bg-[#3a3a3a] transition"
                        >
                          <HelpCircle size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Slider, ticks, and labels */}
                <div className="relative w-full h-[70px]">
                  {activeTooltip === "duration" ? (
                    <p className="text-sm text-[var(--font-gray)]">
                      {tooltips?.duration?.text}
                    </p>
                  ) : (
                    <>
                    <div style={{"--pad": "19px"}}>
                      <input
                      type="range"
                      min="0"
                      max={durationOptions.length - 1}
                      step={1}
                      value={duration}
                      onChange={(e) => {
                        const next = parseInt(e.target.value, 10);
                        setDuration(next);
                        setIsDurationAdjusted(next !== defaultDurationIndex);
                      }}
                      className="absolute left-[var(--pad)] right-[var(--pad)] z-20 appearance-none bg-transparent opacity-0 cursor-pointer"
                    />

                      {/* Slider */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-1">
                        <div className="relative h-2 rounded-full bg-white/15">
                          <div
                            className="absolute left-0 top-0 h-full rounded-full bg-white/40 transition-all duration-200"
                            style={{ width: `${(duration / (durationOptions.length - 1)) * 100}%` }}
                          />
                          <div
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2
                                      w-5 h-5 rounded-full bg-white border border-gray-400 shadow-lg z-10 pointer-events-none
                                      transition-all duration-200"
                            style={{ left: `${(duration / (durationOptions.length - 1)) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Ticks */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-8">
                        <div className="relative">
                          {durationOptions.map((_, i) => (
                            <span
                              key={`tick-${i}`}
                              className={`absolute -translate-x-1/2 w-[2px] h-[10px] rounded-full pointer-events-none ${
                                i === duration ? "bg-white/90" : "bg-white/25"
                              }`}
                              style={{ left: `${(i / (durationOptions.length - 1)) * 100}%` }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Labels */}
                      <div className="absolute left-[var(--pad)] right-[var(--pad)] top-13">
                        <div className="relative">
                          {durationOptions.map((option, i) => {
                            // only show 5, and 10
                            if (![5, 10].includes(option)) return null;

                            return (
                              <button
                                key={`label-${option}`}
                                type="button"
                                onClick={() => {
                                  setDuration(i); // i is the index in the full array
                                  setIsDurationAdjusted(i !== defaultDurationIndex);
                                }}
                                className={`absolute -translate-x-1/2 leading-none tracking-tight text-[13px] ${
                                  i === duration ? "text-white font-medium" : "text-white/60"
                                }`}
                                style={{ left: `${(i / (durationOptions.length - 1)) * 100}%` }}
                              >
                                {option}s
                              </button>
                            );
                          })}
                        </div>
                      </div>


                    </div>
                    </>
                  )}
                </div>
              </div>
            )}

            
            {/* Export Modal Panel */}
            {exportStatus === 'ready' && (
              <div className='fixed inset-0 flex items-center justify-center bg-black/65 z-50'>
                <div className='bg-[var(--background-2)] p-10 rounded-2xl flex flex-col gap-4 text-center shadow-xl w-130'>
                  <div>
                    <p className="text-[var(--font-white)] text-2xl font-medium mb-2">
                      {exportStatus === 'ready' ? 'Your audio is ready to be downloaded.'
                      :"O-VR Hear successfully retrieved the audio"}
                    </p>
                    <p className="text-[var(--font-gray)] text-base">
                      {exportStatus === 'ready'
                        ? 'In O-VR Hear lobby, select "Import from Hearsona"'
                        : `This panel will auto close in ${countdown} seconds.`}
                    </p>
                  </div>
                  <div className="flex items-center justify-center">
                    <div className="relative">
                      {/* Background icon (RectangleGoggles) */}
                      <RectangleGoggles className="w-30 h-30 text-[var(--font-gray)]" />
                      
                      {/* Foreground loader (PuffLoader) - positioned in front */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <PuffLoader
                          size={100}
                          color="#ffffff"
                        />
                      </div>
                    </div>
                  </div>
                  <button
                      onClick={() => {
                      setExportStatus('idle')}}
                      className="bg-[var(--background-3)] text-[var(--font-white)] px-4 py-2 rounded-xl hover:bg-red-800 transition"
                    >
                      Close
                    </button>
                </div>

              </div>

            )}

            {/* Start Over Confirmation Panel */}
            {showConfirm && (
              <div className="fixed inset-0 flex items-center justify-center bg-black/65 z-50">
                <div className="bg-[var(--background-2)] p-10 rounded-2xl text-center shadow-xl w-110">
                  <p className="text-[var(--font-white)] text-xl font-medium mb-4">
                    Are you sure you want to start over?
                  </p>
                  <p className="text-[var(--font-gray)] text-base mb-8">
                    This will clear all chat history and audio versions.
                  </p>
                  <div className="flex justify-center gap-4">
                    <button
                      onClick={() => {
                        logEvent ("Clicked start over button")
                        handleStartOver();
                      }}
                      className="bg-[var(--background-3)] text-[var(--font-white)] px-4 py-2 rounded-xl hover:bg-red-700 transition"
                    >
                      Start Over
                    </button>
                    <button
                      onClick={() => setShowConfirm(false)}
                      className="bg-[var(--background-3)] text-[var(--font-white)] px-4 py-2 rounded-xl hover:bg-[#3a3a3a] transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Right Panel */}
        <div
          className="rounded-2xl md:rounded-3xl p-4 md:p-6 overflow-y-auto w-full lg:w-[50%] bg-[var(--background-2)] scroll-smooth mt-4 lg:mt-0"
          ref={versionRef}
          onClick={() => setActiveControl(null)}
        >
          <VersionsComponent expandedVersion={expandedVersion} setExpandedVersion={setExpandedVersion} versions={versions} exportFunction={audioExport} logEvent={logEvent} />
      </div>
      </div>
    </div>
  )
}

export default MainApplication