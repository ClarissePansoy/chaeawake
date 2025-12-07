// Database Module Index
const db = require('./connection');
const { initializeSchema } = require('./schema');

// Initialize schema on import
initializeSchema(db);

module.exports = db;
