import {
  Bookmark,
  ChevronRight,
  Cloud,
  CloudOff,
  Home,
  LibraryBig,
  LoaderCircle,
  Moon,
  RotateCcw,
  Settings,
  Shuffle,
  Sun,
  WifiOff
} from "lucide-react";
import type { ReactNode } from "react";
import type { Route } from "../types";

export type SyncVisualState =
  | { state: "clean"; label: string }
  | { state: "dirty"; label: string }
  | { state: "syncing"; label: string }
  | { state: "error"; label: string }
  | { state: "offline"; label: string };

interface ShellProps {
  route: Route;
  memberLabel: string;
  slot: string;
  sync: SyncVisualState;
  theme: "light" | "dark";
  onThemeToggle: () => void;
  onNavigate: (route: Route) => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  route: Route;
  label: string;
  icon: typeof Home;
  key: string;
}> = [
  { route: { name: "home" }, label: "学习首页", icon: Home, key: "home" },
  { route: { name: "builder" }, label: "自由组卷", icon: Shuffle, key: "builder" },
  { route: { name: "wrong" }, label: "错题本", icon: RotateCcw, key: "wrong" },
  { route: { name: "favorites" }, label: "收藏夹", icon: Bookmark, key: "favorites" },
  { route: { name: "settings" }, label: "进度与设置", icon: Settings, key: "settings" }
];

function routeKey(route: Route): string {
  if (route.name === "home") return "home";
  if (route.name === "chapter" || route.name === "paper") return "chapter";
  return route.name;
}

function SyncIcon({ state }: { state: SyncVisualState["state"] }) {
  if (state === "syncing") return <LoaderCircle className="spin" size={15} />;
  if (state === "offline") return <WifiOff size={15} />;
  if (state === "error") return <CloudOff size={15} />;
  if (state === "dirty") return <Cloud size={15} />;
  return <Cloud size={15} />;
}

export function Shell({
  route,
  memberLabel,
  slot,
  sync,
  theme,
  onThemeToggle,
  onNavigate,
  children
}: ShellProps) {
  const active = routeKey(route);

  return (
    <div className="app-shell">
      <aside className="desktop-sidebar">
        <button
          className="brand-lockup sidebar-brand"
          onClick={() => onNavigate({ name: "home" })}
        >
          <span className="brand-mark">
            <LibraryBig size={21} />
          </span>
          <span>
            <strong>新年研习</strong>
            <small>系统复习空间</small>
          </span>
        </button>

        <nav className="sidebar-nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={active === item.key ? "active" : ""}
                onClick={() => onNavigate(item.route)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {active === item.key && <ChevronRight size={15} />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-account">
          <div className="avatar">{memberLabel.slice(-1)}</div>
          <div>
            <strong>{memberLabel}</strong>
            <small>{slot.replace("backup-", "独立存档 ")}</small>
          </div>
          <button
            className="icon-button"
            onClick={onThemeToggle}
            aria-label={theme === "dark" ? "切换为浅色主题" : "切换为深色主题"}
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </aside>

      <div className="app-stage">
        <header className="mobile-topbar">
          <button
            className="brand-lockup"
            onClick={() => onNavigate({ name: "home" })}
          >
            <span className="brand-mark">
              <LibraryBig size={19} />
            </span>
            <strong>新年研习</strong>
          </button>
          <div className="mobile-topbar-actions">
            <span
              className={`sync-pill sync-${sync.state}`}
              title={sync.label}
              aria-label={sync.label}
            >
              <SyncIcon state={sync.state} />
              <span className="sync-pill-text">{sync.label}</span>
            </span>
            <button
              className="icon-button"
              onClick={onThemeToggle}
              aria-label={theme === "dark" ? "切换为浅色主题" : "切换为深色主题"}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <div className="desktop-top-status">
          <span className={`sync-pill sync-${sync.state}`}>
            <SyncIcon state={sync.state} />
            {sync.label}
          </span>
        </div>

        <main className="page-stage">{children}</main>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              className={active === item.key ? "active" : ""}
              onClick={() => onNavigate(item.route)}
            >
              <Icon size={20} />
              <span>{item.label.replace("学习", "").replace("进度与", "")}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
