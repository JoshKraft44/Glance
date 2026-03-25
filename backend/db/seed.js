// Project entirely written in JS - seed in JS to be consistent
const { configDotenv } = require("dotenv");
import pool from "./db";
import job_titles from "./job_titles"

// Config - decide amount of data to create below
USER_COUNT = 50;
RECRUITER_COUNT = 3;
GROUPS_PER_USER = 2;
RESUMES_PER_GROUP = 3;
REVIEWS_PER_RESUME = 20;
MAX_AWARDS = 2;

function pickRandom(list) {
    
}