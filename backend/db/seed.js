// Project entirely written in JS - seed in JS to be consistent
require('dotenv').config()

const crypto = require('crypto');
const { promisify } = require('util');
const {job_titles: job_titles} = require('./job_titles.json');
const pool = require('./db');

const scryptAsync = promisify(crypto.scrypt);
const DEFAULT_PASSWORD = 'password123';

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derivedKey = await scryptAsync(password, salt, 64);
    return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

// Config - decide amount of data to create below
const RESUME_COUNT = 50;
const USER_COUNT = 50;
const RECRUITER_COUNT = 3;
const GROUPS_PER_USER = 2;
const RESUMES_PER_GROUP = 3;
const REVIEWS_PER_RESUME = 20;
const MAX_AWARDS = 2;
const ADMIN_COUNT = 1;


const POSITIVE_FEEDBACK_OPTIONS = [
    'The layout is incredibly clean and easy to scan. Your section headers really stand out.',
    'I love the use of bullet points instead of dense paragraphs. It makes finding your key achievements effortless.',
    'The contact information is clearly visible at the very top. I know exactly how to reach you without searching.',
    'Your work experience is listed in perfect chronological order. This makes your career progression very clear right away.',
    'The font choice is highly professional an dhighly readable. It shows good attention to basic design principles.',
    'Including a concise smmary a tthe top was the right choice. It gives me a perfect snapshot of your professional identity.',
    'You did a fantastic job keepin gthis to a single page. It shows yout know how to prioritize important information.',
    'The use of bold text for job titles draws the eye exactly where it needs to go. I can instantly see your roles.',
    'Your education section is straightforward and perfectly positioned. It answers my basic qualification questoins immediately.',
    'The margins and whitespace make the whole document feel very balanced. It is visually pleasing rather than overwhelming.',
    'I immediately noticed the strong action verbs starting each bullet point. They give a great sense of momentum and impact.',
    'Your technical skills are neatly grouped in one easily scannable section. I can instantly verify you have the required tools.',
    'The overall consistency in formatting is excellent. Every date and location is aligned perfectly on the riht side.',
    'Highlighting quantitative metrics in your bullet points immediately caught my attention. It proves you focus on delivering real results.',
    'The subtle use of a secondary color adds a ne modern touch. It helps your resume stand out without looking unprofessional.',
    'Your certications are prominently displayed and highly relevant.',
    'You quickly highlight and establish your specialized expertise.',
    'The lack of obvious grammatical errors on a quick scna is refreshing. It demonstrates a strong attention to detail.',
    'Including links to your portfolio and LinkedIn is helpful. It gives me an esy way to see more of your work.',
    'You have clearly tailored the keywords to match industry standards. This makes your experience obvious at a glance.',
    'The clean separation between your profession experience and volunteer work is great. It highlights your well-rounded background seamlessly.',
    'Using a clear, sans-serif font makes this very easy to read on a screen. It shows you understand digital presentation.',
    'The objective statement is direct and does not rely on fluff. I instantly know what kind of role you are targeting.',
    'You managed to fit a lot of information without making it look cluttered. The formatting choices are strong.',
    'The progression of responsibilities across different roles is evident.',
    'You show a growth trajectory.',
    'Putting the most impressive achievements at the top of each role was a smart move. My eyes went straight to your best work.',
    'The consistent date format makes parsing you rtimeline fast. I did not have to pause to figure out your history.',
    'Your project section provides great context for your practical skills. It instantly adds depth to your abilties.',
    'The minimalist aesthetic works really well for a modern application. It lets the content speak entirely for itself.',
    'Highlighting specific software proficiencies right away saves me a lot of time. That is what I need to verify first.',
    'The overall document is highly polished and ready. It makes a good first impression.',
    'Clear formatting and a strong summary. Add one more quantified achievement to make it stand out.',
    'Relevant experience is easy to scan and the project work lines up well with the target role.',
    'Strong technical fit overall. Tightening a few bullet points would make the impact even clearer.',
    'Good role alignment and solid structure. Metrics are present and help support the accomplishments.'
]

const NEGATIVE_FEEDBACK_OPTIONS = [
    'The text is too dense and visually overwhelming.',
    'You need to use more whitespace and bullet points to break up your sections.',
    'I noticed a spelling error inthe first few seconds. This immediately suggest a lack of attention to detail.',
    'Your contact information is missing. I should not have to search the page to figure out how to email you.',
    'The font is too small an ddifficult to read quickly. Consider increasing it for better legibility.',
    'You used an unconventional layout that makes scanning hard. Stick to traditional, chronological formats so I know where to look.',
    'There is way too much empty space on the page. It looks like you do not have enough relevant experience to fill the document.',
    'Your job titles are buried within paragraphs of text. They nee to stand out with separation so your career path is obvious.',
    'The summary at the top is ful of buzzwords. Tell me exactly what you bring to the table intsead of using cliche.',
    'The dates of employment are inconsistently formatted. Align them clearly on the right so I cna track your timeline.',
    'This resume spills into a second pgae for no clear reason. Try to condense your older and less relevant experience.',
    'I do not see any quantifiable achievements in your bullet points. You need to show me the actual impact you had using clear metrics.',
    'The margins are so narow that it makes the pgae look cramped. Give the text some room to breathe to improve aesthetic.',
    'You included a photo which is generaly not recommended. It creates bias issues and distracts from your qualifications.',
    'The bullet points read like a job description rathre than personal accomplishments. Focus on what you achieved, not just your routine.',
    'You used several different fonts, which looks messy and unprofessional. Stick to one or two complementary fonts throughout the entire document.',
    'The contrast between the text and background color is too low. Make sure you use dark text on a light background for better readabilitiy, especially on screens.',
    'Your sklils section is massive, and unorganized. Group your skills into clear categories like languages or frameworks or tools.',
    'yo uincluded an objective statement that focuses on what you want from a job and nothing else. cange it to a summary that highlights the value you offer th ecompany.',
    'The layout is heavily graphic based and might not pass through applicant tracking systems. A ismpler text based format is much safer online.',
    'There are gaps in your employment history that are not addressed. A brief explanatory note would help calrify your timeline and prevent assumptions.',
    'You listed your high school education which is unnecessary at this stage in a career. focus the space on your higher education and recent professional projects.',
    'The bullet points are too long and wrap across more than thre lines. Keep them concise and punchy so they can be absorbed in a scan.',
    'Your email address is inappropriate for a job aplication. Create a simple address using variations of your first and last name.',
    'The formatting is completely inconsstent between different roles. Make sure every header, bullet style, and date matches from top to bottom.',
    'Your included personal hobbies are not relevant to the professional environment. Remove them to save space for more impactful career achievements.',
    'The technical skills you listed don not match the requirements for the role in your field. Make sure you tailor you rkeywords to the specific jobs you are targeting.',
    'Your project links are not clickable in this document format. Ensure URLs are active so I can navigate to your portfolio.',
    'I cannot easily tell what your current or recent role is. Ensure your experience is in strict reverse-chronologicla order.',
    'The use of dense paragraphs instead of nullet points slows down my reading significantly. Break up the text so I can scan much faster.',
    'It looks like oyu used a standard template iwthout replacing all the placeholder text. Always double check that ever ysection is uniquely yours.',
    'The resume has some useful experience, but the impact is too vague and the bullets need clearer results.',
    'There is a decent baseline here, though the role fit is not obvious enough yet for a strong recommendation.',
    'Formatting is readable, but the content needs stronger examples and more measurable outcomes.',
    'The experience section is a start, though it currently feels too general for this job target.'
]

const AWARD_NAMES = [
    {name: 'First Glance', type: 'screener'},
    {name: 'Quick Study', type: 'screener'},
    {name: 'Sharp Eye', type: 'screener'},
    {name: 'First Draft', type: 'applicant'},
    {name: 'Reviser', type: 'applicant'},
    {name: 'First Pass', type: 'pass_rate'},
    {name: 'On a Roll', type: 'streak'},
    {name: 'Constructive', type: 'quality'},
    {name: 'Mentor', type: 'quality'},
    {name: 'First Blood', type: 'hidden'},
    {name: 'Night Owl', type: 'hidden'},
    {name: 'Decisive', type: 'hidden'}
]

// Helper functions

// Gets a random item from a given list
function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
}

// random ints between ranges
// useful for number of awards, number of reviews, review duration
function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomize(list) {
    // copy of one-less-dimensional list
    const copy = [...list];
    // Just swaps places between values
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy;
}

// Picks stuff from a given list
// Calls randomize to make sure we don't get the same thing every time
function pickSomeUniques(list, count) {
    return randomize(list).slice(0, Math.min(count, list.length));
}

// Seeded values begin with seed to distinguish in DB

function buildEmail(index, role) {
    return `seed-${role}-${index + 1}@example.com`;
}

function buildGoogleId(index, role) {
    return `seed-google-${role}-${index + 1}`;
}

function buildUserType(index) {
    if (index < ADMIN_COUNT) {
        return 'admin';
    }
    if (index < ADMIN_COUNT + RECRUITER_COUNT) {
        return 'recruiter';
    }
    return 'standard';
}

function buildReputation (userType) {
    if (userType === 'admin') {
        return 1000;
    }
    if (userType === 'recruiter') {
        return randomInt(600, 900);
    }
    return randomInt(0, 599);
}

function buildAdminNotes(userType) {
    if (userType === 'admin') {
        return 'Seeded admin account for local moderation testing.';
    }

    return null;
}

function buildJobTitle() {
    return pickRandom(job_titles);
}

function buildResumeTitle(jobTitle, groupIndex) {
    return `${jobTitle} Resume ${groupIndex + 1}`;
}

function buildFileUrl() {
    const index = randomInt(1, RESUME_COUNT);
    return `uploads/seed/resume_${String(index).padStart(3, '0')}.pdf`;
}

function buildVersion(resumeIndex) {
    return resumeIndex + 1;
}

function buildVerdict() {
    return pickRandom(['pass', 'fail']);
}

function buildFeedback(verdict) {
    return verdict === 'pass' ? pickRandom(POSITIVE_FEEDBACK_OPTIONS) : pickRandom(NEGATIVE_FEEDBACK_OPTIONS);
}

function buildReviewDuration() {
    return randomInt(0, 10000); // measured in ms
}

// Actual seed functions
// Seed functions MUST run in order because of table dependencies
// To enforce order functions have to work with promises, since pool is promise

async function seedUsers(client) {
    const userIds = [];
    const passwordHash = await hashPassword(DEFAULT_PASSWORD);

    for (let i = 0; i < USER_COUNT; i++) {
        const userType = buildUserType(i);
        const role = userType;
        const result = await client.query(
            `INSERT INTO users (email, google_id, password_hash, user_type, reputation, admin_notes)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING user_id`,
            [buildEmail(i, role), buildGoogleId(i, role), passwordHash, userType, buildReputation(userType), buildAdminNotes(userType)]
        );
        userIds.push(result.rows[0].user_id);
    }

    console.log(`Seeded ${USER_COUNT} users (${ADMIN_COUNT} admin, ${RECRUITER_COUNT} recruiters, ${USER_COUNT - ADMIN_COUNT - RECRUITER_COUNT} standard)`);
    console.log(`All seeded users have password: ${DEFAULT_PASSWORD}`);
    return userIds;
}

async function seedGroups(client, userIds) {
    const groups = [];

    for (const userId of userIds) {
        for (let i = 0; i < GROUPS_PER_USER; i++) {
            const jobTitle = buildJobTitle();
            const result = await client.query(
                `INSERT INTO resume_groups (owner_id, resume_title, job_title)
                 VALUES ($1, $2, $3)
                 RETURNING group_id`,
                [userId, buildResumeTitle(jobTitle, i), jobTitle]
            );
            groups.push({ groupId: result.rows[0].group_id, ownerId: userId });
        }
    }

    console.log(`Seeded ${groups.length} resume groups`);
    return groups;
}

async function seedResumes(client, groups) {
    const resumes = [];

    for (const { groupId, ownerId } of groups) {
        for (let i = 0; i < RESUMES_PER_GROUP; i++) {
            const result = await client.query(
                `INSERT INTO resumes (group_id, version, file_url)
                 VALUES ($1, $2, $3)
                 RETURNING resume_id`,
                [groupId, buildVersion(i), buildFileUrl()]
            );
            resumes.push({
                resumeId: result.rows[0].resume_id,
                ownerId // knowing the owner allows us to stay consistent with schema
            });
        }
    }

    console.log(`Seeded ${resumes.length} resumes`);
    return resumes;
}

async function seedReviews(client, resumes, userIds) {
    let count = 0;

    for (const { resumeId, ownerId } of resumes) {
        // now we can filter reviews so that we can't review our own resume
        const eligibleReviewers = userIds.filter((userId) => userId !== ownerId);
        const reviewers = pickSomeUniques(eligibleReviewers, REVIEWS_PER_RESUME);
        for (const reviewerId of reviewers) {
            const verdict = buildVerdict();
            await client.query(
                `INSERT INTO reviews (resume_id, reviewer_id, verdict, feedback, review_duration)
                 VALUES ($1, $2, $3, $4, $5)`,
                [resumeId, reviewerId, verdict, buildFeedback(verdict), buildReviewDuration()]
            );
            count++;
        }
    }

    console.log(`Seeded ${count} reviews`);
}

async function seedAwards(client, userIds) {
    let count = 0;

    for (const userId of userIds) {
        const numAwards = randomInt(0, MAX_AWARDS);
        const awards = pickSomeUniques(AWARD_NAMES, numAwards);
        for (const award of awards) {
            await client.query(
                `INSERT INTO awards (user_id, award_name, award_type)
                 VALUES ($1, $2, $3)`,
                [userId, award.name, award.type]
            );
            count++;
        }
    }

    console.log(`Seeded ${count} awards`);
}

async function seed() {
    // connect to db
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const userIds = await seedUsers(client);
        const groups = await seedGroups(client, userIds);
        const resumes = await seedResumes(client, groups);
        await seedReviews(client, resumes, userIds);
        await seedAwards(client, userIds);

        await client.query('COMMIT');
        console.log('Seeding complete');
    } catch (err) { // Undo changes on problem
        await client.query('ROLLBACK');
        console.error('Seeding failed:', err);
    } finally { // at the end close the pool
        client.release();
        await pool.end();
    }
}

seed();
