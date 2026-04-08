const {job_titles: jobTitles} = require('../../db/job_titles.json');

function getJobTitles() {
    return {jobTitles};
}

module.exports = {
    getJobTitles
}