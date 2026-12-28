import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const source = JSON.parse(
  fs.readFileSync(path.join(root, "src/data/source-questions.json"), "utf8")
);
const finalized = JSON.parse(
  fs.readFileSync(path.join(root, "src/data/questions.json"), "utf8")
);
const questions = finalized.questions;
const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

const expectedTypes = { choice: 343, judge: 61, blank: 163, short: 76 };
check(questions.length === 643, `总题数应为 643，实际 ${questions.length}`);
for (const [type, count] of Object.entries(expectedTypes)) {
  const actual = questions.filter((question) => question.type === type).length;
  check(actual === count, `${type} 题数应为 ${count}，实际 ${actual}`);
}
check(new Set(questions.map((question) => question.id)).size === 643, "题目 ID 存在重复");
check(
  questions.filter((question) => question.starred).length === 58,
  "星标题数量应为 58"
);
check(new Set(questions.map((question) => question.chapter)).size === 7, "章节数应为 7");
check(
  new Set(questions.map((question) => question.knowledgeId)).size === 32,
  "知识点数应为 32"
);
check(
  source.questions.every((item) => questions.some((next) => next.id === item.id)),
  "校对后题目 ID 与原始提取结果不一致"
);
check(questions.every((question) => question.stem.trim()), "存在空题干");
check(questions.every((question) => String(question.answer).trim()), "存在空答案");
check(
  questions
    .filter((question) => question.type === "choice")
    .every(
      (question) =>
        question.options?.length === 4 &&
        question.options.every((option) => option.text.trim()) &&
        ["A", "B", "C", "D"].includes(question.answer)
    ),
  "选择题选项或答案格式不正确"
);
check(
  questions
    .filter((question) => question.type === "judge")
    .every((question) => ["√", "×"].includes(question.answer)),
  "判断题答案格式不正确"
);

const forbidden = "\u9898\u5e93";
const serialized = JSON.stringify(finalized);
check(!serialized.includes(forbidden), "题目数据中出现了禁用词");
check(!serialized.includes("\ue003"), "题目数据仍包含私有区字符 U+E003");

const distDir = path.join(root, "dist");
if (fs.existsSync(distDir)) {
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(target);
      else if (/\.(html|js|css|json|webmanifest|svg)$/.test(entry.name)) {
        files.push(target);
      }
    }
  }
  walk(distDir);
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    check(
      !content.includes(forbidden),
      `构建产物出现禁用词：${path.relative(root, file)}`
    );
  }
}

if (failures.length) {
  console.error("DATA VALIDATION FAILED");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `DATA VALIDATION PASSED: ${questions.length} questions, ` +
    `${questions.filter((question) => question.starred).length} starred, ` +
    `${new Set(questions.map((question) => question.knowledgeId)).size} knowledge ids`
);
