import {
  CheckCircle2,
  CloudOff,
  Info,
  LoaderCircle
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessGate } from "./components/AccessGate";
import { Shell, type SyncVisualState } from "./components/Shell";
import { BuilderPage } from "./pages/BuilderPage";
import { ChapterPage } from "./pages/ChapterPage";
import { FavoritesPage } from "./pages/FavoritesPage";
import { HomePage } from "./pages/HomePage";
import { PaperPage } from "./pages/PaperPage";
import { SettingsPage } from "./pages/SettingsPage";
import { WrongBookPage } from "./pages/WrongBookPage";
import {
  createEmptyProgress,
  loadWorkspace,
  mergeProgress,
  saveWorkspace,
  type StoredWorkspace
} from "./lib/progress";
import {
  ApiError,
  authenticate,
  conflictSession,
  syncProgress
} from "./lib/sync";
import type {
  ProgressState,
  Route
} from "./types";

const SESSION_KEY = "ny-study:session";

interface StoredSession {
  code: string;
  label: string;
  slot: string;
}

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    return parsed?.code && parsed.slot ? parsed : null;
  } catch {
    return null;
  }
}

function writeSession(session: StoredSession | null) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  if (clean.startsWith("chapter/")) {
    const chapter = Number(clean.split("/")[1]);
    if (chapter >= 1 && chapter <= 7) return { name: "chapter", chapter };
  }
  if (clean === "builder") return { name: "builder" };
  if (clean === "paper") return { name: "paper" };
  if (clean === "wrong") return { name: "wrong" };
  if (clean === "favorites") return { name: "favorites" };
  if (clean === "settings") return { name: "settings" };
  return { name: "home" };
}

function routeHash(route: Route): string {
  if (route.name === "chapter") return `#/chapter/${route.chapter}`;
  if (route.name === "home") return "#/home";
  return `#/${route.name}`;
}

function timeLabel(timestamp: number | null): string {
  if (!timestamp) return "已保存在本机";
  return `已同步 ${new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(timestamp))}`;
}

export default function App() {
  const [auth, setAuth] = useState<StoredSession | null>(null);
  const [workspace, setWorkspace] = useState<StoredWorkspace | null>(null);
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState<Route>(() =>
    parseRoute(window.location.hash)
  );
  const [online, setOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "info" | "success" | "error";
  } | null>(null);

  const workspaceRef = useRef<StoredWorkspace | null>(null);
  const authRef = useRef<StoredSession | null>(null);
  const syncingRef = useRef(false);

  const notify = useCallback(
    (message: string, tone: "info" | "success" | "error" = "info") => {
      setToast({ id: Date.now(), message, tone });
    },
    []
  );

  const installWorkspace = useCallback((next: StoredWorkspace) => {
    workspaceRef.current = next;
    setWorkspace(next);
    saveWorkspace(next);
  }, []);

  const hydrateSession = useCallback(
    async (code: string, allowFallback = false) => {
      const response = await authenticate(code);
      const session: StoredSession = {
        code,
        label: response.label,
        slot: response.slot
      };
      const existing = loadWorkspace(response.slot);
      let progress: ProgressState;
      let dirty: boolean;

      if (existing && response.progress) {
        progress = mergeProgress(existing.progress, response.progress);
        dirty =
          existing.dirty ||
          existing.progress.updatedAt > response.progress.updatedAt;
      } else if (existing) {
        progress = existing.progress;
        dirty = existing.dirty;
      } else if (response.progress) {
        progress = response.progress;
        dirty = false;
      } else {
        progress = createEmptyProgress(response.slot);
        dirty = false;
      }

      progress = { ...progress, slot: response.slot };
      const next: StoredWorkspace = {
        progress,
        baseSha: response.sha,
        dirty,
        dirtySince: dirty ? Date.now() : null,
        lastSyncAt:
          existing?.lastSyncAt ?? (response.progress ? Date.now() : null)
      };
      authRef.current = session;
      setAuth(session);
      writeSession(session);
      installWorkspace(next);
      setSyncError("");
      setBooting(false);
    },
    [installWorkspace]
  );

  useEffect(() => {
    let active = true;
    async function boot() {
      const saved = readSession();
      if (!saved) {
        if (active) setBooting(false);
        return;
      }

      const cached = loadWorkspace(saved.slot);
      if (!navigator.onLine && cached) {
        authRef.current = saved;
        setAuth(saved);
        installWorkspace(cached);
        setBooting(false);
        return;
      }

      try {
        await hydrateSession(saved.code);
      } catch (reason) {
        if (!active) return;
        if (cached && !(reason instanceof ApiError && reason.status === 401)) {
          authRef.current = saved;
          setAuth(saved);
          installWorkspace(cached);
        } else {
          writeSession(null);
          setSyncError(
            reason instanceof Error ? reason.message : "无法连接到同步服务"
          );
        }
        setBooting(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, [hydrateSession, installWorkspace]);

  useEffect(() => {
    function updateRoute() {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);

  useEffect(() => {
    function handleOnline() {
      setOnline(true);
    }
    function handleOffline() {
      setOnline(false);
    }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!workspace) return;
    const root = document.documentElement;
    root.dataset.theme = workspace.progress.settings.theme;
    root.dataset.fontScale = workspace.progress.settings.fontScale;
  }, [workspace?.progress.settings]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate = useCallback((next: Route) => {
    const hash = routeHash(next);
    if (window.location.hash === hash) {
      setRoute(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.location.hash = hash;
    }
  }, []);

  const updateProgress = useCallback(
    (updater: (progress: ProgressState) => ProgressState) => {
      const current = workspaceRef.current;
      if (!current) return;
      const progress = updater(current.progress);
      if (progress === current.progress) return;
      const now = Date.now();
      const next: StoredWorkspace = {
        ...current,
        progress,
        dirty: true,
        dirtySince: current.dirtySince ?? now
      };
      installWorkspace(next);
    },
    [installWorkspace]
  );

  const flushSync = useCallback(
    async (force = false) => {
      const session = authRef.current;
      const current = workspaceRef.current;
      if (!session || !current) return;
      if (!force && !current.dirty) return;
      if (!navigator.onLine) {
        setSyncError("当前处于离线状态");
        if (force) throw new Error("当前处于离线状态，联网后会自动同步");
        return;
      }
      if (syncingRef.current) return;

      syncingRef.current = true;
      setSyncing(true);
      setSyncError("");
      try {
        let response;
        try {
          response = await syncProgress(
            session.code,
            current.progress,
            current.baseSha
          );
        } catch (reason) {
          if (reason instanceof ApiError && reason.status === 409) {
            const remote = conflictSession(reason.payload);
            if (!remote) throw reason;
            const merged = mergeProgress(current.progress, remote.progress);
            const mergedWorkspace: StoredWorkspace = {
              ...current,
              progress: { ...merged, slot: session.slot },
              baseSha: remote.sha,
              dirty: true,
              dirtySince: current.dirtySince ?? Date.now()
            };
            installWorkspace(mergedWorkspace);
            response = await syncProgress(
              session.code,
              mergedWorkspace.progress,
              remote.sha
            );
          } else {
            throw reason;
          }
        }

        const latest = workspaceRef.current;
        if (!latest) return;
        const done: StoredWorkspace = {
          ...latest,
          baseSha: response.sha,
          dirty: false,
          dirtySince: null,
          lastSyncAt: Date.now()
        };
        installWorkspace(done);
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "云端同步失败";
        setSyncError(message);
        if (force) throw reason;
      } finally {
        syncingRef.current = false;
        setSyncing(false);
      }
    },
    [installWorkspace]
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = workspaceRef.current;
      if (
        current?.dirty &&
        navigator.onLine &&
        current.dirtySince &&
        Date.now() - current.dirtySince >= 55_000
      ) {
        void flushSync(false);
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [flushSync]);

  useEffect(() => {
    function handleVisibility() {
      const current = workspaceRef.current;
      if (
        document.visibilityState === "hidden" &&
        current?.dirty &&
        current.dirtySince &&
        Date.now() - current.dirtySince >= 55_000
      ) {
        void flushSync(false);
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [flushSync]);

  const syncVisual = useMemo<SyncVisualState>(() => {
    if (!online) return { state: "offline", label: "离线，保存在本机" };
    if (syncing) return { state: "syncing", label: "正在同步" };
    if (syncError) return { state: "error", label: "同步失败，稍后重试" };
    if (workspace?.dirty) return { state: "dirty", label: "待同步（1 分钟内）" };
    return {
      state: "clean",
      label: timeLabel(workspace?.lastSyncAt ?? null)
    };
  }, [online, syncError, syncing, workspace?.dirty, workspace?.lastSyncAt]);

  function logout() {
    writeSession(null);
    authRef.current = null;
    setAuth(null);
    setWorkspace(null);
    workspaceRef.current = null;
    window.location.hash = "#/home";
  }

  const handleAuthenticate = useCallback(
    async (code: string) => {
      await hydrateSession(code);
    },
    [hydrateSession]
  );

  if (booting) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">
          <LoaderCircle className="spin" size={28} />
        </div>
        <p>正在载入你的学习空间…</p>
      </div>
    );
  }

  if (!auth || !workspace) {
    return (
      <>
        <AccessGate onAuthenticate={handleAuthenticate} />
        {syncError && (
          <div className="global-error-banner">
            <CloudOff size={16} /> {syncError}
          </div>
        )}
      </>
    );
  }

  const toggleTheme = () =>
    updateProgress((current) => ({
      ...current,
      settings: {
        ...current.settings,
        theme: current.settings.theme === "dark" ? "light" : "dark"
      },
      updatedAt: Date.now()
    }));

  let content;
  if (route.name === "home") {
    content = (
      <HomePage progress={workspace.progress} onNavigate={navigate} />
    );
  } else if (route.name === "chapter") {
    content = (
      <ChapterPage
        chapterId={route.chapter}
        progress={workspace.progress}
        updateProgress={updateProgress}
        onNavigate={navigate}
        onNotify={(message) => notify(message)}
      />
    );
  } else if (route.name === "builder") {
    content = (
      <BuilderPage
        progress={workspace.progress}
        updateProgress={updateProgress}
        onNavigate={navigate}
        onNotify={(message) => notify(message)}
      />
    );
  } else if (route.name === "paper") {
    content = (
      <PaperPage
        progress={workspace.progress}
        updateProgress={updateProgress}
        onNavigate={navigate}
        onNotify={(message) => notify(message)}
      />
    );
  } else if (route.name === "wrong") {
    content = (
      <WrongBookPage
        progress={workspace.progress}
        updateProgress={updateProgress}
        onNavigate={navigate}
        onNotify={(message) => notify(message)}
      />
    );
  } else if (route.name === "favorites") {
    content = (
      <FavoritesPage
        progress={workspace.progress}
        updateProgress={updateProgress}
        onNavigate={navigate}
        onNotify={(message) => notify(message)}
      />
    );
  } else {
    content = (
      <SettingsPage
        progress={workspace.progress}
        memberLabel={auth.label}
        slot={auth.slot}
        sync={syncVisual}
        lastSyncAt={workspace.lastSyncAt}
        updateProgress={updateProgress}
        onManualSync={async () => {
          await flushSync(true);
        }}
        onLogout={logout}
        onNotify={(message) => notify(message)}
      />
    );
  }

  return (
    <>
      <Shell
        route={route}
        memberLabel={auth.label}
        slot={auth.slot}
        sync={syncVisual}
        theme={workspace.progress.settings.theme}
        onThemeToggle={toggleTheme}
        onNavigate={navigate}
      >
        {content}
      </Shell>
      {toast && (
        <div className={`toast toast-${toast.tone}`} key={toast.id}>
          {toast.tone === "success" ? (
            <CheckCircle2 size={18} />
          ) : toast.tone === "error" ? (
            <CloudOff size={18} />
          ) : (
            <Info size={18} />
          )}
          {toast.message}
        </div>
      )}
    </>
  );
}
