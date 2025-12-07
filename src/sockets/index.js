// Socket.IO Module
// Handles WebRTC signaling, invitations, and real-time features

const rooms = new Map(); // roomId -> Set of socket IDs
const userSockets = new Map(); // userId -> socket ID for invitations

function initializeSockets(io) {
    io.on('connection', (socket) => {
        console.log('✓ Socket connected:', socket.id);

        // Register user for meeting invitations
        socket.on('register-user', (userId) => {
            userSockets.set(userId, socket.id);
            console.log(`User ${userId} registered for invitations`);
        });

        // Handle meeting invitations
        socket.on('invite-to-meeting', ({ studentId, adminName, roomCode }) => {
            const studentSocketId = userSockets.get(studentId);
            if (studentSocketId) {
                io.to(studentSocketId).emit('meeting-invitation', {
                    adminName,
                    roomCode,
                    timestamp: new Date().toISOString()
                });
                console.log(`Invitation sent to student ${studentId} for room ${roomCode}`);
            }
        });

        // Join meeting room
        socket.on('join-room', (roomId, userId, userName) => {
            console.log(`User ${userName} (${userId}) joining room ${roomId}`);

            // Initialize room if it doesn't exist
            if (!rooms.has(roomId)) {
                rooms.set(roomId, new Set());
            }

            const room = rooms.get(roomId);

            // Check if room is full (2 participants max)
            if (room.size >= 2) {
                socket.emit('full-room');
                return;
            }

            // Join the room
            socket.join(roomId);
            room.add(socket.id);
            socket.roomId = roomId;
            socket.userName = userName;

            // Notify others in room
            socket.to(roomId).emit('user-connected', socket.id, userName);

            // Handle disconnect
            socket.on('disconnect', () => {
                console.log(`User ${userName} disconnected`);
                userSockets.forEach((value, key) => {
                    if (value === socket.id) userSockets.delete(key);
                });

                if (socket.roomId) {
                    const rm = rooms.get(socket.roomId);
                    if (rm) {
                        rm.delete(socket.id);
                        if (rm.size === 0) {
                            rooms.delete(socket.roomId);
                            console.log(`Room ${socket.roomId} deleted (empty)`);
                        } else {
                            socket.to(socket.roomId).emit('user-disconnected');
                        }
                    }
                }
            });
        });

        // WebRTC Signaling - Offer
        socket.on('offer', (offer) => {
            if (socket.roomId) {
                console.log(`Relaying offer in room ${socket.roomId}`);
                socket.to(socket.roomId).emit('offer', offer);
            }
        });

        // WebRTC Signaling - Answer
        socket.on('answer', (answer) => {
            if (socket.roomId) {
                console.log(`Relaying answer in room ${socket.roomId}`);
                socket.to(socket.roomId).emit('answer', answer);
            }
        });

        // WebRTC Signaling - ICE Candidate
        socket.on('ice-candidate', (candidate) => {
            if (socket.roomId) {
                socket.to(socket.roomId).emit('ice-candidate', candidate);
            }
        });

        // Live subtitles
        socket.on('subtitle', (text) => {
            if (socket.roomId && socket.userName) {
                socket.to(socket.roomId).emit('subtitle', {
                    text,
                    userName: socket.userName
                });
            }
        });

        // Leave room explicitly
        socket.on('leave-room', () => {
            if (socket.roomId) {
                const room = rooms.get(socket.roomId);
                if (room) {
                    room.delete(socket.id);
                    socket.to(socket.roomId).emit('user-disconnected');
                    if (room.size === 0) {
                        rooms.delete(socket.roomId);
                    }
                }
                socket.leave(socket.roomId);
                socket.roomId = null;
            }
        });
    });

    console.log('✓ Socket.IO event handlers initialized');
}

module.exports = { initializeSockets };
