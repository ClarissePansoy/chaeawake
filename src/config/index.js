// Configuration Module
// Handles Express, session, multer, and HTTPS setup

const express = require('express');
const https = require('https');
const fs = require('fs');
const path = require('path');
const selfsigned = require('selfsigned');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const cookieParser = require('cookie-parser');
const csrf = require('csurf');
const multer = require('multer');

const PORT = 3000;

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '..', '..', 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Setup
const storage = multer.diskStorage({
    destination(req, file, cb) {
        cb(null, uploadDir);
    },
    filename(req, file, cb) {
        cb(null, `temp-${Date.now()}.webm`);
    }
});
const upload = multer({ storage: storage });

// Generate self-signed certificates for HTTPS
const attrs = [{ name: 'commonName', value: 'localhost' }];
const pems = selfsigned.generate(attrs, { days: 365 });

// Create Express app
const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Session configuration
app.use(session({
    store: new SQLiteStore({ db: 'sessions.db', dir: '.' }),
    secret: 'your-secret-key', // In production, use a secure random string
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: true,
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// CSRF Protection
const csrfProtection = csrf({ cookie: true });

// Static files
app.use(express.static(path.join(__dirname, '..', '..', 'public')));

// Create HTTPS server
const server = https.createServer({
    key: pems.private,
    cert: pems.cert
}, app);

module.exports = {
    app,
    server,
    upload,
    uploadDir,
    csrfProtection,
    PORT
};
