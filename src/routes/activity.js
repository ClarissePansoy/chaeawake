// Activity Log Routes
const express = require('express');
const router = express.Router();

module.exports = function (db, getLocalIp, PORT) {

    // Get activity log
    router.get('/', (req, res) => {
        if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });

        const targetUserId = req.session.userId;
        const isAdmin = req.session.role === 'admin';

        // Admin sees all activities, students see only their own
        let sql;
        if (isAdmin) {
            sql = `SELECT * FROM activity_log ORDER BY timestamp DESC LIMIT 50`;
            db.all(sql, [], (err, rows) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json(rows);
            });
        } else {
            sql = `SELECT * FROM activity_log 
                   WHERE user_id = ? OR target_user_id = ? 
                   ORDER BY timestamp DESC LIMIT 50`;
            db.all(sql, [targetUserId, targetUserId], (err, rows) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json(rows);
            });
        }
    });

    // Get server IP
    router.get('/server-ip', (req, res) => {
        res.json({ ip: getLocalIp(), port: PORT });
    });

    return router;
};
