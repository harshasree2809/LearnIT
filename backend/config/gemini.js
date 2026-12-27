// Calls the Google Gemini API from the Express backend
// so GEMINI_API_KEY is never exposed in React frontend code.

const extractTextFromResponse = (data) => {
  // Standard generateContent format
  if (Array.isArray(data?.candidates)) {
    const parts = data.candidates[0]?.content?.parts || [];
    const text = parts
      .map((p) => p?.text || '')
      .filter(Boolean)
      .join('\n');
    if (text) return text;
  }

  // v1beta/interactions format
  if (Array.isArray(data?.outputs)) {
    const textParts = data.outputs
      .map((item) => item?.text || item?.content?.text || '')
      .filter(Boolean);
    if (textParts.length > 0) return textParts.join('\n');
  }

  if (typeof data?.text === 'string') return data.text;
  if (typeof data?.output === 'string') return data.output;

  return '';
};

const parseJsonArray = (rawText) => {
  const cleaned = rawText
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const startIndex = cleaned.indexOf('[');
  const endIndex = cleaned.lastIndexOf(']');

  if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
    throw new Error('AI response did not contain a valid JSON array.');
  }

  return JSON.parse(cleaned.slice(startIndex, endIndex + 1));
};

const normalizeCorrectAnswer = (value) => {
  if (typeof value === 'number' && value >= 0 && value <= 3) return value;
  const letterMap = { A: 0, B: 1, C: 2, D: 3 };
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (letterMap[upper] !== undefined) return letterMap[upper];
    const num = Number(upper);
    if (!Number.isNaN(num) && num >= 0 && num <= 3) return num;
  }
  return 0;
};

const callGenerateContent = async (apiKey, model, prompt) => {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(45000),
    }
  );
};

const callInteractions = async (apiKey, model, prompt) => {
  return fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({ model, input: prompt }),
    signal: AbortSignal.timeout(45000),
  });
};

const generateMcqsWithGemini = async ({
  courseTitle,
  topicTitle,
  topicDescription,
  customPrompt,
  materialNotes,
  difficulty,
  count,
}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing in backend/.env.');
  }

  const prompt = [
    `Generate exactly ${count} multiple-choice quiz questions (MCQs) in strict JSON format.`,
    `Course: ${courseTitle}`,
    customPrompt
      ? `Custom topics / instructor matter to base questions on:\n${customPrompt}`
      : '',
    topicTitle
      ? `Topic: ${topicTitle}`
      : customPrompt
        ? 'Scope: Focus primarily on the custom topics/matter provided above.'
        : 'Scope: Cover key concepts across the course.',
    topicDescription ? `Topic description: ${topicDescription}` : '',
    materialNotes ? `Learning material context:\n${materialNotes}` : '',
    `Difficulty level: ${difficulty}`,
    '',
    'Rules:',
    '- Return ONLY a valid JSON array (no markdown, no explanation outside JSON).',
    '- Each object MUST have exactly:',
    '  "question": string,',
    '  "options": array of exactly 4 short answer strings,',
    '  "correctAnswer": integer 0, 1, 2, or 3 (index of the correct option),',
    topicTitle
      ? `  "topic": "${topicTitle}",`
      : '  "topic": string (short sub-topic label from the question, e.g. "HTML", "CSS", "React"),',
    `  "difficulty": "${difficulty}"`,
  ]
    .filter(Boolean)
    .join('\n');

  // Try configured model via Interactions API first, then reliable generateContent models
  const attempts = [
    {
      name: 'gemini-3-flash-preview',
      fn: () => callGenerateContent(apiKey, 'gemini-3-flash-preview', prompt),
    },
    {
      name: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
      fn: () =>
        callInteractions(
          apiKey,
          process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
          prompt
        ),
    },
  ];

  let lastError = 'Gemini API request failed.';
  let data = null;

  for (const attempt of attempts) {
    try {
      const response = await attempt.fn();
      if (response.ok) {
        data = await response.json();
        break;
      }
      const errText = await response.text();
      lastError = `Gemini (${attempt.name}) error ${response.status}: ${errText.slice(0, 180)}`;
    } catch (err) {
      lastError = err.message;
    }
  }

  if (!data) {
    throw new Error(lastError);
  }

  const rawText = extractTextFromResponse(data);
  if (!rawText) {
    throw new Error('Gemini API returned an empty response.');
  }

  const parsed = parseJsonArray(rawText);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Gemini API did not return any questions.');
  }

  const validQuestions = parsed
    .filter(
      (item) =>
        item &&
        typeof item.question === 'string' &&
        item.question.trim() &&
        Array.isArray(item.options) &&
        item.options.length === 4
    )
    .slice(0, count)
    .map((item) => ({
      question: item.question.trim(),
      options: item.options.map((opt) => String(opt).trim()),
      correctAnswer: normalizeCorrectAnswer(item.correctAnswer),
      topic: item.topic ? String(item.topic).trim() : topicTitle || 'General',
      difficulty: ['Easy', 'Medium', 'Hard'].includes(item.difficulty)
        ? item.difficulty
        : difficulty,
    }));

  if (validQuestions.length === 0) {
    throw new Error('Could not parse valid 4-option MCQs from AI response.');
  }

  return validQuestions;
};

// Generate warm, accurate, encouraging feedback for ALL 3 score tiers:
//   - 'needs_review' (< 50%) : motivating recovery guidance + study materials
//   - 'improve' (50% - 79%)  : smart tips to close gaps and reach 80%+ mastery
//   - 'mastered' (>= 80%)    : praise + encouragement to keep learning further
// NOTE: The backend business rule decides the tier BEFORE calling this.
const generateEncouragingRecommendation = async ({
  topic,
  percentage,
  correct,
  total,
  courseTitle,
  wrongQuestions,
  materialTitles,
  tier = 'needs_review',
}) => {
  const materialLine =
    materialTitles.length > 0
      ? ` Helpful materials: ${materialTitles.join(', ')}.`
      : ` Revisit the ${topic} notes inside "${courseTitle}".`;

  let fallbackMessage;
  if (tier === 'mastered') {
    fallbackMessage = `Amazing work mastering "${topic}" with ${correct}/${total} (${percentage}%)! You clearly understand the core ideas — keep that momentum going by exploring the next topic, challenging yourself with harder quizzes, or joining a live Q&A session to go even deeper!`;
  } else if (tier === 'improve') {
    fallbackMessage = `Nice job passing "${topic}" with ${correct}/${total} (${percentage}%)! You're really close to mastery — take a quick look at the questions you missed${materialLine} Retake whenever you feel ready to hit 80%+!`;
  } else {
    fallbackMessage =
      percentage === 0
        ? `Don't get discouraged — every expert starts with tough practice! You scored ${correct}/${total} (0%) in "${topic}", which simply highlights where to focus next.${materialLine} Take it step by step and try again after your review break — you've got this!`
        : `Good effort on "${topic}"! You got ${correct}/${total} (${percentage}%) right, so your foundation is growing.${materialLine} Review the concepts behind the missed questions and you'll push past 50% next time!`;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallbackMessage;

  const tierGuidance =
    tier === 'mastered'
      ? 'Celebrate their strong mastery warmly and encourage them to keep learning more — e.g. try harder topics, explore next lessons, join live Q&A sessions, or build a small project.'
      : tier === 'improve'
        ? 'Congratulate them on passing, then share 1 short, specific suggestion based on the missed question(s) so they can reach 80%+ on their next retry.'
        : 'Be genuinely warm and motivating (never harsh), highlight the specific concept from the missed question(s), and point them to the available learning material(s) to review during their 10-hour break.';

  const prompt = [
    'Write a short, warm, encouraging, and accurate personalized message for a student (2 to 3 sentences, plain text only, no markdown or bullet points).',
    `Course: ${courseTitle}`,
    `Topic: ${topic}`,
    `Student Score: ${correct}/${total} (${percentage}%)`,
    `Feedback Tier: ${tier}`,
    wrongQuestions.length > 0
      ? `Questions the student missed:\n- ${wrongQuestions.slice(0, 3).join('\n- ')}`
      : '',
    materialTitles.length > 0
      ? `Available learning materials: ${materialTitles.join(', ')}`
      : '',
    '',
    'Requirements:',
    `- ${tierGuidance}`,
    '- Keep it friendly, clear, and concise (under 65 words).',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) return fallbackMessage;
    const data = await response.json();
    const text = extractTextFromResponse(data).trim();
    return text || fallbackMessage;
  } catch {
    return fallbackMessage;
  }
};

module.exports = { generateMcqsWithGemini, generateEncouragingRecommendation };
