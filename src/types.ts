export type QuestionType = "choice" | "judge" | "blank" | "short";

export interface ChoiceOption {
  key: "A" | "B" | "C" | "D";
  text: string;
}

export interface Question {
  id: string;
  sourceId: number | string;
  sourceRow: number;
  sheet: string;
  type: QuestionType;
  typeLabel: string;
  chapter: number;
  knowledgeId: string;
  stem: string;
  starred: boolean;
  options?: ChoiceOption[];
  answer: string;
  answerText: string;
  contentKey: string;
  editable: boolean;
  edited?: boolean;
  sourceAnswer?: string;
  sourceNote?: string;
}

export interface AnswerRecord {
  value: string;
  revealed?: boolean;
  correct?: boolean;
  submittedAt: number;
}

export interface ChapterState {
  currentQuestionId?: string;
  answers: Record<string, AnswerRecord>;
  updatedAt: number;
}

export interface FreePaperState {
  id: string;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, AnswerRecord>;
  shuffled: boolean;
  createdAt: number;
  updatedAt: number;
}

export type WrongStatus = "todo" | "done";

export interface WrongEntry {
  questionId: string;
  contentKey: string;
  status: WrongStatus;
  updatedAt: number;
}

export interface FavoriteEntry {
  questionId: string;
  contentKey: string;
  addedAt: number;
}

export interface UserSettings {
  theme: "light" | "dark";
  fontScale: "normal" | "large" | "xlarge";
}

export interface ProgressState {
  version: 1;
  slot: string;
  deviceId: string;
  updatedAt: number;
  chapters: Record<string, ChapterState>;
  freePaper: FreePaperState | null;
  wrongBook: Record<string, WrongEntry>;
  favorites: Record<string, FavoriteEntry>;
  settings: UserSettings;
}

export interface SessionResponse {
  ok: true;
  slot: string;
  label: string;
  progress: ProgressState | null;
  sha: string | null;
  updatedAt: string | null;
}

export interface SyncResponse {
  ok: true;
  sha: string;
  updatedAt: string;
}

export type PracticeMode = "chapter" | "paper" | "wrong" | "favorite";

export type Route =
  | { name: "home" }
  | { name: "chapter"; chapter: number }
  | { name: "builder" }
  | { name: "paper" }
  | { name: "wrong" }
  | { name: "favorites" }
  | { name: "settings" };
