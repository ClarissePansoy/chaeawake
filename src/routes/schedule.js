// Schedule Routes
const express = require('express');
const router = express.Router();

module.exports = function (db, csrfProtection, logActivity) {

    // Get admin's scheduled interviews
    router.get('/admin', (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const sql = `
            SELECT 
                interview_schedules.id,
                interview_schedules.instructor_name,
                interview_schedules.interview_date,
                interview_schedules.interview_type,
                interview_schedules.created_at,
                users.name as student_name,
                users.student_id as student_number,
                users.email as student_email
            FROM interview_schedules
            JOIN users ON interview_schedules.student_id = users.id
            WHERE interview_schedules.created_by = ?
            ORDER BY interview_schedules.interview_date ASC
        `;

        db.all(sql, [req.session.userId], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    // Get student's scheduled interviews
    router.get('/student', (req, res) => {
        if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });

        const sql = `
            SELECT 
                interview_schedules.id,
                interview_schedules.instructor_name,
                interview_schedules.interview_date,
                interview_schedules.interview_type,
                interview_schedules.created_at
            FROM interview_schedules
            WHERE interview_schedules.student_id = ?
            ORDER BY interview_schedules.interview_date ASC
        `;

        db.all(sql, [req.session.userId], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    // Create new interview schedule
    router.post('/create', csrfProtection, (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const { instructorName, studentIdentifier, interviewDate, interviewType } = req.body;

        if (!instructorName || !studentIdentifier || !interviewDate || !interviewType) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Find student by email or student_id
        db.get(
            `SELECT id, name FROM users WHERE email = ? OR student_id = ?`,
            [studentIdentifier, studentIdentifier],
            (err, student) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!student) return res.status(404).json({ error: 'Student not found' });

                // Check for scheduling conflicts (30-minute buffer)
                const interviewTime = new Date(interviewDate);
                const bufferBefore = new Date(interviewTime.getTime() - 30 * 60000).toISOString();
                const bufferAfter = new Date(interviewTime.getTime() + 30 * 60000).toISOString();

                db.get(
                    `SELECT id FROM interview_schedules 
                     WHERE student_id = ? AND interview_date BETWEEN ? AND ?`,
                    [student.id, bufferBefore, bufferAfter],
                    (err, conflict) => {
                        if (err) return res.status(500).json({ error: err.message });
                        if (conflict) {
                            return res.status(400).json({
                                error: 'Student already has an interview scheduled within 30 minutes of this time'
                            });
                        }

                        // Create the schedule
                        db.run(
                            `INSERT INTO interview_schedules (instructor_name, student_id, interview_date, interview_type, created_by) 
                             VALUES (?, ?, ?, ?, ?)`,
                            [instructorName, student.id, interviewDate, interviewType, req.session.userId],
                            function (err) {
                                if (err) return res.status(500).json({ error: err.message });
                                logActivity(
                                    req.session.userId,
                                    req.session.name,
                                    'interview_scheduled',
                                    `Scheduled ${interviewType} interview with ${student.name}`
                                );
                                res.json({
                                    message: 'Interview scheduled successfully',
                                    scheduleId: this.lastID
                                });
                            }
                        );
                    }
                );
            }
        );
    });

    // Update interview schedule
    router.put('/:id', csrfProtection, (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const { instructorName, studentIdentifier, interviewDate, interviewType } = req.body;
        const scheduleId = req.params.id;

        if (!instructorName || !studentIdentifier || !interviewDate || !interviewType) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Find student
        db.get(
            `SELECT id, name FROM users WHERE email = ? OR student_id = ?`,
            [studentIdentifier, studentIdentifier],
            (err, student) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!student) return res.status(404).json({ error: 'Student not found' });

                db.run(
                    `UPDATE interview_schedules 
                     SET instructor_name = ?, student_id = ?, interview_date = ?, interview_type = ?
                     WHERE id = ? AND created_by = ?`,
                    [instructorName, student.id, interviewDate, interviewType, scheduleId, req.session.userId],
                    function (err) {
                        if (err) return res.status(500).json({ error: err.message });
                        if (this.changes === 0) return res.status(404).json({ error: 'Schedule not found' });

                        logActivity(
                            req.session.userId,
                            req.session.name,
                            'interview_updated',
                            `Updated interview with ${student.name}`
                        );
                        res.json({ message: 'Interview updated successfully' });
                    }
                );
            }
        );
    });

    // Delete interview schedule
    router.delete('/:id', csrfProtection, (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const scheduleId = req.params.id;

        db.get(
            `SELECT interview_schedules.*, users.name as student_name 
             FROM interview_schedules 
             JOIN users ON interview_schedules.student_id = users.id 
             WHERE interview_schedules.id = ?`,
            [scheduleId],
            (err, schedule) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!schedule) return res.status(404).json({ error: 'Schedule not found' });

                db.run(
                    `DELETE FROM interview_schedules WHERE id = ? AND created_by = ?`,
                    [scheduleId, req.session.userId],
                    function (err) {
                        if (err) return res.status(500).json({ error: err.message });
                        if (this.changes === 0) return res.status(404).json({ error: 'Schedule not found' });

                        logActivity(
                            req.session.userId,
                            req.session.name,
                            'interview_deleted',
                            `Deleted interview with ${schedule.student_name}`
                        );
                        res.json({ message: 'Interview deleted successfully' });
                    }
                );
            }
        );
    });

    return router;
};
