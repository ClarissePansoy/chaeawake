# LSPU Video Meet - Installation Guide

This guide provides step-by-step instructions to install and run the LSPU Video Meet application.

## Prerequisites

Before starting, ensure you have the following installed on your system:
- Node.js (v14 or higher)
- Python (v3.7 or higher)
- npm (usually comes with Node.js)
- Git (optional, for cloning the repository)

## Step-by-Step Installation

### Step 1: Navigate to the Project Directory

Open your terminal/command prompt and navigate to the project directory:

```bash
cd "c:/Users/secret/OneDrive/Documents/LSPU Video Meet" !!!!OR KUNG SANG DIRECTORY NAKALAGAY ETONG SYSTEM!!!
```

### Step 2: Install Node.js Dependencies

Run the following command to install all Node.js dependencies:

```bash
npm install
```

This will install all dependencies listed in the `package.json` file, including:
- bcrypt
- connect-sqlite3
- cookie-parser
- csurf
- express
- express-session
- ffmpeg-static
- fluent-ffmpeg
- multer
- selfsigned
- socket.io
- sqlite3

### Step 3: Install Python Dependencies

Install the required Python packages by running:

```bash
pip install -r requirements.txt
```

This will install all dependencies listed in the `requirements.txt` file, including:
- openai-whisper
- transformers
- torch
- nltk
- sentencepiece
- numpy
- ffmpeg-python
- pydub

### Step 4: Install FFmpeg (if not using the bundled version)

The project includes a bundled FFmpeg in the `ffmpeg-2025-11-27-git-61b034a47c-essentials_build` directory, but for system-wide availability you may want to install FFmpeg separately:

On Windows (using Chocolatey):
```bash
choco install ffmpeg
```

On macOS (using Homebrew):
```bash
brew install ffmpeg
```

On Linux (Ubuntu/Debian):
```bash
sudo apt update
sudo apt install ffmpeg
```

### Step 5: Create Initial Admin Account

Create an initial admin account by running:

```bash
node create-initial-admin.js
```

This will create an admin account with the default credentials:
- Name: Admin
- Email: admin@lspu-stacruz.edu
- Password: lspu-stacruz

**Important:** Change this password after first login.

### Step 6: Start the Application

Start the application server by running:

```bash
npm start
```

Or alternatively:
```bash
node server.js
```

### Step 7: Access the Application

Open your web browser and navigate to:
- `https://localhost:3000`

**Note:** You may encounter a security warning about the self-signed certificate. This is normal for local development. Click "Advanced" and then "Proceed to localhost (unsafe)" or similar option depending on your browser.

## Troubleshooting Common Issues

### Video/Audio Not Working

1. **Check Browser Permissions**: Ensure your browser has permission to access camera and microphone
2. **Check Firewall**: Make sure your firewall is not blocking the application
3. **STUN Server**: The application uses Google's STUN server. If you're in a restricted network, you might need to configure a different STUN server

### Transcription Not Working

1. **Check Python Installation**: Ensure Python is properly installed and accessible from command line
2. **Install Whisper Model**: The transcription script uses the Whisper "medium" model which will be downloaded automatically on first use (this may take a while)
3. **Check Dependencies**: Ensure all Python dependencies are properly installed

### Database Issues

1. **Check File Permissions**: Ensure the application has write permissions to create database files
2. **Check Database Files**: The application creates `database.sqlite`, `sessions.db` automatically on first run

## Additional Configuration

### Environment Variables

If needed, you can modify the following in the code:
- Port number (default: 3000) - in `src/config/index.js`
- Session secret - in `src/config/index.js`
- Upload directory - in `src/config/index.js`

### SSL Certificate

The application generates a self-signed certificate automatically. For production use, replace with a proper SSL certificate.

## Running in Development Mode

For development with auto-restart on file changes, you can use nodemon:

```bash
npm install -g nodemon
nodemon server.js
```

## Stopping the Application

To stop the application, press `Ctrl + C` in the terminal where it's running.
