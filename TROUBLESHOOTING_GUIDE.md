# LSPU Video Meet - Troubleshooting Guide

This guide addresses common issues with the LSPU Video Meet application, specifically focusing on the problems mentioned:
1. Transcription not working
2. Participants not seeing each other in video calls (no audio/video)

## Issue 1: Transcription Not Working

### Possible Causes and Solutions

#### 1. Python Environment Issues
- **Check Python Installation**: Ensure Python 3.7+ is installed and accessible from command line
  ```bash
 python --version
 ```
- **Install Whisper Package**: Make sure the OpenAI Whisper package is properly installed
  ```bash
  pip install openai-whisper
  ```
- **Model Download**: The Whisper "medium" model needs to be downloaded on first use (about 1.5GB)
  - This may take a while on first transcription
  - Ensure internet connection is stable during download

#### 2. Server-Side Transcription Issues
- **Check transcribe.py**: Ensure the transcription script is accessible and properly configured
- **FFmpeg Dependencies**: Make sure FFmpeg is properly installed and accessible
  ```bash
  ffmpeg -version
  ```
- **File Paths**: Verify that audio files are being saved in the correct location and with correct permissions

#### 3. Frontend Transcription Issues
- **Browser Support**: Web Speech API is only supported in Chrome-based browsers
- **HTTPS Required**: Web Speech API may not work on HTTP (only works on HTTPS or localhost)
- **Microphone Permissions**: Ensure browser has permission to access microphone

### Steps to Fix Transcription
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Test the transcription script directly:
   ```bash
   python transcribe.py path/to/test/audio/file.wav
   ```
3. Check server logs for any transcription errors
4. Verify that the Whisper model is properly downloaded

## Issue 2: Participants Not Seeing Each Other (No Audio/Video)

### Possible Causes and Solutions

#### 1. WebRTC Connection Issues
- **STUN Server**: The application uses Google's STUN server (`stun:stun.l.google.com:19302`)
  - May be blocked by firewalls or restrictive networks
  - Try using a different STUN server or add TURN server for relay

- **Firewall/Network**: Corporate firewalls or NAT configurations may block WebRTC
  - Ensure UDP ports are open for WebRTC traffic
  - Consider using TURN server for networks with strict firewalls

#### 2. Socket.IO Signaling Issues
- **Connection**: Verify Socket.IO connection is established properly
- **Signaling Messages**: Check that offer/answer/ICE candidate messages are being exchanged
- **Room Management**: Ensure both users join the same room with the same room code

#### 3. Browser Compatibility
- **Permissions**: Both users must grant camera and microphone permissions
- **Supported Browsers**: Ensure both users are using modern browsers that support WebRTC
- **HTTPS**: WebRTC requires secure contexts (HTTPS) in production environments

#### 4. Code Issues
- **Missing Role Parameter**: In `public/js/meeting.js`, the `join-room` event should include the user role:
  ```javascript
  socket.emit('join-room', id, socket.id, currentUserName, userRole);
  ```
- **Video Element Setup**: Ensure remote video elements are properly configured and playing

### Steps to Fix Video/Audio Connection Issues

#### 1. Check Browser Console
Open browser developer tools (F12) and check the console for errors when users join the meeting.

#### 2. Verify Socket.IO Connection
Check that both users are connected to the same room by examining console logs:
- Look for "User connected" messages
- Verify that offer/answer/ICE candidate exchanges are happening

#### 3. Update STUN/TURN Configuration
If behind restrictive firewalls, update the WebRTC configuration in `public/js/meeting.js`:

```javascript
const config = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        // Add TURN server if needed for restrictive networks
        // {
        //     urls: 'turn:your-turn-server.com:3478',
        //     username: 'your-username',
        //     credential: 'your-password'
        // }
    ]
};
```

#### 4. Fix Role-Based Video Layout
The current implementation has a role-based video layout system that needs to properly position videos:

- Admin video should appear in "Instructor" column
- Student video should appear in "Student" column
- Both should be visible to both participants

#### 5. Debug WebRTC Connection States
Check the WebRTC connection states in the browser console:
- `iceConnectionState`
- `connectionState` 
- `signalingState`

## Additional Troubleshooting Steps

### 1. Check Server Logs
Monitor the server console when users join meetings to see if there are any errors in the signaling process.

### 2. Verify Database Connection
Ensure the application can properly access the SQLite database for room validation and user management.

### 3. Test with Different Browsers
Try the meeting with different browsers (Chrome, Firefox, Edge) to isolate browser-specific issues.

### 4. Test on Different Networks
Test the connection from different network environments to identify network-related issues.

### 5. Check Media Constraints
Verify that camera and microphone constraints are properly set and that devices are not being used by other applications.

## Common Error Messages and Solutions

### "Could not access camera/microphone"
- Check browser permissions
- Ensure no other application is using the camera
- Try different browser or restart browser

### "ICE connection failed" or "ICE connection disconnected"
- Network/firewall blocking WebRTC traffic
- May require TURN server configuration
- Check network settings

### "Remote video not playing"
- Auto-play restrictions in browser
- May require user interaction to start video
- Check if remote stream is being properly assigned to video element

## Testing Checklist

Before deploying or troubleshooting further:

- [ ] Both users can join the same room
- [ ] Socket.IO signaling is working (offer/answer/ICE candidates)
- [ ] Local video streams are accessible
- [ ] Remote video streams are received and displayed
- [ ] Audio is transmitted and received
- [ ] Transcription service is accessible
- [ ] Recording functionality works
- [ ] Browser compatibility verified
- [ ] Network/firewall restrictions considered

## Network Requirements

For optimal performance:
- Minimum 1 Mbps upload/download speed per participant
- UDP ports open for WebRTC traffic
- HTTPS connection (required for production)
- STUN/TURN servers accessible
