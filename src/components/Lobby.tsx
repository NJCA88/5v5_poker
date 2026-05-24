import React, { useState } from 'react';
import './Lobby.css';

interface LobbyProps {
    onCreateRoom: () => void;
    onJoinRoom: (roomId: string) => void;
    onBack: () => void;
    isConnecting: boolean;
    error: string | null;
    joinedRoomId: string | null;
}

export const Lobby: React.FC<LobbyProps> = ({ onCreateRoom, onJoinRoom, onBack, isConnecting, error, joinedRoomId }) => {
    const [roomId, setRoomId] = useState('');

    if (joinedRoomId) {
        return (
            <div className="lobby-screen">
                <div className="lobby-container">
                    <h1 className="lobby-title">Waiting for Opponent...</h1>
                    <div className="action-card">
                        <h2>Room ID: {joinedRoomId}</h2>
                        <p>Share this ID with your friend</p>
                        <div className="loader">Waiting...</div>
                    </div>
                    <button className="back-btn" onClick={onBack}>
                        ← Leave Room
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="lobby-screen">
            <div className="lobby-container">
                <h1 className="lobby-title">Multiplayer Lobby</h1>

                <div className="lobby-actions">
                    <div className="action-card create-card">
                        <h2>Create Room</h2>
                        <p>Start a new game and invite a friend</p>
                        <button
                            className="lobby-btn create-btn"
                            onClick={onCreateRoom}
                            disabled={isConnecting}
                        >
                            {isConnecting ? 'Creating...' : 'Create New Room'}
                        </button>
                    </div>

                    <div className="divider">
                        <span>OR</span>
                    </div>

                    <div className="action-card join-card">
                        <h2>Join Room</h2>
                        <p>Enter a Room ID to join an existing game</p>
                        <div className="input-group">
                            <input
                                type="text"
                                placeholder="Enter Room ID"
                                value={roomId}
                                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                                maxLength={6}
                            />
                            <button
                                className="lobby-btn join-btn"
                                onClick={() => onJoinRoom(roomId)}
                                disabled={!roomId || isConnecting}
                            >
                                {isConnecting ? 'Joining...' : 'Join Game'}
                            </button>
                        </div>
                    </div>
                </div>

                {error && <div className="error-message">{error}</div>}

                <button className="back-btn" onClick={onBack}>
                    ← Back to Home
                </button>
            </div>
        </div>
    );
};
