// load the .env file
require('dotenv').config();

console.log('[startup] dotenv loaded');

const path = require('path');

// web framework stuff - default
const express = require('express');
const cors = require('cors');
// path to db image
const pool = require('../db/db');
console.log('[startup] db pool created');
const authService = require('./services/auth');
console.log('[startup] auth service loaded');
const checkNotBanned = require('./middleware/banned');
const errorHandler = require('./middleware/errorHandler');
console.log('[startup] middleware loaded');

// app instance
const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const trustProxy = process.env.TRUST_PROXY === 'true' || isProduction;

if (trustProxy) {
  app.set('trust proxy', 1);
}

// allows front end to make backend requests
app.use(
  cors({
    origin: authService.getFrontendUrl(),
    credentials: true
  })
);
// incoming requests formatted as json 
app.use(express.json());
app.use(authService.sessionMiddleware);
app.use(authService.passport.initialize());
app.use(authService.passport.session());
app.use(checkNotBanned);

// health check - just to make sure backend is running
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// db health check - confirms backend can reach the database, same as above
app.get('/api/health/db', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// serve uploaded files (local dev — swap upload.js service for S3 in production)
app.use('/uploads/seed', express.static(path.join(__dirname, '../uploads/seed')));
app.use('/uploads', express.static(path.join(__dirname, '../runtime-uploads')));

// ****************************** API

app.use('/api', require('./routes/utility'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/resume-groups', require('./routes/resumeGroups'));
app.use('/api', require('./routes/resumes'));
app.use('/api', require('./routes/reviews'));
app.use('/api', require('./routes/admin'));
app.use('/api', require('./routes/flags'));
app.use('/api', require('./routes/upload'));
app.use('/api', require('./routes/recruiter'));

// keep this separate
app.use(errorHandler);

// read port from env
const PORT = process.env.PORT || 8080;
// start http server
console.log(`[startup] about to listen on port ${PORT}`);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

