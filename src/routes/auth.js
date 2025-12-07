// Authentication Routes
const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();

module.exports = function (db, csrfProtection, logActivity) {

    // Register new student
    router.post('/register', csrfProtection, async (req, res) => {
        const { studentId, name, course, email, password } = req.body;

        // Validation
        if (!email || !email.endsWith('@gmail.com')) {
            return res.status(400).json({ error: 'Please use a valid Gmail address' });
        }

        if (!password || password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }

        if (!studentId || !name || !course) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        try {
            const hashedPassword = await bcrypt.hash(password, 10);
            db.run(
                `INSERT INTO users (student_id, name, course, email, password, role) VALUES (?, ?, ?, ?, ?, 'student')`,
                [studentId, name, course, email, hashedPassword],
                function (err) {
                    if (err) {
                        if (err.message.includes('UNIQUE constraint failed')) {
                            return res.status(400).json({ error: 'Student ID or email already exists' });
                        }
                        return res.status(500).json({ error: err.message });
                    }
                    res.status(201).json({ message: 'Student registered successfully', userId: this.lastID });
                }
            );
        } catch (error) {
            res.status(500).json({ error: 'Error registering student' });
        }
    });

    // Login
    router.post('/login', csrfProtection, (req, res) => {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({ error: 'Identifier and password are required' });
        }

        db.get(
            `SELECT * FROM users WHERE email = ? OR student_id = ?`,
            [identifier, identifier],
            async (err, user) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!user) return res.status(401).json({ error: 'Invalid credentials' });

                const validPassword = await bcrypt.compare(password, user.password);
                if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });

                req.session.userId = user.id;
                req.session.email = user.email;
                req.session.name = user.name;
                req.session.role = user.role;
                req.session.studentId = user.student_id;
                req.session.course = user.course;

                logActivity(user.id, user.name, 'login', `User logged in`);
                res.json({ message: 'Login successful', role: user.role, name: user.name });
            }
        );
    });

    // Logout
    router.post('/logout', (req, res) => {
        req.session.destroy((err) => {
            if (err) return res.status(500).json({ error: 'Could not log out' });
            res.json({ message: 'Logged out successfully' });
        });
    });

    // Get current user info
    router.get('/me', (req, res) => {
        if (req.session.userId) {
            res.json({
                loggedIn: true,
                email: req.session.email,
                name: req.session.name,
                role: req.session.role,
                studentId: req.session.studentId,
                course: req.session.course,
                id: req.session.userId
            });
        } else {
            res.json({ loggedIn: false });
        }
    });

    return router;
};
