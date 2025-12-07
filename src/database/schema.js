// Database Schema Module
// Handles table creation and migrations

function initializeSchema(db) {
    db.serialize(() => {
        // Users table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT UNIQUE,
            name TEXT,
            course TEXT,
            email TEXT UNIQUE,
            password TEXT,
            role TEXT DEFAULT 'student'
        )`);

        // Recordings table
        db.run(`CREATE TABLE IF NOT EXISTS recordings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT,
            name TEXT,
            uploaded_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            path_wav TEXT,
            path_mp3 TEXT,
            path_transcript TEXT,
            classification_data TEXT,
            is_archived INTEGER DEFAULT 0,
            archived_at DATETIME,
            FOREIGN KEY(uploaded_by) REFERENCES users(id)
        )`);

        // Check and add missing columns to recordings
        db.all("PRAGMA table_info(recordings)", (err, columns) => {
            if (err) {
                console.error('Error checking recordings table:', err);
                return;
            }

            const columnNames = columns.map(col => col.name);

            if (!columnNames.includes('classification_data')) {
                console.log('Adding classification_data column to recordings table...');
                db.run("ALTER TABLE recordings ADD COLUMN classification_data TEXT");
            }
            if (!columnNames.includes('is_archived')) {
                console.log('Adding is_archived column to recordings table...');
                db.run("ALTER TABLE recordings ADD COLUMN is_archived INTEGER DEFAULT 0");
            }
            if (!columnNames.includes('archived_at')) {
                console.log('Adding archived_at column to recordings table...');
                db.run("ALTER TABLE recordings ADD COLUMN archived_at DATETIME");
            }
        });

        // Meetings table
        createMeetingsTable(db);

        // Activity log table
        db.run(`CREATE TABLE IF NOT EXISTS activity_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            user_name TEXT,
            action_type TEXT,
            description TEXT,
            target_user_id INTEGER,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(target_user_id) REFERENCES users(id)
        )`, (err) => {
            if (err) console.error('Error creating activity_log table:', err.message);
            else console.log('✓ Activity log table ready');
        });

        // Interview schedules table
        db.run(`CREATE TABLE IF NOT EXISTS interview_schedules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            instructor_name TEXT NOT NULL,
            student_id INTEGER NOT NULL,
            interview_date DATETIME NOT NULL,
            interview_type TEXT NOT NULL CHECK(interview_type IN ('Entrance', 'Exit')),
            created_by INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(student_id) REFERENCES users(id),
            FOREIGN KEY(created_by) REFERENCES users(id)
        )`, (err) => {
            if (err) console.error('Error creating interview_schedules table:', err.message);
            else console.log('✓ Interview schedules table ready');
        });
    });
}

function createMeetingsTable(db) {
    db.run(`CREATE TABLE IF NOT EXISTS meetings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE,
        host_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME,
        is_active INTEGER DEFAULT 1,
        FOREIGN KEY(host_id) REFERENCES users(id)
    )`, (err) => {
        if (err) {
            console.error('Error creating meetings table:', err.message);
        } else {
            console.log('✓ Meetings table ready');
            // Check for is_active column
            db.all("PRAGMA table_info(meetings)", (err, columns) => {
                if (!err) {
                    const columnNames = columns.map(col => col.name);
                    if (!columnNames.includes('is_active')) {
                        console.log('Adding is_active column to meetings table...');
                        db.run("ALTER TABLE meetings ADD COLUMN is_active INTEGER DEFAULT 1");
                    }
                }
            });
        }
    });
}

module.exports = { initializeSchema };
