// load the .env file
require('dotenv').config();

// web framework stuff - default
const express = require('express');
const cors = require('cors');

// app instance
const app = express();

// allows front end to make backend requests
app.use(cors());
// incoming requests formatted as json 
app.use(express.json());

// health check - just to make sure backend is running
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// ROUTES GO HERE
// app.use('/api/users', require('../routes/users'));
// app.use('/api/resumes', require('../routes/resumes'));
// app.use('/api/reviews', require('../routes/reviews'));

// read port from env 
const PORT = process.env.PORT;
// start http server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

