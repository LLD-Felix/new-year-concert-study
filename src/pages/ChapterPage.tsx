import {
  ArrowLeft,
  CheckCircle2,
  LayoutGrid,
  Star,
  WandSparkles
} from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { AnswerSheet } from "../components/AnswerSheet";
import { QuestionCard } from "../components/QuestionCard";
import {
  chapterInfo,
  TYPE_META,
  TYPE_ORDER
} from "../data/taxonomy";
import { chapterQuestions } from "../lib/questions";
import {
  applyWrongBookResult,
  recordChapterAnswer,
  setChapterQuestion,
  toggleFavorite
} from "../lib/progress";
import type {
  AnswerRecord,
  ProgressState,
  Question,
  QuestionType,
  Route
} from "../types";

interface ChapterPageProps {
  chapterId: number;
  progress: ProgressState;
  updateProgress: (updater: (progress: ProgressState) => ProgressState) => void;
  onNavigate: (route: Route) => void;
  onNotify: (message: string) => void;
}

export function ChapterPage({
  chapterId,
  progress,
  updateProgress,
  onNavigate,
  onNotify
}: ChapterPageProps) {
  const info = chapterInfo(chapterId);
  const questions = useMemo(() => chapterQuestions(chapterId), [chapterId]);
  const chapterState = progress.chapters[String(chapterId)];
  const storedId = chapterState?.currentQuestionId;
  const currentQuestion =
    questions.find((question) => question.id === storedId) ?? questions[0];
  const currentIndex = Math.max(
    0,
    questions.findIndex((question) => question.id === currentQuestion.id)
  );
  const [sheetOpen, setSheetOpen] = useState(false);

  const answers = chapterState?.answers ?? {};
  const completedCount = Object.values(answers).filter(
    (record) => record.correct !== undefined
  ).length;
  const correctCount = Object.values(answers).filter(
    (record) => record.correct === true
  ).length;
  const percent = questions.length
    ? Math.round((completedCount / questions.length) * 100)
    : 0;
  const favoriteKeys = new Set(Object.keys(progress.favorites));

  function jumpTo(question: Question) {
    updateProgress((current) =>
      setChapterQuestion(current, chapterId, question.id)
    );
  }

  function move(direction: "previous" | "next") {
    const targetIndex =
      direction === "next" ? currentIndex + 1 : currentIndex - 1;
    const target = questions[targetIndex];
    if (target) jumpTo(target);
  }

  function selectType(type: QuestionType) {
    const target = questions.find((question) => question.type === type);
    if (target) jumpTo(target);
  }

  function answerQuestion(record: AnswerRecord) {
    const correct = record.correct === true;
    updateProgress((current) =>
      applyWrongBookResult(
        recordChapterAnswer(current, chapterId, currentQuestion.id, record),
        currentQuestion,
        correct,
        "chapter"
      )
    );
    if (!correct) onNotify("本题已自动收入错题本");
  }

  function favoriteCurrent() {
    updateProgress((current) => toggleFavorite(current, currentQuestion));
    onNotify(
      progress.favorites[currentQuestion.contentKey]
        ? "已取消收藏"
        : "已加入收藏夹"
    );
  }

  const activeType = currentQuestion.type;
  const activeTypeQuestions = questions.filter(
    (question) => question.type === activeType
  );
  const activeTypeIndex = activeTypeQuestions.findIndex(
    (question) => question.id === currentQuestion.id
  );

  return (
    <div className="page chapter-page">
      <header
        className="chapter-header"
        style={{ "--chapter-accent": info.accent } as CSSProperties}
      >
        <button
          className="button button-ghost chapter-back"
          onClick={() => onNavigate({ name: "home" })}
        >
          <ArrowLeft size={17} /> 返回首页
        </button>
        <div className="chapter-header-main">
          <div>
            <p className="eyebrow">第 {chapterId} 章</p>
            <h1>{info.title}</h1>
            <p>{info.description}</p>
          </div>
          <button
            className="button button-secondary answer-sheet-trigger"
            onClick={() => setSheetOpen(true)}
          >
            <LayoutGrid size={18} /> 答题卡
          </button>
        </div>
        <div className="chapter-header-stats">
          <span>
            <CheckCircle2 size={16} /> 已完成 {completedCount} / {questions.length}
          </span>
          <span>
            <WandSparkles size={16} /> 答对 {correctCount} 题
          </span>
          <span>
            <Star size={16} />{" "}
            {questions.filter((question) => question.starred).length} 道星标题
          </span>
          <span className="chapter-header-percent">{percent}%</span>
        </div>
        <div className="chapter-master-bar">
          <span style={{ width: `${percent}%` }} />
        </div>
      </header>

      <div className="type-tabs" role="tablist" aria-label="题型切换">
        {TYPE_ORDER.map((type) => {
          const list = questions.filter((question) => question.type === type);
          const done = list.filter(
            (question) => answers[question.id]?.correct !== undefined
          ).length;
          return (
            <button
              key={type}
              role="tab"
              aria-selected={activeType === type}
              className={activeType === type ? "active" : ""}
              disabled={!list.length}
              onClick={() => selectType(type)}
            >
              <span className={`type-tab-icon type-${type}`}>
                {TYPE_META[type].icon}
              </span>
              <span>
                <strong>{TYPE_META[type].label}</strong>
                <small>
                  已完成 {done} / {list.length}
                </small>
              </span>
            </button>
          );
        })}
      </div>

      <QuestionCard
        key={`${currentQuestion.id}-chapter`}
        question={currentQuestion}
        mode="chapter"
        record={answers[currentQuestion.id]}
        favorite={Boolean(progress.favorites[currentQuestion.contentKey])}
        positionLabel={`${TYPE_META[activeType].label} ${activeTypeIndex + 1} / ${
          activeTypeQuestions.length
        }`}
        canPrevious={currentIndex > 0}
        canNext={currentIndex < questions.length - 1}
        onAnswer={answerQuestion}
        onToggleFavorite={favoriteCurrent}
        onPrevious={() => move("previous")}
        onNext={() => move("next")}
        onSwipe={move}
      />

      <AnswerSheet
        open={sheetOpen}
        title={`第 ${chapterId} 章答题卡`}
        subtitle={`已完成 ${completedCount} / ${questions.length} 题`}
        questions={questions}
        currentId={currentQuestion.id}
        getRecord={(questionId) => answers[questionId]}
        favoriteKeys={favoriteKeys}
        onClose={() => setSheetOpen(false)}
        onSelect={jumpTo}
      />
    </div>
  );
}
