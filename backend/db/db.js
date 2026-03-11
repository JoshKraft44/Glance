const { Pool } = require('pg');

// Exists to serve socket connection pools to the database port for the backend
// Backend can spawn a pool, run a query, and close the connection
// A pool avoids spawn/destruction of connections

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

module.exports = pool;
