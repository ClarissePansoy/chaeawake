// Meeting Routes
const express = require('express');
const router = express.Router();

module.exports = function (db, csrfProtection, logActivity, generateMeetingCode) {

    // Create new meeting
    router.post('/create', csrfProtection, (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const code = generateMeetingCode();
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

        db.run(
            `INSERT INTO meetings (code, host_id, expires_at, is_active) VALUES (?, ?, ?, 1)`,
            [code, req.session.userId, expiresAt],
            function (err) {
                if (err) {
                    console.error('Error creating meeting:', err);
                    return res.status(500).json({ error: 'Failed to create meeting' });
                }
                logActivity(req.session.userId, req.session.name, 'meeting_created', `Admin generated code "${code}"`);
                res.json({ code: code });
            }
        );
    });

    // Validate meeting code
    router.post('/validate', (req, res) => {
        const { code } = req.body;
        if (!code) return res.status(400).json({ valid: false, error: 'Code required' });

        db.get(
            `SELECT * FROM meetings WHERE code = ? AND is_active = 1 AND expires_at > datetime('now')`,
            [code.toUpperCase()],
            (err, row) => {
                if (err) return res.status(500).json({ valid: false, error: 'Database error' });
                if (!row) return res.json({ valid: false, error: 'Invalid or expired code' });
                res.json({ valid: true });
            }
        );
    });

    return router;
};
