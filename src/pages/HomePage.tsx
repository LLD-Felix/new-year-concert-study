import {
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  CheckCircle2,
  CircleDot,
  Clock3,
  LibraryBig,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Target
} from "lucide-react";
import type { CSSProperties } from "react";
import type { AnswerRecord, ProgressState, Route } from "../types";
import {
  chapterInfo,
  CHAPTERS,
  TYPE_META,
  TYPE_ORDER
} from "../data/taxonomy";
import {
  chapterQuestions,
  QUESTION_BY_ID,
  SORTED_QUESTIONS
} from "../lib/questions";

interface HomePageProps {
  progress: ProgressState;
  onNavigate: (route: Route) => void;
}

function latestAnswers(progress: ProgressState): Map<string, AnswerRecord> {
  const map = new Map<string, AnswerRecord>();
  for (const chapter of Object.values(progress.chapters)) {
    for (const [id, record] of Object.entries(chapter.answers)) {
      const current = map.get(id);
      if (!current || record.submittedAt > current.submittedAt) map.set(id, record);
    }
  }
  if (progress.freePaper) {
    for (const [id, record] of Object.entries(progress.freePaper.answers)) {
      const current = map.get(id);
      if (!current || record.submittedAt > current.submittedAt) map.set(id, record);
    }
  }
  return map;
}

export function HomePage({ progress, onNavigate }: HomePageProps) {
  const answers = latestAnswers(progress);
  const completed = [...answers.values()].filter((record) => record.correct !== undefined);
  const correct = completed.filter((record) => record.correct).length;
  const accuracy = completed.length
    ? Math.round((correct / completed.length) * 100)
    : 0;
  const wrongTodo = Object.values(progress.wrongBook).filter(
    (entry) => entry.status === "todo"
  ).length;
  const wrongDone = Object.values(progress.wrongBook).filter(
    (entry) => entry.status === "done"
  ).length;
  const favorites = Object.keys(progress.favorites).length;
  const starred = SORTED_QUESTIONS.filter((question) => question.starred).length;

  let continueChapter = 1;
  let continueQuestionId: string | undefined;
  for (const chapter of CHAPTERS) {
    const state = progress.chapters[String(chapter.id)];
    const total = chapterQuestions(chapter.id).length;
    const answered = Object.values(state?.answers ?? {}).filter(
      (record) => record.correct !== undefined
    ).length;
    if (answered > 0 && answered < total) {
      continueChapter = chapter.id;
      continueQuestionId = state?.currentQuestionId;
      break;
    }
  }
  const continueQuestion =
    (continueQuestionId && QUESTION_BY_ID.get(continueQuestionId)) ||
    chapterQuestions(continueChapter)[0];

  return (
    <div className="page home-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">
            <Sparkles size={15} /> 系统复习 · 持续积累
          </p>
          <h1>
            把握知识脉络，
            <br />
            今天继续向前一步。
          </h1>
          <p>
            已收录 {SORTED_QUESTIONS.length} 道题，按 7 个章节与 32 个知识点编排。
            每次作答先保存在本机，并在约一分钟内同步到你的独立云端存档。
          </p>
          <div className="hero-actions">
            <button
              className="button button-primary"
              onClick={() =>
                onNavigate({ name: "chapter", chapter: continueChapter })
              }
            >
              继续练习 <ArrowRight size={17} />
            </button>
            <button
              className="button button-secondary"
              onClick={() => onNavigate({ name: "builder" })}
            >
              <Shuffle size={17} /> 自由组卷
            </button>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-focus-card">
            <span className="hero-focus-kicker">当前进度</span>
            <strong>{completed.length}</strong>
            <span>道题已完成</span>
            <div className="hero-focus-line">
              <span style={{ width: `${Math.min(100, accuracy)}%` }} />
            </div>
            <small>累计正确率 {accuracy}%</small>
          </div>
          <div className="hero-float-tag float-star">
            <Star size={15} fill="currentColor" />
            {starred} 道星标题
          </div>
          <div className="hero-float-tag float-book">
            <BookOpenCheck size={15} />
            下一题：{continueQuestion?.typeLabel}
          </div>
        </div>
      </section>

      <section className="stat-grid" aria-label="学习数据">
        <button className="stat-card" onClick={() => onNavigate({ name: "home" })}>
          <span className="stat-icon warm">
            <CheckCircle2 size={21} />
          </span>
          <div>
            <small>累计完成</small>
            <strong>{completed.length}</strong>
            <span>共 {SORTED_QUESTIONS.length} 题</span>
          </div>
        </button>
        <button className="stat-card" onClick={() => onNavigate({ name: "builder" })}>
          <span className="stat-icon teal">
            <Target size={21} />
          </span>
          <div>
            <small>累计正确率</small>
            <strong>{accuracy}%</strong>
            <span>答对 {correct} 题</span>
          </div>
        </button>
        <button className="stat-card" onClick={() => onNavigate({ name: "wrong" })}>
          <span className="stat-icon rose">
            <RotateCcw size={21} />
          </span>
          <div>
            <small>待重做错题</small>
            <strong>{wrongTodo}</strong>
            <span>已重做 {wrongDone} 题</span>
          </div>
        </button>
        <button
          className="stat-card"
          onClick={() => onNavigate({ name: "favorites" })}
        >
          <span className="stat-icon indigo">
            <Bookmark size={21} />
          </span>
          <div>
            <small>我的收藏</small>
            <strong>{favorites}</strong>
            <span>随时回看重点</span>
          </div>
        </button>
      </section>

      {progress.freePaper && progress.freePaper.questionIds.length > 0 && (
        <section className="resume-strip">
          <div>
            <span className="resume-icon">
              <Clock3 size={20} />
            </span>
            <div>
              <small>未完成的自由组卷</small>
              <strong>
                共 {progress.freePaper.questionIds.length} 题 · 已保存当前进度
              </strong>
            </div>
          </div>
          <button
            className="button button-secondary"
            onClick={() => onNavigate({ name: "paper" })}
          >
            继续作答 <ArrowRight size={16} />
          </button>
        </section>
      )}

      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">章节练习</p>
            <h2>按知识体系逐章推进</h2>
          </div>
          <span className="section-note">
            <CircleDot size={14} /> 每章内按题型与知识点编排
          </span>
        </div>

        <div className="chapter-grid">
          {CHAPTERS.map((chapter, index) => {
            const info = chapterInfo(chapter.id);
            const questions = chapterQuestions(chapter.id);
            const state = progress.chapters[String(chapter.id)];
            const answered = Object.values(state?.answers ?? {}).filter(
              (record) => record.correct !== undefined
            ).length;
            const percent = questions.length
              ? Math.round((answered / questions.length) * 100)
              : 0;
            const knowledgeCount = new Set(
              questions.map((question) => question.knowledgeId)
            ).size;
            const typeCount = (type: (typeof TYPE_ORDER)[number]) =>
              questions.filter((question) => question.type === type).length;

            return (
              <button
                className="chapter-card"
                key={chapter.id}
                onClick={() =>
                  onNavigate({ name: "chapter", chapter: chapter.id })
                }
                style={{ "--chapter-accent": info.accent } as CSSProperties}
              >
                <div className="chapter-card-top">
                  <span className="chapter-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="chapter-progress-text">{percent}%</span>
                </div>
                <h3>{info.title}</h3>
                <p>{info.description}</p>
                <div className="chapter-type-row">
                  {TYPE_ORDER.map((type) => (
                    <span key={type}>
                      {TYPE_META[type].shortLabel} {typeCount(type)}
                    </span>
                  ))}
                </div>
                <div className="chapter-progress-bar">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <div className="chapter-card-foot">
                  <span>
                    {knowledgeCount} 个知识点 · {questions.length} 题
                  </span>
                  <span>
                    进入章节 <ArrowRight size={15} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="quick-grid">
        <button
          className="quick-card quick-builder"
          onClick={() => onNavigate({ name: "builder" })}
        >
          <span className="quick-icon">
            <Shuffle size={23} />
          </span>
          <div>
            <small>独立练习</small>
            <h3>自由组卷</h3>
            <p>多选章节与题型，按需要抽取题量。</p>
          </div>
          <ArrowRight size={19} />
        </button>
        <button
          className="quick-card quick-wrong"
          onClick={() => onNavigate({ name: "wrong" })}
        >
          <span className="quick-icon">
            <RotateCcw size={23} />
          </span>
          <div>
            <small>薄弱点回炉</small>
            <h3>错题本</h3>
            <p>{wrongTodo} 道待重做，答对后自动归档。</p>
          </div>
          <ArrowRight size={19} />
        </button>
        <button
          className="quick-card quick-favorite"
          onClick={() => onNavigate({ name: "favorites" })}
        >
          <span className="quick-icon">
            <Bookmark size={23} />
          </span>
          <div>
            <small>重点随手存</small>
            <h3>收藏夹</h3>
            <p>集中复习你标记过的题目。</p>
          </div>
          <ArrowRight size={19} />
        </button>
      </section>
    </div>
  );
}
