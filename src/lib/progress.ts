import type {
  AnswerRecord,
  FreePaperState,
  PracticeMode,
  ProgressState,
  Question,
  UserSettings,
  WrongEntry
} from "../types";
import { canonicalQuestion, normalizeTypedAnswer } from "./questions";

const STORAGE_PREFIX = "ny-study:";

export interface StoredWorkspace {
  progress: ProgressState;
  baseSha: string | null;
  dirty: boolean;
  dirtySince: number | null;
  lastSyncAt: number | null;
}

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: "light",
  fontScale: "normal"
};

export function createEmptyProgress(slot: string): ProgressState {
  const now = Date.now();
  return {
    version: 1,
    slot,
    deviceId: uid("device"),
    updatedAt: now,
    chapters: {},
    freePaper: null,
    wrongBook: {},
    favorites: {},
    settings: { ...DEFAULT_SETTINGS }
  };
}

export function storageKey(slot: string): string {
  return `${STORAGE_PREFIX}workspace:${slot}`;
}

export function loadWorkspace(slot: string): StoredWorkspace | null {
  try {
    const raw = localStorage.getItem(storageKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredWorkspace;
    if (!parsed?.progress || parsed.progress.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkspace(workspace: StoredWorkspace): void {
  try {
    localStorage.setItem(storageKey(workspace.progress.slot), JSON.stringify(workspace));
  } catch {
    // The UI keeps running with in-memory state when browser storage is unavailable.
  }
}

export function removeWorkspace(slot: string): void {
  localStorage.removeItem(storageKey(slot));
}

export function touchProgress(progress: ProgressState): ProgressState {
  return { ...progress, updatedAt: Date.now() };
}

export function setChapterQuestion(
  progress: ProgressState,
  chapterId: number,
  questionId: string
): ProgressState {
  const key = String(chapterId);
  const current = progress.chapters[key] ?? { answers: {}, updatedAt: Date.now() };
  return touchProgress({
    ...progress,
    chapters: {
      ...progress.chapters,
      [key]: { ...current, currentQuestionId: questionId, updatedAt: Date.now() }
    }
  });
}

export function recordChapterAnswer(
  progress: ProgressState,
  chapterId: number,
  questionId: string,
  record: AnswerRecord
): ProgressState {
  const key = String(chapterId);
  const current = progress.chapters[key] ?? { answers: {}, updatedAt: Date.now() };
  return touchProgress({
    ...progress,
    chapters: {
      ...progress.chapters,
      [key]: {
        ...current,
        currentQuestionId: questionId,
        answers: { ...current.answers, [questionId]: record },
        updatedAt: Date.now()
      }
    }
  });
}

export function createFreePaper(
  progress: ProgressState,
  questionIds: string[],
  shuffled: boolean
): ProgressState {
  const now = Date.now();
  const paper: FreePaperState = {
    id: uid("paper"),
    questionIds,
    currentIndex: 0,
    answers: {},
    shuffled,
    createdAt: now,
    updatedAt: now
  };
  return touchProgress({ ...progress, freePaper: paper });
}

export function setPaperIndex(progress: ProgressState, index: number): ProgressState {
  if (!progress.freePaper) return progress;
  return touchProgress({
    ...progress,
    freePaper: {
      ...progress.freePaper,
      currentIndex: Math.max(0, index),
      updatedAt: Date.now()
    }
  });
}

export function recordPaperAnswer(
  progress: ProgressState,
  questionId: string,
  record: AnswerRecord
): ProgressState {
  if (!progress.freePaper) return progress;
  return touchProgress({
    ...progress,
    freePaper: {
      ...progress.freePaper,
      answers: { ...progress.freePaper.answers, [questionId]: record },
      updatedAt: Date.now()
    }
  });
}

export function applyWrongBookResult(
  progress: ProgressState,
  question: Question,
  correct: boolean,
  mode: PracticeMode
): ProgressState {
  const canonical = canonicalQuestion(question);
  const key = question.contentKey;
  const existing = progress.wrongBook[key];

  if (!correct) {
    const entry: WrongEntry = {
      questionId: canonical.id,
      contentKey: key,
      status: "todo",
      updatedAt: Date.now()
    };
    return touchProgress({
      ...progress,
      wrongBook: { ...progress.wrongBook, [key]: entry }
    });
  }

  if (mode === "wrong" && existing) {
    return touchProgress({
      ...progress,
      wrongBook: {
        ...progress.wrongBook,
        [key]: { ...existing, status: "done", updatedAt: Date.now() }
      }
    });
  }

  return progress;
}

export function toggleFavorite(
  progress: ProgressState,
  question: Question
): ProgressState {
  const canonical = canonicalQuestion(question);
  const key = question.contentKey;
  const favorites = { ...progress.favorites };
  if (favorites[key]) {
    delete favorites[key];
  } else {
    favorites[key] = {
      questionId: canonical.id,
      contentKey: key,
      addedAt: Date.now()
    };
  }
  return touchProgress({ ...progress, favorites });
}

export function updateSettings(
  progress: ProgressState,
  patch: Partial<UserSettings>
): ProgressState {
  return touchProgress({
    ...progress,
    settings: { ...progress.settings, ...patch }
  });
}

export function isAnswerComplete(record?: AnswerRecord): boolean {
  return Boolean(record && record.correct !== undefined);
}

export function isAutoCorrect(question: Question, value: string): boolean {
  if (question.type === "choice" || question.type === "judge") {
    return value === question.answer;
  }
  if (question.type === "blank") {
    return normalizeTypedAnswer(value) === normalizeTypedAnswer(question.answer);
  }
  return false;
}

export function mergeProgress(
  local: ProgressState,
  remote: ProgressState
): ProgressState {
  const chapters: ProgressState["chapters"] = {};
  const chapterKeys = new Set([
    ...Object.keys(local.chapters),
    ...Object.keys(remote.chapters)
  ]);

  for (const key of chapterKeys) {
    const left = local.chapters[key];
    const right = remote.chapters[key];
    const answers: Record<string, AnswerRecord> = { ...(left?.answers ?? {}) };
    for (const [questionId, record] of Object.entries(right?.answers ?? {})) {
      const current = answers[questionId];
      if (!current || record.submittedAt > current.submittedAt) {
        answers[questionId] = record;
      }
    }
    const leftNewer = (left?.updatedAt ?? 0) >= (right?.updatedAt ?? 0);
    chapters[key] = {
      answers,
      currentQuestionId: leftNewer
        ? left?.currentQuestionId ?? right?.currentQuestionId
        : right?.currentQuestionId ?? left?.currentQuestionId,
      updatedAt: Math.max(left?.updatedAt ?? 0, right?.updatedAt ?? 0)
    };
  }

  const wrongBook: ProgressState["wrongBook"] = { ...local.wrongBook };
  for (const [key, entry] of Object.entries(remote.wrongBook)) {
    const current = wrongBook[key];
    if (!current || entry.updatedAt > current.updatedAt) {
      wrongBook[key] = entry;
    }
  }

  const favorites: ProgressState["favorites"] = { ...local.favorites };
  for (const [key, entry] of Object.entries(remote.favorites)) {
    const current = favorites[key];
    if (!current || entry.addedAt > current.addedAt) {
      favorites[key] = entry;
    }
  }

  let freePaper = local.freePaper;
  if (remote.freePaper && (!freePaper || remote.freePaper.updatedAt > freePaper.updatedAt)) {
    freePaper = remote.freePaper;
  }

  return {
    ...local,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    chapters,
    wrongBook,
    favorites,
    freePaper,
    settings:
      local.updatedAt >= remote.updatedAt ? local.settings : remote.settings
  };
}
