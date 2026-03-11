
/**
 * Database Configuration
 * Connects to MySQL database using mysql2 package
 */

const mysql = require('mysql2');

const dbConfig = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '020502',
  database: 'subscription_engine'
};

// Create connection pool for better performance
const pool = mysql.createPool({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  database: dbConfig.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Promisify the pool for async/await usage
const promisePool = pool.promise();

module.exports = promisePool;


