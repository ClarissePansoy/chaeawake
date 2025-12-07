// Utility/Helper Functions Module
const fs = require('fs');
const path = require('path');
const { networkInterfaces } = require('os');

// Activity logging function
function createActivityLogger(db) {
    return function logActivity(userId, userName, actionType, description, targetUserId = null) {
        db.run(
            `INSERT INTO activity_log (user_id, user_name, action_type, description, target_user_id) VALUES (?, ?, ?, ?, ?)`,
            [userId, userName, actionType, description, targetUserId],
            (err) => {
                if (err) {
                    console.error('Error logging activity:', err.message);
                } else {
                    console.log(`Activity logged: ${actionType} - ${description}`);
                }
            }
        );
    };
}

// Auto-deletion of archived recordings older than 30 days
function createAutoDeletion(db, uploadDir) {
    return function runAutoDeletion() {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const cutoffDate = thirtyDaysAgo.toISOString();

        db.all(
            `SELECT * FROM recordings WHERE is_archived = 1 AND archived_at < ?`,
            [cutoffDate],
            (err, rows) => {
                if (err) {
                    console.error('Error fetching old archived recordings:', err.message);
                    return;
                }

                rows.forEach(row => {
                    // Delete files
                    const filesToDelete = [row.path_wav, row.path_mp3, row.path_transcript].filter(Boolean);
                    filesToDelete.forEach(filePath => {
                        const fullPath = path.join(__dirname, '..', '..', 'public', filePath);
                        if (fs.existsSync(fullPath)) {
                            fs.unlinkSync(fullPath);
                            console.log(`Deleted file: ${fullPath}`);
                        }
                    });

                    // Delete database entry
                    db.run(`DELETE FROM recordings WHERE id = ?`, [row.id], (err) => {
                        if (err) console.error(`Error deleting recording ${row.id}:`, err.message);
                        else console.log(`Auto-deleted archived recording: ${row.name}`);
                    });
                });
            }
        );
    };
}

// Get local IP address
function getLocalIp() {
    const nets = networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                return net.address;
            }
        }
    }
    return 'localhost';
}

// Generate random meeting code
function generateMeetingCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 3; i++) {
        if (i > 0) code += '-';
        for (let j = 0; j < 3; j++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
    }
    return code;
}

module.exports = {
    createActivityLogger,
    createAutoDeletion,
    getLocalIp,
    generateMeetingCode
};
