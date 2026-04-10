const pool = require('../../db/db');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = 'gemini-2.0-flash';
const MIN_REVIEWS = 3;


async function getResumeReviews(resumeId) {
    const result = await pool.query(
        `SELECT reviewer_id, verdict, feedback, review_duration, created_at
        FROM reviews 
        WHERE resume_id = $1
            AND feedback IS NOT NULL
            AND TRIM(feedback) <> ''
        ORDER BY created_at ASC`,
        [resumeId]
    );
    return result.rows;
}

function buildPrompt(reviews) {
    const formattedReviews = reviews.map((review, index) => {
        return [
            `Review ${index + 1}:`,
            `Verdict: ${review.verdict}`,
            `Feedback: ${review.feedback}`
        ].join('\n');
    }).join('\n\n');

    return `
You are aggregating resume review feedback from multiple reviewers.

Write exactly 4 short plain-text lines.
Line 1 must start with "Overall:"
Line 2 must start with "Strengths:"
Line 3 must start with "Weaknesses:"
Line 4 must start with "Next steps:"

Keep the total response between 120 and 170 words.
Mention the main strengths, the main weaknesses, and 2 or 3 concrete improvements.

Strict output rules:
- Plain text only
- No markdown
- No bullet points
- No numbered lists
- No bold or italics
- No extra headings beyond the 4 required line labels
- No opening phrases like "Here is a summary"
- No closing phrases like "Let me know"
- Do not mention reviewers or verdict counts
- Do not use names

Merge repeated points and focus only on the most useful recurring feedback.

Resume reviews:
${formattedReviews}`.trim();
}

function normalizeAggregatedFeedback(feedback) {
    const cleaned = feedback
        .replace(/\r\n/g, '\n')
        .replace(/\*\*/g, '')
        .replace(/^[\s>*-]+/gm, '')
        .replace(/^\d+\.\s+/gm, '')
        .replace(/\s*(Overall:)/gi, '\n$1')
        .replace(/\s*(Strengths:)/gi, '\n$1')
        .replace(/\s*(Weaknesses:)/gi, '\n$1')
        .replace(/\s*(Next steps:)/gi, '\n$1')
        .trim();

    return cleaned
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');
}

async function generateFeedback(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
        })
    });

    if (!response.ok) {
        throw new Error(`Gemini request failed with status ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    return normalizeAggregatedFeedback(text);
}

async function saveAggFeedback(resumeId, feedback) {
    const result = await pool.query(
        `UPDATE resumes
        SET aggregated_feedback = $2
        WHERE resume_id = $1
        RETURNING resume_id, aggregated_feedback`,
        [resumeId, feedback]
    );
    return result.rows[0] || null;
}

async function aggregateResumeFeedback(resumeId) {
    if (!GEMINI_API_KEY) {
        throw new Error ('Gemini API key is missing!');
    }

    const reviews = await getResumeReviews(resumeId);

    if (reviews.length < MIN_REVIEWS) {
        return {
            skipped: true,
            reason: 'not_enough_reviews'
        };
    }

    const prompt = buildPrompt(reviews);
    const aggregatedFeedback = await generateFeedback(prompt);
    const updatedResume = await saveAggFeedback(resumeId, aggregatedFeedback)

    return {
        skipped: false,
        resume: updatedResume
    };
}

module.exports = {
    getResumeReviews,
    buildPrompt,
    normalizeAggregatedFeedback,
    generateFeedback,
    saveAggFeedback,
    aggregateResumeFeedback
};
