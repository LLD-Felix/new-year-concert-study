import {
  ArrowLeft,
  CheckCircle2,
  LayoutGrid,
  RotateCcw,
  Shuffle
} from "lucide-react";
import { useMemo, useState } from "react";
import { AnswerSheet } from "../components/AnswerSheet";
import { QuestionCard } from "../components/QuestionCard";
import { QUESTION_BY_ID } from "../lib/questions";
import {
  applyWrongBookResult,
  recordPaperAnswer,
  setPaperIndex,
  toggleFavorite
} from "../lib/progress";
import type {
  AnswerRecord,
  ProgressState,
  Question,
  Route
} from "../types";

interface PaperPageProps {
  progress: ProgressState;
  updateProgress: (updater: (progress: ProgressState) => ProgressState) => void;
  onNavigate: (route: Route) => void;
  onNotify: (message: string) => void;
}

export function PaperPage({
  progress,
  updateProgress,
  onNavigate,
  onNotify
}: PaperPageProps) {
  const paper = progress.freePaper;
  const questions = useMemo(
    () =>
      (paper?.questionIds ?? [])
        .map((id) => QUESTION_BY_ID.get(id))
        .filter((question): question is Question => Boolean(question)),
    [paper?.questionIds]
  );
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!paper || !questions.length) {
    return (
      <div className="page">
        <section className="empty-state empty-paper">
          <span className="empty-icon">
            <Shuffle size={31} />
          </span>
          <p className="eyebrow">自由组卷</p>
          <h1>还没有生成试卷</h1>
          <p>选择章节、题型和抽题数量，即可生成一份独立练习。</p>
          <button
            className="button button-primary"
            onClick={() => onNavigate({ name: "builder" })}
          >
            去自由组卷
          </button>
        </section>
      </div>
    );
  }

  const index = Math.min(
    Math.max(0, paper.currentIndex),
    Math.max(0, questions.length - 1)
  );
  const current = questions[index];
  const answers = paper.answers;
  const completed = questions.filter(
    (question) => answers[question.id]?.correct !== undefined
  ).length;
  const correct = questions.filter(
    (question) => answers[question.id]?.correct === true
  ).length;
  const percent = Math.round((completed / questions.length) * 100);
  const favoriteKeys = new Set(Object.keys(progress.favorites));

  function jumpTo(question: Question) {
    const targetIndex = questions.findIndex((item) => item.id === question.id);
    if (targetIndex >= 0) {
      updateProgress((currentProgress) =>
        setPaperIndex(currentProgress, targetIndex)
      );
    }
  }

  function move(direction: "previous" | "next") {
    const target = direction === "next" ? index + 1 : index - 1;
    if (target >= 0 && target < questions.length) {
      updateProgress((currentProgress) =>
        setPaperIndex(currentProgress, target)
      );
    }
  }

  function answerCurrent(record: AnswerRecord) {
    const correctAnswer = record.correct === true;
    updateProgress((currentProgress) =>
      applyWrongBookResult(
        recordPaperAnswer(currentProgress, current.id, record),
        current,
        correctAnswer,
        "paper"
      )
    );
    if (!correctAnswer) onNotify("本题已自动收入错题本");
  }

  function favoriteCurrent() {
    updateProgress((currentProgress) => toggleFavorite(currentProgress, current));
    onNotify(
      progress.favorites[current.contentKey] ? "已取消收藏" : "已加入收藏夹"
    );
  }

  function abandonPaper() {
    updateProgress((currentProgress) => ({
      ...currentProgress,
      freePaper: null,
      updatedAt: Date.now()
    }));
    onNavigate({ name: "builder" });
  }

  return (
    <div className="page paper-page">
      <header className="paper-header">
        <button
          className="button button-ghost"
          onClick={() => onNavigate({ name: "builder" })}
        >
          <ArrowLeft size={17} /> 组卷设置
        </button>
        <div className="paper-title">
          <p className="eyebrow">独立试卷</p>
          <h1>自由组卷练习</h1>
          <span>
            共 {questions.length} 题 · 已完成 {completed} 题 · 答对 {correct} 题
          </span>
        </div>
        <button
          className="button button-secondary"
          onClick={() => setSheetOpen(true)}
        >
          <LayoutGrid size={18} /> 答题卡
        </button>
      </header>

      <div className="paper-progress">
        <div>
          <span style={{ width: `${percent}%` }} />
        </div>
        <strong>{percent}%</strong>
      </div>

      {completed === questions.length && (
        <section className="paper-complete-banner">
          <span>
            <CheckCircle2 size={22} />
          </span>
          <div>
            <strong>本份自由组卷已全部完成</strong>
            <p>
              正确率 {Math.round((correct / questions.length) * 100)}%。
              错题已自动进入错题本，章节练习进度未被改变。
            </p>
          </div>
          <button
            className="button button-secondary"
            onClick={() => onNavigate({ name: "wrong" })}
          >
            查看错题本
          </button>
        </section>
      )}

      <QuestionCard
        key={`${current.id}-paper`}
        question={current}
        mode="paper"
        record={answers[current.id]}
        favorite={Boolean(progress.favorites[current.contentKey])}
        positionLabel={`第 ${index + 1} / ${questions.length} 题`}
        canPrevious={index > 0}
        canNext={index < questions.length - 1}
        onAnswer={answerCurrent}
        onToggleFavorite={favoriteCurrent}
        onPrevious={() => move("previous")}
        onNext={() => move("next")}
        onSwipe={move}
      />

      <div className="paper-footer-tools">
        <button
          className="button button-ghost"
          onClick={() => onNavigate({ name: "builder" })}
        >
          重新组卷
        </button>
        <button
          className="button button-ghost danger-text"
          onClick={() => {
            if (window.confirm("确定放弃当前自由组卷及其作答进度吗？")) {
              abandonPaper();
            }
          }}
        >
          <RotateCcw size={15} /> 放弃当前试卷
        </button>
      </div>

      <AnswerSheet
        open={sheetOpen}
        title="自由组卷答题卡"
        subtitle={`已完成 ${completed} / ${questions.length} 题`}
        questions={questions}
        currentId={current.id}
        getRecord={(questionId) => answers[questionId]}
        favoriteKeys={favoriteKeys}
        onClose={() => setSheetOpen(false)}
        onSelect={jumpTo}
      />
    </div>
  );
}
