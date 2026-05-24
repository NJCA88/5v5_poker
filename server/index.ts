import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
const port = Number(process.env.PORT) || 3001;

const allowedOrigins = [
    "http://localhost:5173",
    "https://heads-up-poker-app-8392.web.app",
    "https://heads-up-poker-app-8392.firebaseapp.com"
];

// Enable CORS for frontend
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ["GET", "POST"]
}));

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"]
    }
});

// Basic health check
app.get('/health', (req, res) => {
    res.send('Server is running');
});

import { Game } from './logic/game_engine';
import { Action } from './logic/types';

// Store active rooms
interface Room {
    id: string;
    players: string[];
    game: Game | null;
}

const rooms = new Map<string, Room>();

// Helper to generate room ID
const generateRoomId = () => Math.random().toString(36).substring(2, 8).toUpperCase();

// Socket.io connection handler
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Create a new room
    socket.on('create_room', () => {
        const roomId = generateRoomId();
        rooms.set(roomId, {
            id: roomId,
            players: [socket.id],
            game: null
        });
        socket.join(roomId);
        socket.emit('room_created', roomId);
        console.log(`Room created: ${roomId} by ${socket.id}`);
    });

    // Join an existing room
    socket.on('join_room', (roomId: string) => {
        const room = rooms.get(roomId);
        if (room) {
            if (room.players.length >= 2) {
                socket.emit('error', 'Room is full');
                return;
            }

            room.players.push(socket.id);
            socket.join(roomId);
            socket.emit('room_joined', roomId);

            // Notify other player
            socket.to(roomId).emit('player_joined', socket.id);

            console.log(`User ${socket.id} joined room ${roomId}`);

            // If room is now full (2 players), start the game
            if (room.players.length === 2) {
                console.log(`Room ${roomId} is full, starting game...`);

                // Initialize game
                room.game = new Game(room.players[0], room.players[1]);
                room.game.startHand();

                // Notify both players to start the game and send initial state
                io.to(roomId).emit('game_start', {
                    roomId,
                    players: room.players
                });

                io.to(roomId).emit('game_state_update', room.game.state);
            }
        } else {
            socket.emit('error', 'Room not found');
        }
    });

    // Handle player action
    socket.on('player_action', (action: Action) => {
        console.log(`Received action from ${socket.id}:`, action);

        // Find room for this socket
        // In a real app, we'd map socket -> room for O(1) lookup
        let room: Room | undefined;
        for (const r of rooms.values()) {
            if (r.players.includes(socket.id)) {
                room = r;
                break;
            }
        }

        if (room && room.game) {
            try {
                console.log(`Current turn: ${room.game.state.currentTurn}, Requesting player: ${socket.id}`);

                // Validate it's this player's turn
                if (room.game.state.currentTurn !== socket.id) {
                    console.log('Turn mismatch!');
                    socket.emit('error', 'Not your turn');
                    return;
                }

                const result = room.game.handleAction(action);
                console.log('Action handled successfully, broadcasting state');

                // Broadcast update immediately
                io.to(room.id).emit('game_state_update', room.game.state);

                if (result.allHandsComplete) {
                    // Wait a bit then next phase
                    setTimeout(() => {
                        if (room && room.game) {
                            room.game.nextPhase();
                            io.to(room.id).emit('game_state_update', room.game.state);
                        }
                    }, 750);
                }
            } catch (e) {
                console.error("Error handling action:", e);
                socket.emit('error', (e as Error).message);
            }
        } else {
            console.log(`Action received from ${socket.id} but no room/game found!`);
            console.log('Current rooms state:');
            rooms.forEach((r, id) => {
                console.log(`- Room ${id}: Players [${r.players.join(', ')}]`);
            });
            socket.emit('error', 'Game session not found. Please refresh.');
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);

        // Find room this player was in
        let roomToDelete: string | null = null;
        for (const [roomId, room] of rooms.entries()) {
            if (room.players.includes(socket.id)) {
                roomToDelete = roomId;
                break;
            }
        }

        if (roomToDelete) {
            const room = rooms.get(roomToDelete);
            if (room) {
                // Notify other player
                const otherPlayer = room.players.find(p => p !== socket.id);
                if (otherPlayer) {
                    io.to(otherPlayer).emit('error', 'Opponent disconnected. Room closed.');
                    io.to(otherPlayer).emit('game_ended', 'opponent_disconnected');
                }

                // Delete room
                rooms.delete(roomToDelete);
                console.log(`Room ${roomToDelete} deleted due to player disconnect`);
            }
        }
    });
});

httpServer.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
