const pool = require('../../db/db');

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL;
const OLLAMA_MODEL = process.env.OLLAMA_MODEL;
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
    The premise is to crowdsource opinions on a resume.
    
    Your task is to:
    1. Identify the most common strength trends.
    2. Identify the most common weakness trends.
    3. Suggest 3 to 5 concrete improvements.
    4. Write a short overall summary.
    
    You should merge repeated points, focus on the most useful recurring feedback.
    Be concise, practical, and avoid using names. Use clear professional language.
    
    Resume reviews:
    ${formattedReviews}`.trim();
}

async function generateFeedback(prompt) {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt, 
            stream: false
        })
    });

    if (!response.ok) {
        throw new Error(`Ollama request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data.response?.trim() || '';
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
    if (!OLLAMA_BASE_URL || !OLLAMA_MODEL) {
        throw new Error ('Ollama config is missing!');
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
    generateFeedback,
    saveAggFeedback,
    aggregateResumeFeedback
};