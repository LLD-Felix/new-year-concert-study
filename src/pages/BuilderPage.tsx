import {
  ArrowRight,
  CheckCircle2,
  Dice5,
  Info,
  Minus,
  Plus,
  Shuffle,
  SlidersHorizontal
} from "lucide-react";
import { useMemo, useState } from "react";
import { MultiSelect } from "../components/MultiSelect";
import {
  chapterInfo,
  CHAPTERS,
  TYPE_META,
  TYPE_ORDER
} from "../data/taxonomy";
import {
  availableQuestions,
  samplePaper
} from "../lib/questions";
import { createFreePaper } from "../lib/progress";
import type {
  ProgressState,
  QuestionType,
  Route
} from "../types";

interface BuilderPageProps {
  progress: ProgressState;
  updateProgress: (updater: (progress: ProgressState) => ProgressState) => void;
  onNavigate: (route: Route) => void;
  onNotify: (message: string) => void;
}

function defaultCounts(
  chapters: number[],
  types: QuestionType[]
): Record<QuestionType, number> {
  const pool = availableQuestions(chapters, types);
  return {
    choice: Math.min(10, pool.filter((q) => q.type === "choice").length),
    judge: Math.min(5, pool.filter((q) => q.type === "judge").length),
    blank: Math.min(5, pool.filter((q) => q.type === "blank").length),
    short: Math.min(3, pool.filter((q) => q.type === "short").length)
  };
}

export function BuilderPage({
  progress,
  updateProgress,
  onNavigate,
  onNotify
}: BuilderPageProps) {
  const [chapters, setChapters] = useState<number[]>(
    CHAPTERS.map((chapter) => chapter.id)
  );
  const [types, setTypes] = useState<QuestionType[]>([...TYPE_ORDER]);
  const [counts, setCounts] = useState<Record<QuestionType, number>>(
    defaultCounts(
      CHAPTERS.map((chapter) => chapter.id),
      [...TYPE_ORDER]
    )
  );
  const [shuffled, setShuffled] = useState(true);

  const available = useMemo(
    () => availableQuestions(chapters, types),
    [chapters, types]
  );
  const availableByType = useMemo(
    () =>
      Object.fromEntries(
        TYPE_ORDER.map((type) => [
          type,
          available.filter((question) => question.type === type).length
        ])
      ) as Record<QuestionType, number>,
    [available]
  );
  const total = TYPE_ORDER.reduce(
    (sum, type) =>
      sum + Math.min(counts[type], availableByType[type], types.includes(type) ? 9999 : 0),
    0
  );

  function updateSelection(
    nextChapters: number[],
    nextTypes: QuestionType[]
  ) {
    const nextPool = availableQuestions(nextChapters, nextTypes);
    setCounts((current) => {
      const next = { ...current };
      for (const type of TYPE_ORDER) {
        const max = nextPool.filter((question) => question.type === type).length;
        next[type] = Math.min(current[type], max);
      }
      return next;
    });
  }

  function changeChapter(next: number[]) {
    setChapters(next);
    updateSelection(next, types);
  }

  function changeTypes(next: QuestionType[]) {
    setTypes(next);
    updateSelection(chapters, next);
  }

  function changeCount(type: QuestionType, value: number) {
    const max = availableByType[type] ?? 0;
    setCounts((current) => ({
      ...current,
      [type]: Math.max(0, Math.min(max, Number.isFinite(value) ? value : 0))
    }));
  }

  function suggestedCounts() {
    setCounts(defaultCounts(chapters, types));
  }

  function generate() {
    if (total === 0) {
      onNotify("请至少选择一种题型并设置抽题数量");
      return;
    }
    const paper = samplePaper(chapters, counts, shuffled);
    updateProgress((current) =>
      createFreePaper(
        current,
        paper.map((question) => question.id),
        shuffled
      )
    );
    onNotify(`已生成 ${paper.length} 道题的独立试卷`);
    onNavigate({ name: "paper" });
  }

  return (
    <div className="page builder-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <SlidersHorizontal size={15} /> 自定义练习
          </p>
          <h1>自由组卷</h1>
          <p>按章节和题型抽取题目。组卷答题状态与章节练习完全独立，错题仍会进入错题本。</p>
        </div>
        {progress.freePaper && progress.freePaper.questionIds.length > 0 && (
          <button
            className="button button-secondary"
            onClick={() => onNavigate({ name: "paper" })}
          >
            继续当前试卷 <ArrowRight size={16} />
          </button>
        )}
      </header>

      <div className="builder-layout">
        <section className="builder-panel">
          <div className="panel-step-heading">
            <span>01</span>
            <div>
              <h2>选择范围</h2>
              <p>可同时选择多个章节和多种题型。</p>
            </div>
          </div>

          <div className="form-grid-two">
            <MultiSelect
              label="章节（可多选）"
              options={CHAPTERS.map((chapter) => ({
                value: chapter.id,
                label: chapterInfo(chapter.id).title,
                hint: `第 ${chapter.id} 章`
              }))}
              selected={chapters}
              onChange={changeChapter}
            />
            <MultiSelect
              label="题型（可多选）"
              options={TYPE_ORDER.map((type) => ({
                value: type,
                label: TYPE_META[type].label,
                hint: `${availableByType[type]} 道可选`
              }))}
              selected={types}
              onChange={changeTypes}
            />
          </div>

          <div className="panel-divider" />

          <div className="panel-step-heading">
            <span>02</span>
            <div>
              <h2>设置抽题数量</h2>
              <p>数量不会超过当前所选范围内实际拥有的题数。</p>
            </div>
            <button
              className="text-button"
              type="button"
              onClick={suggestedCounts}
            >
              使用推荐数量
            </button>
          </div>

          <div className="count-list">
            {TYPE_ORDER.map((type) => {
              const enabled = types.includes(type);
              const max = enabled ? availableByType[type] : 0;
              const value = Math.min(counts[type], max);
              return (
                <div
                  className={`count-row ${enabled ? "" : "is-disabled"}`}
                  key={type}
                >
                  <div>
                    <span className={`count-type-icon type-${type}`}>
                      {TYPE_META[type].icon}
                    </span>
                    <span>
                      <strong>{TYPE_META[type].label}</strong>
                      <small>
                        {enabled ? `当前范围内共 ${max} 题` : "未选择题型"}
                      </small>
                    </span>
                  </div>
                  <div className="count-stepper">
                    <button
                      type="button"
                      disabled={!enabled || value <= 0}
                      onClick={() => changeCount(type, value - 1)}
                      aria-label={`减少${TYPE_META[type].label}数量`}
                    >
                      <Minus size={15} />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={max}
                      value={enabled ? value : 0}
                      disabled={!enabled}
                      onChange={(event) =>
                        changeCount(type, Number(event.target.value))
                      }
                      aria-label={`${TYPE_META[type].label}数量`}
                    />
                    <button
                      type="button"
                      disabled={!enabled || value >= max}
                      onClick={() => changeCount(type, value + 1)}
                      aria-label={`增加${TYPE_META[type].label}数量`}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="builder-summary">
          <div className="summary-ornament" />
          <p className="eyebrow">试卷预览</p>
          <h2>{total} 道题</h2>
          <p>
            已选择 {chapters.length} 个章节、{types.length} 种题型。
          </p>

          <div className="summary-breakdown">
            {TYPE_ORDER.filter((type) => types.includes(type)).map((type) => (
              <div key={type}>
                <span>
                  <i className={`type-dot type-${type}`} />
                  {TYPE_META[type].label}
                </span>
                <strong>
                  {Math.min(counts[type], availableByType[type])} 题
                </strong>
              </div>
            ))}
          </div>

          <label className="switch-row">
            <span>
              <Shuffle size={17} />
              <span>
                <strong>打乱出题顺序</strong>
                <small>关闭后按章节、题型和知识点顺序排列</small>
              </span>
            </span>
            <input
              type="checkbox"
              checked={shuffled}
              onChange={(event) => setShuffled(event.target.checked)}
            />
            <i />
          </label>

          <div className="summary-note">
            <Info size={16} />
            <p>
              生成新试卷会替换当前未完成的自由组卷，但不会影响章节练习、错题本和收藏夹。
            </p>
          </div>

          <button
            className="button button-primary summary-submit"
            disabled={total === 0}
            onClick={generate}
          >
            <Dice5 size={18} /> 生成独立试卷
          </button>
          <div className="summary-trust">
            <CheckCircle2 size={14} /> 生成后可随时暂停，进度自动保存
          </div>
        </aside>
      </div>
    </div>
  );
}
