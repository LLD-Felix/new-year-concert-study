import {
  Archive,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Sparkles
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { QuestionCard } from "../components/QuestionCard";
import { QUESTION_BY_ID } from "../lib/questions";
import {
  applyWrongBookResult,
  toggleFavorite
} from "../lib/progress";
import type {
  AnswerRecord,
  ProgressState,
  Question,
  Route,
  WrongStatus
} from "../types";

interface WrongBookPageProps {
  progress: ProgressState;
  updateProgress: (updater: (progress: ProgressState) => ProgressState) => void;
  onNavigate: (route: Route) => void;
  onNotify: (message: string) => void;
}

export function WrongBookPage({
  progress,
  updateProgress,
  onNavigate,
  onNotify
}: WrongBookPageProps) {
  const [tab, setTab] = useState<WrongStatus>("todo");
  const [index, setIndex] = useState(0);
  const [localAnswers, setLocalAnswers] = useState<Record<string, AnswerRecord>>({});

  const todoCount = Object.values(progress.wrongBook).filter(
    (entry) => entry.status === "todo"
  ).length;
  const doneCount = Object.values(progress.wrongBook).filter(
    (entry) => entry.status === "done"
  ).length;

  const questions = useMemo(
    () =>
      Object.values(progress.wrongBook)
        .filter((entry) => entry.status === tab)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((entry) => QUESTION_BY_ID.get(entry.questionId))
        .filter((question): question is Question => Boolean(question)),
    [progress.wrongBook, tab]
  );

  useEffect(() => {
    if (index >= questions.length) setIndex(Math.max(0, questions.length - 1));
  }, [index, questions.length]);

  useEffect(() => {
    setIndex(0);
    setLocalAnswers({});
  }, [tab]);

  function changeTab(next: WrongStatus) {
    setTab(next);
  }

  const current = questions[index];

  function move(direction: "previous" | "next") {
    const target = direction === "next" ? index + 1 : index - 1;
    if (target >= 0 && target < questions.length) {
      setIndex(target);
      setLocalAnswers({});
    }
  }

  function answerCurrent(record: AnswerRecord) {
    if (!current) return;
    const correct = record.correct === true;
    setLocalAnswers((existing) => ({ ...existing, [current.id]: record }));
    updateProgress((currentProgress) =>
      applyWrongBookResult(currentProgress, current, correct, "wrong")
    );
    onNotify(
      correct
        ? "重做正确，已自动移入“已重做”"
        : "本题仍留在“未重做”"
    );
  }

  function favoriteCurrent() {
    if (!current) return;
    updateProgress((currentProgress) => toggleFavorite(currentProgress, current));
    onNotify(
      progress.favorites[current.contentKey] ? "已取消收藏" : "已加入收藏夹"
    );
  }

  return (
    <div className="page wrong-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <RotateCcw size={15} /> 薄弱点回炉
          </p>
          <h1>错题本</h1>
          <p>
            章节练习和自由组卷做错的题会自动收录；同一题按内容去重，不保留之前的错误选项记录。
          </p>
        </div>
        <div className="wrong-summary-strip">
          <span>
            <Clock3 size={16} /> 未重做 <strong>{todoCount}</strong>
          </span>
          <span>
            <Archive size={16} /> 已重做 <strong>{doneCount}</strong>
          </span>
        </div>
      </header>

      <div className="segmented-tabs wrong-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === "todo"}
          className={tab === "todo" ? "active" : ""}
          onClick={() => changeTab("todo")}
        >
          <Clock3 size={17} />
          <span>
            <strong>未重做</strong>
            <small>还没重新答对的题</small>
          </span>
          <em>{todoCount}</em>
        </button>
        <button
          role="tab"
          aria-selected={tab === "done"}
          className={tab === "done" ? "active" : ""}
          onClick={() => changeTab("done")}
        >
          <CheckCircle2 size={17} />
          <span>
            <strong>已重做</strong>
            <small>重做正确的题</small>
          </span>
          <em>{doneCount}</em>
        </button>
      </div>

      {!current ? (
        <section className="empty-state compact-empty">
          <span className="empty-icon">
            {tab === "todo" ? <Sparkles size={29} /> : <Archive size={29} />}
          </span>
          <h2>{tab === "todo" ? "暂时没有待重做错题" : "还没有已重做记录"}</h2>
          <p>
            {tab === "todo"
              ? "继续保持。答题过程中的错题会自动出现在这里。"
              : "在“未重做”中答对一道题后，它会自动归档到这里；再次答错会回到“未重做”。"}
          </p>
          {tab === "done" && todoCount > 0 && (
            <button
              className="button button-primary"
              onClick={() => changeTab("todo")}
            >
              去重做未整理错题
            </button>
          )}
        </section>
      ) : (
        <QuestionCard
          key={`${current.id}-wrong-${tab}`}
          question={current}
          mode="wrong"
          record={localAnswers[current.id]}
          favorite={Boolean(progress.favorites[current.contentKey])}
          positionLabel={`${tab === "todo" ? "未重做" : "已重做"} ${index + 1} / ${
            questions.length
          }`}
          canPrevious={index > 0}
          canNext={index < questions.length - 1}
          onAnswer={answerCurrent}
          onToggleFavorite={favoriteCurrent}
          onPrevious={() => move("previous")}
          onNext={() => move("next")}
          onSwipe={move}
        />
      )}

      {!current && todoCount === 0 && doneCount === 0 && (
        <div className="empty-secondary-link">
          <button
            className="text-button"
            onClick={() => onNavigate({ name: "home" })}
          >
            返回首页开始练习
          </button>
        </div>
      )}
    </div>
  );
}
