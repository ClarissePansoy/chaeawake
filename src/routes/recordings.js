// Recording Routes
const express = require('express');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const router = express.Router();

// Set FFmpeg path
const ffmpegPath = path.join(__dirname, '..', '..', 'ffmpeg-2025-11-27-git-61b034a47c-essentials_build', 'bin', 'ffmpeg.exe');
ffmpeg.setFfmpegPath(ffmpegPath);

module.exports = function (db, upload, uploadDir, logActivity) {

    // Upload recording
    router.post('/upload', upload.single('audio'), (req, res) => {
        if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const tempPath = req.file.path;
        const baseName = `rec-${Date.now()}`;
        const wavPath = path.join(uploadDir, `${baseName}.wav`);
        const mp3Path = path.join(uploadDir, `${baseName}.mp3`);
        const recordingName = req.body.name || 'Untitled Recording';

        ffmpeg(tempPath)
            .toFormat('wav')
            .audioFrequency(16000)
            .audioChannels(1)
            .on('error', (err) => {
                console.error('An error occurred: ' + err.message);
                res.status(500).json({ error: 'Conversion failed' });
            })
            .on('end', () => {
                ffmpeg(tempPath)
                    .toFormat('mp3')
                    .on('error', (err) => console.error('An error occurred: ' + err.message))
                    .on('end', () => {
                        // Clean up temp file
                        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);

                        // Save to database
                        db.run(
                            `INSERT INTO recordings (name, uploaded_by, path_wav, path_mp3) VALUES (?, ?, ?, ?)`,
                            [recordingName, req.session.userId, `uploads/${baseName}.wav`, `uploads/${baseName}.mp3`],
                            function (err) {
                                if (err) return res.status(500).json({ error: err.message });
                                logActivity(req.session.userId, req.session.name, 'recording_uploaded', `Uploaded recording "${recordingName}"`);
                                res.json({ message: 'Recording saved successfully' });
                            }
                        );
                    })
                    .save(mp3Path);
            })
            .save(wavPath);
    });

    // Get all recordings
    router.get('/', (req, res) => {
        if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
        if (req.session.role !== 'admin') return res.status(403).json({ error: 'Access denied' });

        const showArchived = req.query.archived === 'true';
        const startDate = req.query.startDate;
        const endDate = req.query.endDate;
        const sort = req.query.sort || 'created_desc';
        const hasTranscript = req.query.hasTranscript;

        let sql = `SELECT * FROM recordings WHERE is_archived = ?`;
        let params = [showArchived ? 1 : 0];

        if (startDate) {
            sql += ` AND DATE(created_at) >= ?`;
            params.push(startDate);
        }
        if (endDate) {
            sql += ` AND DATE(created_at) <= ?`;
            params.push(endDate);
        }
        if (hasTranscript === 'true') {
            sql += ` AND path_transcript IS NOT NULL`;
        } else if (hasTranscript === 'false') {
            sql += ` AND path_transcript IS NULL`;
        }

        switch (sort) {
            case 'created_asc':
                sql += ` ORDER BY created_at ASC`;
                break;
            case 'name_asc':
                sql += ` ORDER BY name ASC`;
                break;
            case 'name_desc':
                sql += ` ORDER BY name DESC`;
                break;
            default:
                sql += ` ORDER BY created_at DESC`;
                break;
        }

        db.all(sql, params, (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    // Transcribe recording
    router.post('/:id/transcribe', (req, res) => {
        if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
        if (req.session.role !== 'admin') return res.status(403).json({ error: 'Access denied' });

        const recordingId = req.params.id;

        db.get(`SELECT * FROM recordings WHERE id = ?`, [recordingId], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: 'Recording not found' });

            const wavPath = path.join(__dirname, '..', '..', 'public', row.path_wav);

            // Determine Python command
            let pythonCmd = 'python';
            if (process.platform === 'win32') {
                const possiblePaths = ['python', 'python3', 'py'];
                pythonCmd = possiblePaths[0];
            }

            const env = { ...process.env, PYTHONIOENCODING: 'utf-8' };

            console.log(`Starting transcription for: ${row.name}`);
            console.log(`WAV path: ${wavPath}`);

            const pythonProcess = spawn(pythonCmd, ['transcribe.py', wavPath], { env, cwd: path.join(__dirname, '..', '..') });

            let transcriptData = '';
            let errorData = '';

            pythonProcess.on('error', (err) => {
                console.error('Failed to start Python process:', err);
                logActivity(req.session.userId, req.session.name, 'transcription_failed', `Failed to start Python: ${err.message}`);
                return res.status(500).json({ error: 'Failed to start transcription process' });
            });

            pythonProcess.stdout.on('data', (data) => {
                transcriptData += data.toString('utf8');
            });

            pythonProcess.stderr.on('data', (data) => {
                errorData += data.toString('utf8');
                console.error('Python stderr:', data.toString('utf8'));
            });

            pythonProcess.on('close', (code) => {
                console.log(`Python process exited with code ${code}`);

                if (code !== 0) {
                    console.error(`Transcription failed: ${errorData}`);
                    logActivity(req.session.userId, req.session.name, 'transcription_failed', `Transcription failed for "${row.name}": ${errorData}`);
                    return res.status(500).json({ error: 'Transcription failed', details: errorData });
                }

                const transcriptPath = path.join(uploadDir, `${path.basename(row.path_wav, '.wav')}.txt`);
                const publicTranscriptPath = `uploads/${path.basename(row.path_wav, '.wav')}.txt`;

                fs.writeFile(transcriptPath, transcriptData.trim(), 'utf8', (writeErr) => {
                    if (writeErr) return res.status(500).json({ error: 'Failed to save transcript' });

                    db.run(`UPDATE recordings SET path_transcript = ? WHERE id = ?`, [publicTranscriptPath, recordingId], (updateErr) => {
                        if (updateErr) return res.status(500).json({ error: updateErr.message });
                        logActivity(req.session.userId, req.session.name, 'transcription_completed', `Transcribed recording "${row.name}"`);
                        res.json({ message: 'Transcription successful', path_transcript: publicTranscriptPath });
                    });
                });
            });
        });
    });

    // Classify transcript
    router.post('/:id/classify', (req, res) => {
        if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
        if (req.session.role !== 'admin') return res.status(403).json({ error: 'Access denied' });

        const recordingId = req.params.id;

        db.get(`SELECT * FROM recordings WHERE id = ?`, [recordingId], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: 'Recording not found' });

            if (!row.path_transcript) {
                return res.status(400).json({ error: 'Recording must be transcribed first' });
            }

            const transcriptPath = path.join(__dirname, '..', '..', 'public', row.path_transcript);

            const pythonProcess = spawn('python', ['classify.py', transcriptPath], { cwd: path.join(__dirname, '..', '..') });

            let classificationData = '';
            let errorData = '';

            pythonProcess.on('error', (err) => {
                console.error('Failed to start classification process:', err);
                return res.status(500).json({ error: 'Failed to start classification process' });
            });

            pythonProcess.stdout.on('data', (data) => classificationData += data.toString());
            pythonProcess.stderr.on('data', (data) => errorData += data.toString());

            pythonProcess.on('close', (code) => {
                if (code !== 0) {
                    console.error(`Classification failed: ${errorData}`);
                    logActivity(req.session.userId, req.session.name, 'classification_failed', `Classification failed for "${row.name}": ${errorData}`);
                    return res.status(500).json({ error: 'Classification failed', details: errorData });
                }

                try {
                    const classificationResults = JSON.parse(classificationData);

                    db.run(
                        `UPDATE recordings SET classification_data = ? WHERE id = ?`,
                        [JSON.stringify(classificationResults), recordingId],
                        (updateErr) => {
                            if (updateErr) return res.status(500).json({ error: updateErr.message });
                            logActivity(req.session.userId, req.session.name, 'classification_completed', `Classified recording "${row.name}"`);
                            res.json({ message: 'Classification successful', classification: classificationResults });
                        }
                    );
                } catch (parseError) {
                    console.error('Error parsing classification results:', parseError);
                    logActivity(req.session.userId, req.session.name, 'classification_failed', `Classification parsing failed for "${row.name}"`);
                    return res.status(500).json({ error: 'Failed to parse classification results' });
                }
            });
        });
    });

    // Archive recording
    router.post('/:id/archive', (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });

        const id = req.params.id;
        db.get(`SELECT name FROM recordings WHERE id = ?`, [id], (err, row) => {
            if (err || !row) return res.status(404).json({ error: 'Recording not found' });

            db.run(`UPDATE recordings SET is_archived = 1, archived_at = datetime('now') WHERE id = ?`, [id], (updateErr) => {
                if (updateErr) return res.status(500).json({ error: updateErr.message });
                logActivity(req.session.userId, req.session.name, 'recording_archived', `Admin archived recording "${row.name}"`);
                res.json({ message: 'Recording archived' });
            });
        });
    });

    // Restore recording
    router.post('/:id/restore', (req, res) => {
        if (!req.session.userId || req.session.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });

        const id = req.params.id;
        db.get(`SELECT name FROM recordings WHERE id = ?`, [id], (err, row) => {
            if (err || !row) return res.status(404).json({ error: 'Recording not found' });

            db.run(`UPDATE recordings SET is_archived = 0, archived_at = NULL WHERE id = ?`, [id], (updateErr) => {
                if (updateErr) return res.status(500).json({ error: updateErr.message });
                logActivity(req.session.userId, req.session.name, 'recording_restored', `Admin restored recording "${row.name}"`);
                res.json({ message: 'Recording restored' });
            });
        });
    });

    return router;
};
