## /Uploads

The uploads directory exists as an internal pre-prod location to store test resume pdfs. Its internal contents are ignored by git to allow local testing. Manually add resumes here to enable the system to work with real resumes.

During production, file URL will be replaced with AWS s3 buckets for object storage. Local systems cannot scale.

## db/job_titles.json

Currently job titles exist as a json object and served via backend endpoint GET. Easy to update, but not production ready. Later will be added to db through job titles, allowing administrators to dynamically update and alter the list.
