import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Star,
  XCircle
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type {
  AnswerRecord,
  PracticeMode,
  Question
} from "../types";
import {
  knowledgeTitle,
  TYPE_META
} from "../data/taxonomy";
import {
  prettyQuestionText
} from "../lib/questions";
import { isAutoCorrect } from "../lib/progress";

interface QuestionCardProps {
  question: Question;
  mode: PracticeMode;
  record?: AnswerRecord;
  favorite: boolean;
  positionLabel?: string;
  canPrevious?: boolean;
  canNext?: boolean;
  onAnswer: (record: AnswerRecord) => void;
  onToggleFavorite: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSwipe: (direction: "previous" | "next") => void;
}

export function QuestionCard({
  question,
  mode,
  record,
  favorite,
  positionLabel,
  canPrevious = true,
  canNext = true,
  onAnswer,
  onToggleFavorite,
  onPrevious,
  onNext,
  onSwipe
}: QuestionCardProps) {
  const [selected, setSelected] = useState(record?.value ?? "");
  const [typed, setTyped] = useState(record?.value ?? "");
  const [revealed, setRevealed] = useState(
    question.type === "blank" || question.type === "short"
      ? Boolean(record?.revealed)
      : false
  );
  const touchStart = useRef<{ x: number; y: number; target: EventTarget | null } | null>(
    null
  );
  const complete = record?.correct !== undefined;
  const answerVisible =
    complete || (question.type !== "choice" && question.type !== "judge" && revealed);

  useEffect(() => {
    setSelected(record?.value ?? "");
    setTyped(record?.value ?? "");
    setRevealed(Boolean(record?.revealed));
  }, [question.id, record]);

  function submitObjective(value = selected) {
    if (!value || complete) return;
    onAnswer({
      value,
      correct: value === question.answer,
      submittedAt: Date.now()
    });
  }

  function revealOpenAnswer() {
    if (revealed || complete) return;
    setRevealed(true);
    if (question.type === "blank" && isAutoCorrect(question, typed)) {
      onAnswer({
        value: typed,
        revealed: true,
        correct: true,
        submittedAt: Date.now()
      });
    }
  }

  function selfAssess(correct: boolean) {
    if (complete) return;
    onAnswer({
      value: typed,
      revealed: true,
      correct,
      submittedAt: Date.now()
    });
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("button, input, textarea, select, a, [role='button']")) {
      return;
    }
    const touch = event.changedTouches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY, target: event.target };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    onSwipe(dx < 0 ? "next" : "previous");
  }

  const modeLabel =
    mode === "wrong"
      ? "错题重做"
      : mode === "favorite"
        ? "收藏复习"
        : mode === "paper"
          ? "自由组卷"
          : "章节练习";

  return (
    <section className="question-wrap">
      <div className="question-meta-row">
        <div className="question-tags">
          <span className={`type-badge type-${question.type}`}>
            {TYPE_META[question.type].label}
          </span>
          <span className="knowledge-badge">
            {question.knowledgeId} · {knowledgeTitle(question.knowledgeId)}
          </span>
          {question.starred && (
            <span className="star-badge" aria-label="星标题">
              <Star size={13} fill="currentColor" /> 星标
            </span>
          )}
          {(mode === "wrong" || mode === "favorite") && (
            <span className="mode-badge">{modeLabel}</span>
          )}
        </div>
        <div className="question-meta-right">
          {positionLabel && <span className="position-label">{positionLabel}</span>}
          {(complete || mode === "wrong" || mode === "favorite") && (
            <button
              type="button"
              className={`favorite-button ${favorite ? "is-favorite" : ""}`}
              onClick={onToggleFavorite}
            >
              <Bookmark size={17} fill={favorite ? "currentColor" : "none"} />
              {favorite ? "已收藏" : "收藏"}
            </button>
          )}
        </div>
      </div>

      <article
        className="question-card"
        key={`${question.id}-${mode}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="question-stem">
          {prettyQuestionText(question.stem)}
        </div>

        {question.type === "choice" && question.options && (
          <div className="option-list" role="radiogroup" aria-label="选择答案">
            {question.options.map((option) => {
              const chosen =
                complete || revealed ? record?.value === option.key : selected === option.key;
              const isCorrect = answerVisible && option.key === question.answer;
              const isWrongChoice =
                complete && record?.correct === false && record.value === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  disabled={complete}
                  role="radio"
                  aria-checked={chosen}
                  className={`option-row ${chosen ? "chosen" : ""} ${
                    isCorrect ? "answer-correct" : ""
                  } ${isWrongChoice ? "answer-wrong" : ""}`}
                  onClick={() => setSelected(option.key)}
                >
                  <span className="option-key">{option.key}</span>
                  <span className="option-text">{prettyQuestionText(option.text)}</span>
                  {isCorrect && <CheckCircle2 size={19} />}
                  {isWrongChoice && <XCircle size={19} />}
                </button>
              );
            })}
          </div>
        )}

        {question.type === "judge" && (
          <div className="judge-grid" role="radiogroup" aria-label="判断答案">
            {[
              { value: "√", label: "正确", icon: "对" },
              { value: "×", label: "错误", icon: "错" }
            ].map((item) => {
              const chosen =
                complete || revealed ? record?.value === item.value : selected === item.value;
              const isCorrect = answerVisible && item.value === question.answer;
              const isWrongChoice =
                complete && record?.correct === false && record.value === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={complete}
                  role="radio"
                  aria-checked={chosen}
                  className={`judge-option ${chosen ? "chosen" : ""} ${
                    isCorrect ? "answer-correct" : ""
                  } ${isWrongChoice ? "answer-wrong" : ""}`}
                  onClick={() => setSelected(item.value)}
                >
                  <span>{item.icon}</span>
                  <strong>{item.label}</strong>
                  {isCorrect && <Check size={18} />}
                  {isWrongChoice && <XCircle size={18} />}
                </button>
              );
            })}
          </div>
        )}

        {(question.type === "blank" || question.type === "short") && (
          <div className="open-answer-box">
            {question.type === "blank" ? (
              <input
                type="text"
                value={typed}
                disabled={complete}
                onChange={(event) => setTyped(event.target.value)}
                placeholder="请输入你的答案"
                aria-label="你的答案"
              />
            ) : (
              <textarea
                value={typed}
                disabled={complete}
                onChange={(event) => setTyped(event.target.value)}
                placeholder="请先写出你的思路和答案，再核对参考答案"
                rows={6}
                aria-label="你的答案"
              />
            )}
          </div>
        )}

        {question.type === "blank" || question.type === "short" ? (
          !complete && !revealed ? (
            <div className="question-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={question.type === "short" ? !typed.trim() : false}
                onClick={revealOpenAnswer}
              >
                <Eye size={17} /> 核对参考答案
              </button>
              <span className="action-hint">核对后由你确认答对或答错</span>
            </div>
          ) : null
        ) : (
          !complete && (
            <div className="question-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={!selected}
                onClick={() => submitObjective()}
              >
                确认答案
              </button>
              <span className="action-hint">提交后立即判分</span>
            </div>
          )
        )}

        {answerVisible && (
          <div
            className={`answer-panel ${
              complete ? (record?.correct ? "is-correct" : "is-wrong") : "is-reference"
            }`}
          >
            {complete && (
              <div className="result-banner">
                {record?.correct ? (
                  <>
                    <CheckCircle2 size={21} /> 回答正确
                  </>
                ) : (
                  <>
                    <XCircle size={21} /> 本题答错了
                  </>
                )}
                {mode === "wrong" && record?.correct && (
                  <span>已移入“已重做”</span>
                )}
              </div>
            )}

            {!complete &&
              question.type !== "choice" &&
              question.type !== "judge" && (
                <div className="reference-heading">
                  <Eye size={17} /> 参考答案
                </div>
              )}

            {(complete || question.type === "blank" || question.type === "short") && (
              <div className="reference-answer">
                {question.type === "choice" || question.type === "judge" ? (
                  <>
                    <strong>正确答案：{question.answer}.</strong>
                    <span>{prettyQuestionText(question.answerText)}</span>
                  </>
                ) : (
                  prettyQuestionText(question.answerText || question.answer)
                )}
              </div>
            )}

            {!complete &&
              (question.type === "blank" || question.type === "short") && (
                <div className="self-assess">
                  <p>对照参考答案后，请选择本题结果：</p>
                  <div>
                    <button
                      type="button"
                      className="button button-success"
                      onClick={() => selfAssess(true)}
                    >
                      <Check size={17} /> 我答对了
                    </button>
                    <button
                      type="button"
                      className="button button-danger-soft"
                      onClick={() => selfAssess(false)}
                    >
                      <RotateCcw size={16} /> 我答错了
                    </button>
                  </div>
                </div>
              )}
          </div>
        )}

        {complete && question.sourceAnswer && question.sourceAnswer !== question.answer && (
          <details className="correction-note">
            <summary>查看校对说明</summary>
            <p>
              原始答案为“{question.sourceAnswer}”，已根据知识点与原题意校对修正为当前答案。
            </p>
          </details>
        )}
      </article>

      <div className="question-nav">
        <button
          type="button"
          className="button button-ghost"
          onClick={onPrevious}
          disabled={!canPrevious}
        >
          <ChevronLeft size={18} /> 上一题
        </button>
        <span className="swipe-hint">触屏可左右滑动换题</span>
        <button
          type="button"
          className="button button-ghost"
          onClick={onNext}
          disabled={!canNext}
        >
          下一题 <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}
