// Shared business rules for Topic Quiz retakes and Final Assessment one-chance resets.
// Keeping this in one small file guarantees CourseDetails, Result, and /start all agree!

const TEN_HOURS_MS = 10 * 60 * 60 * 1000;

// Format milliseconds into a friendly string like "9h 42m" or "12m"
const formatRemaining = (ms) => {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
};

/**
 * Evaluate whether a student can attempt/retake an assessment right now.
 *
 * Topic Quiz rules:
 *   - score < 50%  : 10-hour cooldown after submission while reviewing recommendations
 *   - 50% - 79%    : Can retake immediately to boost score to 80%+
 *   - score >= 80% : Mastered — no retake needed
 *
 * Final Assessment rules:
 *   - Passed       : Completed — no retake needed
 *   - Failed       : 1 chance per course completion; course progress resets to Topic 1.
 *                    Unlocks again ONLY after re-completing all published topics!
 */
const evaluateRetakeStatus = ({
  assessment,
  result,
  totalTopics = 0,
  completedTopicsCount = 0,
  allQuizzesPassed = true,
}) => {
  if (!result) {
    return {
      canRetake: false,
      reason: 'not_attempted',
      nextRetryAt: null,
      remainingMs: 0,
      statusLabel: 'Not Started',
      message: '',
    };
  }

  // --- TOPIC QUIZ & GENERAL QUIZ ---
  if (assessment.type === 'topic' || assessment.type === 'general') {
    if (result.percentage >= 80) {
      return {
        canRetake: false,
        reason: 'mastered',
        nextRetryAt: null,
        remainingMs: 0,
        statusLabel: 'Mastered (80%+)',
        message: 'Excellent! You scored 80% or above — no retake needed.',
      };
    }

    if (result.percentage >= 50) {
      return {
        canRetake: true,
        reason: 'improve_anytime',
        nextRetryAt: null,
        remainingMs: 0,
        statusLabel: 'Can Retake Anytime',
        message:
          'Good job passing! You can retake this quiz anytime to reach 80%+ mastery.',
      };
    }

    // Score < 50% -> 10-hour cooldown after latest submission
    const submittedMs = new Date(result.submittedAt || Date.now()).getTime();
    const retryMs = submittedMs + TEN_HOURS_MS;
    const remainingMs = retryMs - Date.now();

    if (remainingMs > 0) {
      return {
        canRetake: false,
        reason: 'cooldown',
        nextRetryAt: new Date(retryMs),
        remainingMs,
        statusLabel: `Retry in ${formatRemaining(remainingMs)}`,
        message: `Your score was below 50%. Review the recommended materials first — you can retake this quiz in ${formatRemaining(remainingMs)}.`,
      };
    }

    return {
      canRetake: true,
      reason: 'cooldown_complete',
      nextRetryAt: null,
      remainingMs: 0,
      statusLabel: 'Ready to Retake',
      message: 'Your 10-hour review period is complete. You can retake this quiz now!',
    };
  }

  // --- FINAL ASSESSMENT (1 chance per course cycle) ---
  if (result.passed) {
    return {
      canRetake: false,
      reason: 'final_passed',
      nextRetryAt: null,
      remainingMs: 0,
      statusLabel: 'Final Passed',
      message: 'Congratulations! You passed the Final Assessment.',
    };
  }

  // Failed Final Assessment: must re-complete ALL topics AND pass ALL topic quizzes again
  const topicsDone = totalTopics === 0 || completedTopicsCount >= totalTopics;
  if (topicsDone && allQuizzesPassed) {
    return {
      canRetake: true,
      reason: 'final_retry_unlocked',
      nextRetryAt: null,
      remainingMs: 0,
      statusLabel: 'Retry Unlocked',
      message:
        'You completed all topics and passed every topic quiz again! Your new Final Assessment attempt is unlocked.',
    };
  }

  return {
    canRetake: false,
    reason: 'final_failed_restart',
    nextRetryAt: null,
    remainingMs: 0,
    statusLabel: 'Restart Topics & Quizzes',
    message:
      'You did not pass the Final Assessment. All topics and topic quizzes have been reset — read every topic and pass every topic quiz again to unlock another attempt.',
  };
};

module.exports = {
  TEN_HOURS_MS,
  formatRemaining,
  evaluateRetakeStatus,
};
