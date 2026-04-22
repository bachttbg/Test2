'use strict';
require('dotenv').config();
const sql = require('mssql');

const config = {
  server:   process.env.DB_SERVER   || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'ExamVN',
  user:     process.env.DB_USER     || 'sa',
  password: process.env.DB_PASSWORD || 'YourPassword',
  options: {
    encrypt:              process.env.DB_ENCRYPT    === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT !== 'false',
    enableArithAbort:     true,
  },
  pool: {
    max:              10,
    min:              2,
    idleTimeoutMillis: 30000,
  },
  requestTimeout: 30000,
};

let pool = null;

async function getPool() {
  if (!pool) {
    pool = await sql.connect(config);
    console.log('✅ SQL Server connected:', config.database);
  }
  return pool;
}

// Helper: execute query with named params
async function query(queryStr, params = {}) {
  const p = await getPool();
  const req = p.request();
  for (const [key, { type, value }] of Object.entries(params)) {
    req.input(key, type, value);
  }
  return req.query(queryStr);
}

// Shorthand types
const t = {
  Int:       sql.Int,
  NVarChar:  (n) => sql.NVarChar(n),
  Bit:       sql.Bit,
  DateTime2: sql.DateTime2,
  TinyInt:   sql.TinyInt,
};

module.exports = { sql, getPool, query, t };
