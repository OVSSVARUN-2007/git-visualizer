from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.models import Achievement, Command, LearningModule, Lesson, PracticeChallenge
from app.db.session import get_db

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/modules")
def list_modules(db: Session = Depends(get_db)):
    rows = db.query(LearningModule).order_by(LearningModule.sort_order.asc()).all()
    lessons = db.query(Lesson).order_by(Lesson.sort_order.asc()).all()
    lessons_by_mod: dict[str, list[dict]] = {}
    for l in lessons:
        lessons_by_mod.setdefault(l.module_id, []).append(
            {
                "id": l.id,
                "title": l.title,
                "summary": l.summary,
                "duration_minutes": l.duration_minutes,
            }
        )
    return [
        {
            "id": m.id,
            "number": m.number,
            "title": m.title,
            "difficulty": m.difficulty,
            "description": m.description,
            "lessons": lessons_by_mod.get(m.id, []),
        }
        for m in rows
    ]


@router.get("/commands")
def list_commands(
    q: str = Query(default=""),
    kind: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Command)
    if kind:
        query = query.filter(Command.kind == kind)
    if category:
        query = query.filter(Command.category == category)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(Command.name.ilike(like) | Command.purpose.ilike(like))
    rows = query.order_by(Command.name.asc()).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "kind": c.kind,
            "category": c.category,
            "difficulty": c.difficulty,
            "purpose": c.purpose,
            "syntax": c.syntax,
        }
        for c in rows
    ]


@router.get("/challenges")
def list_challenges(db: Session = Depends(get_db)):
    rows = db.query(PracticeChallenge).all()
    return [
        {
            "id": ch.id,
            "title": ch.title,
            "difficulty": ch.difficulty,
            "category": ch.category,
            "xp_reward": ch.xp_reward,
            "scenario": ch.scenario,
            "objective": ch.objective,
            "preset_key": ch.preset_key,
        }
        for ch in rows
    ]


@router.get("/achievements")
def list_achievements(db: Session = Depends(get_db)):
    rows = db.query(Achievement).all()
    return [
        {"id": a.id, "name": a.name, "description": a.description, "xp_bonus": a.xp_bonus}
        for a in rows
    ]
