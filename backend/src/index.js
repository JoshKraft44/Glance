// load the .env file
require('dotenv').config();

// web framework stuff - default
const express = require('express');
const cors = require('cors');
// path to db image
const pool = require('../db/db');

// app instance
const app = express();
const authMiddleware = require('./middleware/auth');

// allows front end to make backend requests
app.use(cors());
// incoming requests formatted as json 
app.use(express.json());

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

// ROUTES GO HERE
// app.use('/api/users',   authMiddleware, require('./routes/users'));
// app.use('/api/resumes', authMiddleware, require('./routes/resumes'));
app.use('/api/reviews', authMiddleware, require('./routes/reviews'));

// read port from env 
const PORT = process.env.PORT;
// start http server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

