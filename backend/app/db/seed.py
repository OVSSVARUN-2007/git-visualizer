import json
from pathlib import Path
from sqlalchemy.orm import Session

from app.db.models import (
    Achievement,
    Command,
    CommandExample,
    CommandOption,
    LearningModule,
    Lesson,
    PracticeChallenge,
    QuizQuestion,
)

SEED_ACHIEVEMENTS = [
    ("first-commit", "First Snapshot", "Complete your first lesson or challenge", 50),
    ("command-explorer", "CLI Navigator", "Study 10 or more Git commands", 75),
    ("dag-architect", "DAG Architect", "Complete 3 or more Practice Arena challenges", 150),
    ("incident-responder", "Incident Responder", "Solve 3 Real-World Git Mastery scenarios", 200),
    ("git-master", "Gitverse Master", "Complete all 18 curriculum modules", 500),
]

SEED_JSON_PATH = Path(__file__).resolve().parent / "catalog_seed.json"


def seed_initial_catalog(db: Session) -> None:
    data = json.loads(SEED_JSON_PATH.read_text(encoding="utf-8"))

    existing_mods = {m.id for m in db.query(LearningModule.id).all()}
    existing_lessons = {l.id for l in db.query(Lesson.id).all()}
    existing_quizzes = {q.id for q in db.query(QuizQuestion.id).all()}

    for idx, mod in enumerate(data.get("modules", []), start=1):
        if mod["id"] not in existing_mods:
            db.add(
                LearningModule(
                    id=mod["id"],
                    number=mod["number"],
                    title=mod["title"],
                    difficulty=mod["difficulty"],
                    description=mod["description"],
                    sort_order=idx,
                )
            )
            db.flush()

        for l_idx, lesson in enumerate(mod.get("lessons", []), start=1):
            if lesson["id"] not in existing_lessons:
                db.add(
                    Lesson(
                        id=lesson["id"],
                        module_id=mod["id"],
                        title=lesson["title"],
                        summary=lesson["summary"],
                        duration_minutes=lesson.get("durationMinutes", 10),
                        content_json={
                            "objectives": lesson.get("objectives", []),
                            "sections": lesson.get("sections", []),
                            "commandsCovered": lesson.get("commandsCovered", []),
                            "demoPreset": lesson.get("demoPreset", "basic"),
                            "demoCommands": lesson.get("demoCommands", []),
                        },
                        sort_order=l_idx,
                    )
                )
                db.flush()

            for q in lesson.get("quiz", []):
                if q["id"] not in existing_quizzes:
                    db.add(
                        QuizQuestion(
                            id=q["id"],
                            lesson_id=lesson["id"],
                            question_text=q["question"],
                            options_json=q.get("options", []),
                            correct_index=q.get("correctIndex", 0),
                            explanation=q.get("explanation", ""),
                        )
                    )

    existing_cmds = {c.id for c in db.query(Command.id).all()}
    for cmd in data.get("commands", []):
        if cmd["id"] not in existing_cmds:
            db.add(
                Command(
                    id=cmd["id"],
                    name=cmd["name"],
                    kind=cmd["kind"],
                    category=cmd["category"],
                    difficulty=cmd["difficulty"],
                    purpose=cmd["purpose"],
                    detailed_explanation=cmd["detailedExplanation"],
                    syntax=cmd["syntax"],
                    internal_behavior=cmd["internalBehavior"],
                    safety_warning=cmd.get("safetyWarning"),
                )
            )
            db.flush()

            for opt in cmd.get("options", []):
                db.add(
                    CommandOption(
                        command_id=cmd["id"],
                        flag=opt["flag"],
                        description=opt["description"],
                    )
                )
            for ex in cmd.get("examples", []):
                db.add(
                    CommandExample(
                        command_id=cmd["id"],
                        level=ex["level"],
                        command_line=ex["command"],
                        description=ex["description"],
                        expected_output=ex.get("expectedOutput", ""),
                        output_explanation=ex.get("outputExplanation", ""),
                    )
                )

    existing_challenges = {c.id for c in db.query(PracticeChallenge.id).all()}
    for ch in data.get("challenges", []):
        if ch["id"] not in existing_challenges:
            db.add(
                PracticeChallenge(
                    id=ch["id"],
                    title=ch["title"],
                    difficulty=ch["difficulty"],
                    category=ch["category"],
                    xp_reward=ch.get("xp", 100),
                    scenario=ch["scenario"],
                    objective=ch["objective"],
                    preset_key=ch.get("preset", "basic"),
                )
            )

    existing_ach = {a.id for a in db.query(Achievement.id).all()}
    for ach_id, name, desc, xp_bonus in SEED_ACHIEVEMENTS:
        if ach_id not in existing_ach:
            db.add(Achievement(id=ach_id, name=name, description=desc, xp_bonus=xp_bonus))

    db.commit()
