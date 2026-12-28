import { describe, expect, it } from "vitest";
import { QUESTIONS, QUESTION_BY_ID } from "./questions";
import {
  applyWrongBookResult,
  createEmptyProgress,
  createFreePaper,
  recordChapterAnswer,
  recordPaperAnswer,
  toggleFavorite
} from "./progress";

describe("progress state rules", () => {
  it("adds a wrong answer once and moves it through redo states", () => {
    const question = QUESTIONS.find((item) => item.type === "choice")!;
    let progress = createEmptyProgress("backup-1");

    progress = applyWrongBookResult(progress, question, false, "chapter");
    progress = applyWrongBookResult(progress, question, false, "chapter");
    expect(Object.keys(progress.wrongBook)).toEqual([question.contentKey]);
    expect(progress.wrongBook[question.contentKey].status).toBe("todo");

    progress = applyWrongBookResult(progress, question, true, "wrong");
    expect(progress.wrongBook[question.contentKey].status).toBe("done");

    progress = applyWrongBookResult(progress, question, false, "paper");
    expect(progress.wrongBook[question.contentKey].status).toBe("todo");
  });

  it("deduplicates identical source questions in wrong book and favorites", () => {
    const byKey = Object.values(
      QUESTIONS.reduce<Record<string, typeof QUESTIONS>>((groups, question) => {
        (groups[question.contentKey] ??= []).push(question);
        return groups;
      }, {})
    ).find((group) => group.length > 1)!;
    const [first, second] = byKey;
    let progress = createEmptyProgress("backup-1");
    progress = applyWrongBookResult(progress, first, false, "chapter");
    progress = applyWrongBookResult(progress, second, false, "chapter");
    expect(Object.keys(progress.wrongBook)).toHaveLength(1);

    progress = toggleFavorite(progress, first);
    expect(Object.keys(progress.favorites)).toHaveLength(1);
    expect(progress.favorites[second.contentKey]).toBeTruthy();
    progress = toggleFavorite(progress, second);
    expect(Object.keys(progress.favorites)).toHaveLength(0);
  });

  it("keeps free-paper answers independent from chapter progress", () => {
    const [first, second] = QUESTIONS;
    let progress = createEmptyProgress("backup-1");
    progress = recordChapterAnswer(progress, 1, first.id, {
      value: first.answer,
      correct: true,
      submittedAt: 10
    });
    progress = createFreePaper(progress, [first.id, second.id], true);
    progress = recordPaperAnswer(progress, first.id, {
      value: first.answer,
      correct: false,
      submittedAt: 20
    });
    expect(progress.chapters["1"].answers[first.id].correct).toBe(true);
    expect(progress.freePaper?.answers[first.id].correct).toBe(false);

    const canonical = QUESTION_BY_ID.get(first.id)!;
    expect(canonical.id).toBe(first.id);
  });
});
