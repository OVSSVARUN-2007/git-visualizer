from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.models import (
    ChallengeSubmission,
    CommandProgress,
    LearningProgress,
    Profile,
    QuizAttempt,
    User,
)
from app.db.session import get_db

router = APIRouter(prefix="/progress", tags=["progress"])


class QuizScoreInput(BaseModel):
    score: int = Field(ge=0)
    total: int = Field(ge=1)


class ProgressSyncRequest(BaseModel):
    completed_lessons: list[str] = Field(default_factory=list)
    studied_commands: list[str] = Field(default_factory=list)
    completed_challenges: list[str] = Field(default_factory=list)
    completed_scenarios: list[str] = Field(default_factory=list)
    quiz_scores: dict[str, QuizScoreInput] = Field(default_factory=dict)
    xp: int = Field(ge=0, default=0)


@router.post("/sync")
def sync_progress(
    payload: ProgressSyncRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    if profile and payload.xp > profile.xp:
        profile.xp = payload.xp

    existing_lessons = {
        lp.lesson_id
        for lp in db.query(LearningProgress).filter(LearningProgress.user_id == current_user.id).all()
    }
    for lesson_id in payload.completed_lessons:
        if lesson_id not in existing_lessons:
            db.add(LearningProgress(user_id=current_user.id, lesson_id=lesson_id, completed=True))

    existing_cmds = {
        cp.command_id
        for cp in db.query(CommandProgress).filter(CommandProgress.user_id == current_user.id).all()
    }
    for cmd_id in payload.studied_commands:
        if cmd_id not in existing_cmds:
            db.add(CommandProgress(user_id=current_user.id, command_id=cmd_id))

    db.commit()
    return {
        "status": "synced",
        "xp": profile.xp if profile else payload.xp,
        "completed_lessons_count": len(set(payload.completed_lessons) | existing_lessons),
    }


@router.get("/me")
def get_my_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    lessons = [
        lp.lesson_id
        for lp in db.query(LearningProgress).filter(LearningProgress.user_id == current_user.id).all()
    ]
    commands = [
        cp.command_id
        for cp in db.query(CommandProgress).filter(CommandProgress.user_id == current_user.id).all()
    ]
    challenges = [
        cs.challenge_id
        for cs in db.query(ChallengeSubmission)
        .filter(ChallengeSubmission.user_id == current_user.id, ChallengeSubmission.passed.is_(True))
        .all()
    ]
    quizzes = [
        {"lesson_id": qa.lesson_id, "score": qa.score, "total": qa.total}
        for qa in db.query(QuizAttempt).filter(QuizAttempt.user_id == current_user.id).all()
    ]
    return {
        "xp": profile.xp if profile else 0,
        "streak_days": profile.streak_days if profile else 1,
        "completed_lessons": lessons,
        "studied_commands": commands,
        "completed_challenges": challenges,
        "quiz_attempts": quizzes,
    }


class ChallengeSubmitRequest(BaseModel):
    passed: bool
    commands: list[str] = Field(default_factory=list)


@router.post("/challenges/{challenge_id}/submit")
def submit_challenge(
    challenge_id: str,
    payload: ChallengeSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = ChallengeSubmission(
        user_id=current_user.id,
        challenge_id=challenge_id,
        passed=payload.passed,
        commands_json=payload.commands,
    )
    db.add(sub)
    db.commit()
    return {"status": "recorded", "challenge_id": challenge_id, "passed": payload.passed}


@router.post("/quizzes/{lesson_id}/attempt")
def record_quiz_attempt(
    lesson_id: str,
    payload: QuizScoreInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempt = QuizAttempt(
        user_id=current_user.id,
        lesson_id=lesson_id,
        score=payload.score,
        total=payload.total,
    )
    db.add(attempt)
    db.commit()
    return {"status": "recorded", "lesson_id": lesson_id, "score": payload.score, "total": payload.total}
