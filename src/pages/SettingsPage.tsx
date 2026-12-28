import {
  AlertTriangle,
  Check,
  Cloud,
  CloudUpload,
  Download,
  FileJson,
  HardDrive,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserRound
} from "lucide-react";
import { ChangeEvent, useRef, useState } from "react";
import type { SyncVisualState } from "../components/Shell";
import {
  createEmptyProgress,
  mergeProgress,
  updateSettings
} from "../lib/progress";
import type {
  ProgressState,
  UserSettings
} from "../types";

interface SettingsPageProps {
  progress: ProgressState;
  memberLabel: string;
  slot: string;
  sync: SyncVisualState;
  lastSyncAt: number | null;
  updateProgress: (updater: (progress: ProgressState) => ProgressState) => void;
  onManualSync: () => Promise<void>;
  onLogout: () => void;
  onNotify: (message: string) => void;
}

function formatTime(timestamp: number | null): string {
  if (!timestamp) return "尚未同步";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date(timestamp));
}

export function SettingsPage({
  progress,
  memberLabel,
  slot,
  sync,
  lastSyncAt,
  updateProgress,
  onManualSync,
  onLogout,
  onNotify
}: SettingsPageProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const branch = slot;
  const counts = {
    wrong: Object.keys(progress.wrongBook).length,
    favorites: Object.keys(progress.favorites).length,
    answered: Object.values(progress.chapters).reduce(
      (sum, chapter) =>
        sum +
        Object.values(chapter.answers).filter(
          (record) => record.correct !== undefined
        ).length,
      0
    )
  };

  async function manualSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      await onManualSync();
      onNotify("当前进度已同步到云端");
    } catch (reason) {
      onNotify(
        reason instanceof Error ? reason.message : "同步失败，请稍后重试"
      );
    } finally {
      setSyncing(false);
    }
  }

  function exportProgress() {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    anchor.href = url;
    anchor.download = `${slot}-${date}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    onNotify("已导出当前存档");
  }

  async function importProgress(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text()) as ProgressState;
      if (
        payload?.version !== 1 ||
        !payload.chapters ||
        !payload.wrongBook ||
        !payload.favorites
      ) {
        throw new Error("存档格式不正确");
      }
      updateProgress((current) => mergeProgress(current, payload));
      onNotify("存档已合并到当前进度，稍后自动同步");
    } catch (reason) {
      onNotify(reason instanceof Error ? reason.message : "导入失败");
    }
  }

  function resetProfile() {
    updateProgress((current) => {
      const fresh = createEmptyProgress(slot);
      return {
        ...fresh,
        deviceId: current.deviceId,
        settings: current.settings
      };
    });
    setConfirmReset(false);
    onNotify("当前存档已清空，其他成员不受影响");
  }

  function changeSetting<K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K]
  ) {
    updateProgress((current) => updateSettings(current, { [key]: value }));
  }

  return (
    <div className="page settings-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <HardDrive size={15} /> 存档管理
          </p>
          <h1>进度与设置</h1>
          <p>当前设备即时保存，联网后最多每分钟向你的独立云端存档提交一次变化。</p>
        </div>
      </header>

      <div className="settings-layout">
        <div className="settings-main">
          <section className="settings-card profile-card">
            <div className="profile-avatar-large">{memberLabel.slice(-1)}</div>
            <div className="profile-details">
              <p className="eyebrow">当前成员</p>
              <h2>{memberLabel}</h2>
              <span>
                <UserRound size={14} /> 独立存档：{slot.replace("backup-", "备份")}
              </span>
            </div>
            <div className="profile-counts">
              <span>
                <strong>{counts.answered}</strong> 章节已答
              </span>
              <span>
                <strong>{counts.wrong}</strong> 错题
              </span>
              <span>
                <strong>{counts.favorites}</strong> 收藏
              </span>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-heading">
              <span className="settings-icon cloud">
                <Cloud size={20} />
              </span>
              <div>
                <h2>云端同步</h2>
                <p>三个成员分别写入独立分支，互不覆盖。</p>
              </div>
              <span className={`sync-status-badge sync-${sync.state}`}>
                {sync.label}
              </span>
            </div>
            <div className="sync-info-grid">
              <div>
                <small>云端分支</small>
                <strong>{branch}</strong>
              </div>
              <div>
                <small>最近同步</small>
                <strong>{formatTime(lastSyncAt)}</strong>
              </div>
              <div>
                <small>存储方式</small>
                <strong>本机 + 私有仓库</strong>
              </div>
            </div>
            <div className="settings-actions-row">
              <button
                className="button button-primary"
                disabled={syncing}
                onClick={manualSync}
              >
                <RefreshCw className={syncing ? "spin" : ""} size={17} />
                {syncing ? "正在同步" : "立即同步"}
              </button>
              <p>只有进度发生变化时才上传，避免产生无意义的提交。</p>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-heading">
              <span className="settings-icon appearance">
                {progress.settings.theme === "dark" ? (
                  <Moon size={20} />
                ) : (
                  <Sun size={20} />
                )}
              </span>
              <div>
                <h2>阅读外观</h2>
                <p>设置只保存在当前成员的独立存档中。</p>
              </div>
            </div>
            <div className="preference-row">
              <div>
                <strong>主题模式</strong>
                <small>适合白天或夜间学习</small>
              </div>
              <div className="choice-pills">
                <button
                  className={
                    progress.settings.theme === "light" ? "active" : ""
                  }
                  onClick={() => changeSetting("theme", "light")}
                >
                  <Sun size={15} /> 浅色
                </button>
                <button
                  className={
                    progress.settings.theme === "dark" ? "active" : ""
                  }
                  onClick={() => changeSetting("theme", "dark")}
                >
                  <Moon size={15} /> 深色
                </button>
              </div>
            </div>
            <div className="preference-row">
              <div>
                <strong>题目字号</strong>
                <small>手机与平板阅读更舒适</small>
              </div>
              <div className="choice-pills">
                {[
                  ["normal", "标准"],
                  ["large", "稍大"],
                  ["xlarge", "大号"]
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={
                      progress.settings.fontScale === value ? "active" : ""
                    }
                    onClick={() =>
                      changeSetting(
                        "fontScale",
                        value as UserSettings["fontScale"]
                      )
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-heading">
              <span className="settings-icon backup">
                <FileJson size={20} />
              </span>
              <div>
                <h2>手动备份与恢复</h2>
                <p>可随时下载 JSON 文件，作为云端备份之外的额外副本。</p>
              </div>
            </div>
            <div className="backup-actions">
              <button className="button button-secondary" onClick={exportProgress}>
                <Download size={17} /> 导出当前存档
              </button>
              <button
                className="button button-secondary"
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={17} /> 导入并合并
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={importProgress}
              />
            </div>
          </section>

          <section className="settings-card danger-zone">
            <div className="settings-card-heading">
              <span className="settings-icon danger">
                <AlertTriangle size={20} />
              </span>
              <div>
                <h2>危险操作</h2>
                <p>清空当前成员的本地与云端当前进度，不影响另外两份存档。</p>
              </div>
            </div>
            <div className="danger-actions">
              <button
                className="button button-danger-soft"
                onClick={() => setConfirmReset(true)}
              >
                <Trash2 size={16} /> 清空当前存档
              </button>
              <button className="button button-ghost" onClick={onLogout}>
                <LogOut size={16} /> 退出当前访问码
              </button>
            </div>
          </section>
        </div>

        <aside className="settings-side">
          <section className="security-card">
            <span className="security-icon">
              <ShieldCheck size={27} />
            </span>
            <h2>进度更安全</h2>
            <ul>
              <li>
                <Check size={15} /> GitHub Token 仅保存在同步服务端
              </li>
              <li>
                <Check size={15} /> 成员之间使用不同访问码与备份分支
              </li>
              <li>
                <Check size={15} /> 离线时继续保存在本机，联网后自动补传
              </li>
              <li>
                <Check size={15} /> 每分钟最多提交一次，空进度不产生提交
              </li>
            </ul>
          </section>
          <section className="sync-flow-card">
            <p className="eyebrow">同步过程</p>
            <div>
              <span>当前设备</span>
              <CloudUpload size={18} />
              <span>安全中转</span>
              <Cloud size={18} />
              <span>{slot}</span>
            </div>
            <p>
              所有错题、收藏、章节断点和自由组卷都会保存在同一份独立存档中。
            </p>
          </section>
        </aside>
      </div>

      {confirmReset && (
        <div className="modal-backdrop" onMouseDown={() => setConfirmReset(false)}>
          <section
            className="confirm-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <span className="confirm-icon">
              <AlertTriangle size={25} />
            </span>
            <p className="eyebrow">请再次确认</p>
            <h2>清空“{memberLabel}”的当前存档？</h2>
            <p>
              章节进度、错题本、收藏夹和当前自由组卷都会被清空。云端的
              {slot} 分支仍保留旧版本提交历史，但新同步会写入空进度；另外两位成员完全不受影响。
            </p>
            <div>
              <button
                className="button button-secondary"
                onClick={() => setConfirmReset(false)}
              >
                取消
              </button>
              <button
                className="button button-danger"
                onClick={resetProfile}
              >
                确认清空
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
