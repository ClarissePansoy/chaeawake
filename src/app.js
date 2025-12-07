// Main Application Entry Point
// Wires together all modules

// Load config (express, server, middleware)
const { app, server, upload, uploadDir, csrfProtection, PORT } = require('./config');

// Load database (connection + schema initialization)
const db = require('./database');

// Load utilities
const { createActivityLogger, createAutoDeletion, getLocalIp, generateMeetingCode } = require('./utils/helpers');

// Create activity logger function
const logActivity = createActivityLogger(db);

// Make logActivity globally available for other modules
global.logActivity = logActivity;

// Initialize Socket.IO
const io = require('socket.io')(server);
const { initializeSockets } = require('./sockets');
initializeSockets(io);

// Load and mount routes
const authRoutes = require('./routes/auth')(db, csrfProtection, logActivity);
const recordingsRoutes = require('./routes/recordings')(db, upload, uploadDir, logActivity);
const meetingsRoutes = require('./routes/meetings')(db, csrfProtection, logActivity, generateMeetingCode);
const activityRoutes = require('./routes/activity')(db, getLocalIp, PORT);
const scheduleRoutes = require('./routes/schedule')(db, csrfProtection, logActivity);
const studentsRoutes = require('./routes/students')(db);

// CSRF Token Endpoint
app.get('/api/csrf-token', csrfProtection, (req, res) => {
    res.json({ csrfToken: req.csrfToken() });
});

// Mount routes
app.use('/api', authRoutes);
app.use('/api/recordings', recordingsRoutes);
app.use('/api/meeting', meetingsRoutes);
app.use('/api/activity-log', activityRoutes);
app.use('/api', activityRoutes); // For /api/server-ip
app.use('/api/schedule', scheduleRoutes);
app.use('/api/students', studentsRoutes);

// Start auto-deletion task
const runAutoDeletion = createAutoDeletion(db, uploadDir);
runAutoDeletion();
setInterval(runAutoDeletion, 24 * 60 * 60 * 1000); // Run every 24 hours

// Start server
server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n========================================`);
    console.log(`  LSPU Video Meet Server`);
    console.log(`========================================`);
    console.log(`  Local:   https://localhost:${PORT}`);
    console.log(`  Network: https://${getLocalIp()}:${PORT}`);
    console.log(`========================================\n`);
});

module.exports = { app, server, io };
