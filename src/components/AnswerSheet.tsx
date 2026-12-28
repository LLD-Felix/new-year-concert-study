import {
  Bookmark,
  Check,
  Star,
  X
} from "lucide-react";
import type { AnswerRecord, Question } from "../types";
import {
  knowledgeTitle,
  TYPE_META,
  TYPE_ORDER
} from "../data/taxonomy";
import { questionsByType } from "../lib/questions";

interface AnswerSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  questions: Question[];
  currentId?: string;
  getRecord: (questionId: string) => AnswerRecord | undefined;
  favoriteKeys?: Set<string>;
  onClose: () => void;
  onSelect: (question: Question) => void;
}

export function AnswerSheet({
  open,
  title,
  subtitle,
  questions,
  currentId,
  getRecord,
  favoriteKeys,
  onClose,
  onSelect
}: AnswerSheetProps) {
  if (!open) return null;

  return (
    <div className="sheet-backdrop" onMouseDown={onClose}>
      <aside
        className="answer-sheet"
        aria-label="答题卡"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="answer-sheet-head">
          <div>
            <p className="eyebrow">答题卡</p>
            <h2>{title}</h2>
            {subtitle && <span>{subtitle}</span>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭答题卡">
            <X size={20} />
          </button>
        </div>

        <div className="answer-sheet-legend">
          <span>
            <i className="legend-dot correct" /> 已答对
          </span>
          <span>
            <i className="legend-dot wrong" /> 需复习
          </span>
          <span>
            <i className="legend-dot empty" /> 未作答
          </span>
          <span>
            <Star size={12} fill="currentColor" /> 星标
          </span>
        </div>

        <div className="answer-sheet-scroll">
          {TYPE_ORDER.map((type) => {
            const items = questionsByType(questions, type);
            if (!items.length) return null;
            return (
              <section className="answer-sheet-group" key={type}>
                <h3>
                  {TYPE_META[type].label}
                  <span>{items.length} 题</span>
                </h3>
                <div className="answer-grid">
                  {items.map((question, index) => {
                    const record = getRecord(question.id);
                    const correct =
                      record?.correct === true
                        ? "correct"
                        : record?.correct === false
                          ? "wrong"
                          : "empty";
                    const active = currentId === question.id;
                    return (
                      <button
                        key={question.id}
                        type="button"
                        className={`answer-cell ${correct} ${active ? "active" : ""}`}
                        title={`${knowledgeTitle(question.knowledgeId)} · 第 ${index + 1} 题`}
                        onClick={() => {
                          onSelect(question);
                          onClose();
                        }}
                      >
                        {index + 1}
                        {record?.correct === true && (
                          <Check className="cell-check" size={10} strokeWidth={3} />
                        )}
                        {question.starred && <i className="cell-star" />}
                        {favoriteKeys?.has(question.contentKey) && (
                          <Bookmark className="cell-bookmark" size={9} fill="currentColor" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
