import { FormEvent, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  KeyRound,
  LibraryBig,
  LoaderCircle
} from "lucide-react";

interface AccessGateProps {
  onAuthenticate: (code: string) => Promise<void>;
  savedCode?: string;
}

export function AccessGate({ onAuthenticate, savedCode }: AccessGateProps) {
  const [code, setCode] = useState(savedCode ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!code.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      await onAuthenticate(code.trim());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "访问码验证失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="gate-shell">
      <div className="gate-atmosphere gate-atmosphere-one" />
      <div className="gate-atmosphere gate-atmosphere-two" />
      <main className="gate-layout">
        <section className="gate-intro">
          <div className="brand-lockup brand-lockup-large">
            <span className="brand-mark">
              <LibraryBig size={25} />
            </span>
            <span>新年研习</span>
          </div>
          <p className="eyebrow">专属学习空间</p>
          <h1>
            把每一次作答，
            <br />
            都变成看得见的进步。
          </h1>
          <p className="gate-copy">
            643 道题按章节与知识点系统编排，支持三端使用、自由组卷、错题回顾、收藏复习和三份独立云端存档。
          </p>
          <div className="gate-points">
            <span>
              <CheckCircle2 size={17} /> 适配手机、平板与电脑
            </span>
            <span>
              <CheckCircle2 size={17} /> 作答自动保存并定时同步
            </span>
            <span>
              <Cloud size={17} /> 三人进度完全隔离
            </span>
          </div>
        </section>

        <section className="gate-card">
          <div className="gate-card-icon">
            <KeyRound size={24} />
          </div>
          <p className="eyebrow">进入存档</p>
          <h2>输入你的专属访问码</h2>
          <p>
            访问码会自动对应到你的独立存档。验证成功后，当前设备会记住它。
          </p>
          <form onSubmit={submit}>
            <label htmlFor="access-code">访问码</label>
            <input
              id="access-code"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="请输入管理员提供的访问码"
            />
            {error && <div className="form-error">{error}</div>}
            <button className="button button-primary gate-submit" disabled={loading}>
              {loading ? (
                <>
                  <LoaderCircle className="spin" size={18} /> 正在验证
                </>
              ) : (
                <>
                  进入学习空间 <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
          <p className="gate-footnote">
            登录仅用于区分三份进度，不会读取你的 GitHub 账号信息。
          </p>
        </section>
      </main>
    </div>
  );
}
