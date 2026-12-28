import rawData from "../data/questions.json";
import type { Question, QuestionType } from "../types";
import { TYPE_ORDER } from "../data/taxonomy";

export const QUESTIONS = rawData.questions as Question[];

export const QUESTION_BY_ID = new Map(QUESTIONS.map((question) => [question.id, question]));

export const TYPE_RANK: Record<QuestionType, number> = {
  choice: 0,
  judge: 1,
  blank: 2,
  short: 3
};

export const CANONICAL_BY_CONTENT = new Map<string, Question>();
for (const question of QUESTIONS) {
  if (!CANONICAL_BY_CONTENT.has(question.contentKey)) {
    CANONICAL_BY_CONTENT.set(question.contentKey, question);
  }
}

export function sortQuestions(list: Question[]): Question[] {
  return [...list].sort((a, b) => {
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    if (TYPE_RANK[a.type] !== TYPE_RANK[b.type]) return TYPE_RANK[a.type] - TYPE_RANK[b.type];
    const aKnown = Number.parseFloat(a.knowledgeId);
    const bKnown = Number.parseFloat(b.knowledgeId);
    if (Number.isFinite(aKnown) && Number.isFinite(bKnown) && aKnown !== bKnown) {
      return aKnown - bKnown;
    }
    return a.sourceRow - b.sourceRow;
  });
}

export const SORTED_QUESTIONS = sortQuestions(QUESTIONS);

export function chapterQuestions(chapterId: number): Question[] {
  return SORTED_QUESTIONS.filter((question) => question.chapter === chapterId);
}

export function questionsByType(list: Question[], type: QuestionType): Question[] {
  return list.filter((question) => question.type === type);
}

export function canonicalQuestion(question: Question): Question {
  return CANONICAL_BY_CONTENT.get(question.contentKey) ?? question;
}

export function availableQuestions(
  chapters: number[],
  types: QuestionType[]
): Question[] {
  const chapterSet = new Set(chapters);
  const typeSet = new Set(types);
  return SORTED_QUESTIONS.filter(
    (question) => chapterSet.has(question.chapter) && typeSet.has(question.type)
  );
}

export function samplePaper(
  chapters: number[],
  typeCounts: Record<QuestionType, number>,
  shuffled: boolean
): Question[] {
  const selectedTypes = TYPE_ORDER.filter((type) => (typeCounts[type] ?? 0) > 0);
  const pool = availableQuestions(chapters, [...selectedTypes]);
  const chosen: Question[] = [];

  for (const type of TYPE_ORDER) {
    const count = Math.min(typeCounts[type] ?? 0, pool.filter((q) => q.type === type).length);
    if (count <= 0) continue;
    const candidates = shuffle(pool.filter((question) => question.type === type));
    chosen.push(...candidates.slice(0, count));
  }

  return shuffled ? shuffle(chosen) : sortQuestions(chosen);
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

export function normalizeTypedAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[，。,.；;：:、\s"'“”‘’（）()<>《》【】\[\]_\-]/g, "")
    .replace(/->|→|=>/g, "→");
}

export function prettyQuestionText(text: string): string {
  return text.replace(/\u3000+/g, " ").trim();
}
