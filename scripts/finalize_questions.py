from __future__ import annotations

import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "src" / "data"
SOURCE = DATA_DIR / "source-questions.json"
CORRECTIONS = ROOT / "scripts" / "corrections.json"
OUTPUT = DATA_DIR / "questions.json"
AUDIT = DATA_DIR / "audit-report.json"


def normalize_content(value: str) -> str:
    return re.sub(r"[\s\u3000，。,.？?（）()、；;：:_-]+", "", value).lower()


def content_key(item: dict) -> str:
    source = "|".join(
        [
            item["type"],
            normalize_content(item["stem"]),
            "|".join(normalize_content(option["text"]) for option in item.get("options", [])),
        ]
    )
    return hashlib.sha256(source.encode("utf-8")).hexdigest()[:16]


def main() -> None:
    payload = json.loads(SOURCE.read_text(encoding="utf-8"))
    corrections = json.loads(CORRECTIONS.read_text(encoding="utf-8"))
    by_id = {item["id"]: item for item in payload["questions"]}

    applied: list[dict] = []
    for question_id, patch in corrections["questions"].items():
        if question_id not in by_id:
            raise KeyError(f"Correction refers to unknown question: {question_id}")
        item = by_id[question_id]
        original = {key: item.get(key) for key in patch if key != "note"}
        for key, value in patch.items():
            if key == "note":
                continue
            item[key] = value
        if "knowledgeId" in patch:
            item["chapter"] = int(str(patch["knowledgeId"]).split(".", 1)[0])
        if item["type"] == "choice":
            item["answerText"] = next(
                (option["text"] for option in item["options"] if option["key"] == item["answer"]),
                "",
            )
        elif "answer" in patch:
            item["answerText"] = item["answer"]
        item["edited"] = True
        item["sourceAnswer"] = original.get("answer", item.get("sourceAnswer", item["answer"]))
        applied.append({"id": question_id, "note": patch.get("note", "")})

    groups: dict[str, list[str]] = defaultdict(list)
    for item in payload["questions"]:
        key = content_key(item)
        item["contentKey"] = key
        groups[key].append(item["id"])
        item.setdefault("edited", False)
        item.setdefault("sourceAnswer", item["answer"])

    payload["meta"].update(
        {
            "questionCount": len(payload["questions"]),
            "chapterCount": len({item["chapter"] for item in payload["questions"]}),
            "knowledgeCount": len({item["knowledgeId"] for item in payload["questions"]}),
            "starredCount": sum(1 for item in payload["questions"] if item["starred"]),
            "correctedCount": len(applied),
        }
    )
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    duplicate_groups = [
        {"contentKey": key, "ids": ids}
        for key, ids in groups.items()
        if len(ids) > 1
    ]
    audit = {
        "meta": payload["meta"],
        "correctionsApplied": applied,
        "duplicateGroups": duplicate_groups,
        "checks": {
            "emptyStem": sum(not item["stem"] for item in payload["questions"]),
            "emptyAnswer": sum(not item["answer"] for item in payload["questions"]),
            "invalidChoiceAnswers": [
                item["id"]
                for item in payload["questions"]
                if item["type"] == "choice" and item["answer"] not in {"A", "B", "C", "D"}
            ],
            "invalidJudgeAnswers": [
                item["id"]
                for item in payload["questions"]
                if item["type"] == "judge" and item["answer"] not in {"√", "×"}
            ],
        },
    }
    AUDIT.write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Finalized {len(payload['questions'])} questions with {len(applied)} corrections")


if __name__ == "__main__":
    main()
