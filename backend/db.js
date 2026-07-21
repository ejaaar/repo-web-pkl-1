require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_DATABASE || 'db_pkl',
  password: process.env.DB_PASSWORD || 'admin123',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
});

pool.connect((err) => {
  if (err) {
    console.error('Koneksi ke PostgreSQL gagal total:', err.stack);
  } else {
    console.log(`Backend sukses tersambung ke PostgreSQL (${process.env.DB_DATABASE || 'db_pkl'})!`);
  }
});

module.exports = pool;