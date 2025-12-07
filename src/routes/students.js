// Students Search Route
const express = require('express');
const router = express.Router();

module.exports = function (db) {

    // Search students
    router.get('/search', (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const searchQuery = req.query.q;
        if (!searchQuery || searchQuery.length < 2) {
            return res.status(400).json({ error: 'Search query must be at least 2 characters' });
        }

        const searchPattern = `%${searchQuery}%`;

        db.all(
            `SELECT id, name, email, student_id FROM users 
             WHERE role = 'student' AND (name LIKE ? OR email LIKE ? OR student_id LIKE ?)
             LIMIT 10`,
            [searchPattern, searchPattern, searchPattern],
            (err, rows) => {
                if (err) {
                    console.error('Search error:', err);
                    return res.status(500).json({ error: 'Database error' });
                }
                res.json(rows);
            }
        );
    });

    return router;
};
