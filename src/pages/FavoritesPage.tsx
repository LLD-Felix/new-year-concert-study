import {
  Bookmark,
  BookmarkCheck,
  Filter,
  Sparkles
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { QuestionCard } from "../components/QuestionCard";
import {
  TYPE_META,
  TYPE_ORDER
} from "../data/taxonomy";
import { QUESTION_BY_ID } from "../lib/questions";
import {
  applyWrongBookResult,
  toggleFavorite
} from "../lib/progress";
import type {
  AnswerRecord,
  ProgressState,
  Question,
  QuestionType,
  Route
} from "../types";

interface FavoritesPageProps {
  progress: ProgressState;
  updateProgress: (updater: (progress: ProgressState) => ProgressState) => void;
  onNavigate: (route: Route) => void;
  onNotify: (message: string) => void;
}

export function FavoritesPage({
  progress,
  updateProgress,
  onNavigate,
  onNotify
}: FavoritesPageProps) {
  const [filter, setFilter] = useState<QuestionType | "all">("all");
  const [index, setIndex] = useState(0);
  const [localAnswers, setLocalAnswers] = useState<Record<string, AnswerRecord>>({});
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);

  const allQuestions = useMemo(
    () =>
      Object.values(progress.favorites)
        .sort((a, b) => b.addedAt - a.addedAt)
        .map((entry) => QUESTION_BY_ID.get(entry.questionId))
        .filter((question): question is Question => Boolean(question)),
    [progress.favorites]
  );
  const questions = useMemo(
    () =>
      filter === "all"
        ? allQuestions
        : allQuestions.filter((question) => question.type === filter),
    [allQuestions, filter]
  );

  useEffect(() => {
    if (index >= questions.length) setIndex(Math.max(0, questions.length - 1));
  }, [index, questions.length]);

  useEffect(() => {
    if (!jumpTarget) return;
    const target = questions.findIndex((question) => question.id === jumpTarget);
    if (target >= 0) {
      setIndex(target);
      setLocalAnswers({});
      setJumpTarget(null);
    }
  }, [jumpTarget, questions]);

  function changeFilter(next: QuestionType | "all") {
    setFilter(next);
    setIndex(0);
    setLocalAnswers({});
    setJumpTarget(null);
  }

  const current = questions[index];

  function jump(nextIndex: number) {
    if (nextIndex >= 0 && nextIndex < questions.length) {
      setIndex(nextIndex);
      setLocalAnswers({});
    }
  }

  function answerCurrent(record: AnswerRecord) {
    if (!current) return;
    setLocalAnswers((existing) => ({ ...existing, [current.id]: record }));
    if (record.correct === false) {
      updateProgress((currentProgress) =>
        applyWrongBookResult(currentProgress, current, false, "favorite")
      );
      onNotify("本题已自动收入错题本");
    }
  }

  function removeCurrent() {
    if (!current) return;
    updateProgress((currentProgress) => toggleFavorite(currentProgress, current));
    setLocalAnswers({});
    onNotify("已取消收藏");
  }

  return (
    <div className="page favorites-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <BookmarkCheck size={15} /> 重点随手存
          </p>
          <h1>收藏夹</h1>
          <p>
            每道题完成后都可以收藏，错题本中同样保留收藏按钮。相同内容只保留一条收藏记录。
          </p>
        </div>
        <div className="favorites-total">
          <strong>{allQuestions.length}</strong>
          <span>道已收藏</span>
        </div>
      </header>

      <div className="filter-strip" role="tablist" aria-label="按题型筛选收藏">
        <span className="filter-label">
          <Filter size={15} /> 题型
        </span>
        <button
          className={filter === "all" ? "active" : ""}
          onClick={() => changeFilter("all")}
        >
          全部 <em>{allQuestions.length}</em>
        </button>
        {TYPE_ORDER.map((type) => {
          const count = allQuestions.filter(
            (question) => question.type === type
          ).length;
          return (
            <button
              key={type}
              className={filter === type ? "active" : ""}
              onClick={() => changeFilter(type)}
            >
              {TYPE_META[type].shortLabel} <em>{count}</em>
            </button>
          );
        })}
      </div>

      {!current ? (
        <section className="empty-state compact-empty">
          <span className="empty-icon">
            {allQuestions.length ? <Filter size={29} /> : <Sparkles size={29} />}
          </span>
          <h2>
            {allQuestions.length
              ? "该题型下暂时没有收藏"
              : "收藏夹还是空的"}
          </h2>
          <p>
            {allQuestions.length
              ? "切换其他题型，或回到全部收藏继续复习。"
              : "完成一道题后点击题卡右上角的“收藏”，它就会出现在这里。"}
          </p>
          {allQuestions.length ? (
            <button
              className="button button-primary"
              onClick={() => changeFilter("all")}
            >
              查看全部收藏
            </button>
          ) : (
            <button
              className="button button-primary"
              onClick={() => onNavigate({ name: "home" })}
            >
              返回首页练习
            </button>
          )}
        </section>
      ) : (
        <QuestionCard
          key={`${current.id}-favorite`}
          question={current}
          mode="favorite"
          record={localAnswers[current.id]}
          favorite
          positionLabel={`${filter === "all" ? "全部收藏" : TYPE_META[filter].label} ${
            index + 1
          } / ${questions.length}`}
          canPrevious={index > 0}
          canNext={index < questions.length - 1}
          onAnswer={answerCurrent}
          onToggleFavorite={removeCurrent}
          onPrevious={() => jump(index - 1)}
          onNext={() => jump(index + 1)}
          onSwipe={(direction) => jump(direction === "next" ? index + 1 : index - 1)}
        />
      )}

      {!current && allQuestions.length > 0 && (
        <div className="favorite-list-mini">
          <h2>收藏题列表</h2>
          <div>
            {allQuestions.map((question) => (
              <button
                key={question.id}
                onClick={() => {
                  setFilter("all");
                  setJumpTarget(question.id);
                }}
              >
                <Bookmark size={14} fill="currentColor" />
                <span>{question.stem.slice(0, 42)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
