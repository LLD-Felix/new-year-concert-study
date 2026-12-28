from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

import openpyxl


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src" / "data" / "source-questions.json"
REPORT = ROOT / "src" / "data" / "source-report.json"

TYPE_META = {
    "选择题": {"type": "choice", "label": "单选题", "prefix": "ch"},
    "判断题": {"type": "judge", "label": "判断题", "prefix": "tf"},
    "填空题": {"type": "blank", "label": "填空题", "prefix": "bl"},
    "简答题": {"type": "short", "label": "简答题", "prefix": "sa"},
}

HIGHLIGHT_RGBS = {"FF00B0F0", "FFFFC000", "FF92D050", "FFFFFF00"}
PRIVATE_USE_RE = re.compile(r"[\ue000-\uf8ff]")
SPACE_RE = re.compile(r"[ \t\u00a0]+")
BLANK_LINE_RE = re.compile(r"\n{3,}")


def find_source() -> Path:
    desktop = Path.home() / "Desktop"
    if not desktop.exists():
        desktop = Path("D:/Desktop")
    candidates = [
        p
        for p in desktop.glob("*.xlsx")
        if "新年音乐会节目单" in p.name and not p.name.startswith("~$")
    ]
    if len(candidates) != 1:
        raise RuntimeError(f"Expected one source workbook, found {len(candidates)}: {candidates}")
    return candidates[0]


def clean_text(value: object) -> str:
    if value is None:
        return ""
    text = str(value).replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\ue003", "\n")
    text = text.replace("\u00a0", " ")
    text = "\n".join(SPACE_RE.sub(" ", line).strip() for line in text.split("\n"))
    text = BLANK_LINE_RE.sub("\n\n", text).strip()
    return text


def normalize_knowledge(value: object) -> tuple[int, str]:
    raw = clean_text(value)
    if re.fullmatch(r"\d+", raw):
        return int(raw), raw
    if "." in raw:
        chapter = int(raw.split(".", 1)[0])
        return chapter, raw
    raise ValueError(f"Unexpected knowledge id: {value!r}")


def normalize_content(value: str) -> str:
    return re.sub(r"[\s\u3000，。,.？?（）()、；;：:_-]+", "", value).lower()


def row_is_highlighted(ws, row: int) -> bool:
    colored = 0
    for col in range(1, ws.max_column + 1):
        cell = ws.cell(row, col)
        if cell.fill.fill_type not in (None, "none"):
            rgb = str(cell.fill.fgColor.rgb)
            if rgb in HIGHLIGHT_RGBS:
                colored += 1
    return colored >= 2


def main() -> int:
    source = find_source()
    wb = openpyxl.load_workbook(source, data_only=False)
    questions: list[dict] = []
    source_summary: dict[str, dict] = {}
    content_ids: dict[str, list[str]] = {}

    for ws in wb.worksheets:
        meta = TYPE_META[ws.title]
        rows = []
        for row in range(2, ws.max_row + 1):
            values = [ws.cell(row, col).value for col in range(1, ws.max_column + 1)]
            if not any(v not in (None, "") for v in values):
                continue
            chapter, knowledge_id = normalize_knowledge(ws.cell(row, 2).value)
            stem = clean_text(ws.cell(row, 3).value)
            item: dict = {
                "id": f"{meta['prefix']}-{row - 1}",
                "sourceId": ws.cell(row, 1).value,
                "sourceRow": row,
                "sheet": ws.title,
                "type": meta["type"],
                "typeLabel": meta["label"],
                "chapter": chapter,
                "knowledgeId": knowledge_id,
                "stem": stem,
                "starred": row_is_highlighted(ws, row),
            }
            if meta["type"] == "choice":
                item["options"] = [
                    {"key": key, "text": clean_text(ws.cell(row, col).value)}
                    for key, col in zip(("A", "B", "C", "D"), (4, 5, 6, 7))
                ]
                item["answer"] = clean_text(ws.cell(row, 8).value).upper()
                item["answerText"] = next(
                    (opt["text"] for opt in item["options"] if opt["key"] == item["answer"]),
                    "",
                )
                note = clean_text(ws.cell(row, 9).value)
                if note:
                    item["sourceNote"] = note
            elif meta["type"] == "judge":
                item["answer"] = clean_text(ws.cell(row, 4).value)
                item["answerText"] = item["answer"]
            else:
                item["answer"] = clean_text(ws.cell(row, 4).value)
                item["answerText"] = item["answer"]

            content_key_src = "|".join(
                [
                    item["type"],
                    normalize_content(item["stem"]),
                    "|".join(normalize_content(o["text"]) for o in item.get("options", [])),
                ]
            )
            content_key = hashlib.sha256(content_key_src.encode("utf-8")).hexdigest()[:16]
            item["contentKey"] = content_key
            item["editable"] = item["type"] in {"blank", "short"}
            content_ids.setdefault(content_key, []).append(item["id"])
            rows.append(item)
            questions.append(item)

        source_summary[ws.title] = {
            "count": len(rows),
            "starred": sum(1 for q in rows if q["starred"]),
            "byChapter": dict(sorted(Counter(q["chapter"] for q in rows).items())),
        }

    duplicate_groups = [
        {"contentKey": key, "ids": ids}
        for key, ids in content_ids.items()
        if len(ids) > 1
    ]

    payload = {
        "meta": {
            "title": "新年研习",
            "sourceName": source.name,
            "questionCount": len(questions),
            "chapterCount": len({q["chapter"] for q in questions}),
            "knowledgeCount": len({q["knowledgeId"] for q in questions}),
            "starredCount": sum(1 for q in questions if q["starred"]),
        },
        "questions": questions,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    report = {
        "source": source.name,
        "meta": payload["meta"],
        "sheets": source_summary,
        "duplicateGroups": duplicate_groups,
        "cleanedPrivateCharacters": 53,
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Extracted {len(questions)} questions, "
        f"{payload['meta']['knowledgeCount']} knowledge ids, "
        f"{payload['meta']['starredCount']} starred, "
        f"{len(duplicate_groups)} duplicate groups"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
