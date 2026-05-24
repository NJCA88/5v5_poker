import { useState, useEffect, useRef } from 'react';
import { Game } from './logic/game_engine';
import { Table } from './components/Table';
import { Controls } from './components/Controls';
import { HomeScreen } from './components/HomeScreen';
import { Lobby } from './components/Lobby';
import { getCPUAction } from './logic/cpu_strategy';
import type { Action } from './logic/types';
import { io, Socket } from 'socket.io-client';
import './App.css';

function App() {
  // Game instance - persists across re-renders
  const gameRef = useRef<Game>(new Game());

  // React state for UI updates
  const [gameState, setGameState] = useState(gameRef.current.state);
  const [gameStarted, setGameStarted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false); // Prevents actions during delays

  // Multiplayer state
  const socketRef = useRef<Socket | null>(null);
  const [, forceUpdate] = useState({}); // Force re-render on connect
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [multiplayerRoomId, setMultiplayerRoomId] = useState<string | null>(null);

  // Game mode state
  const [gameMode, setGameMode] = useState<'home' | 'single' | 'multi' | 'multi_game'>('home');
  const gameModeRef = useRef(gameMode);

  // Keep ref in sync with state
  useEffect(() => {
    gameModeRef.current = gameMode;
  }, [gameMode]);

  /**
   * Updates React state with the current game state.
   * Creates a new object to trigger re-render.
   */
  const updateState = () => {
    setGameState({ ...gameRef.current.state });
  };

  /**
   * Starts a new hand of poker.
   * Resets deck, deals cards, posts blinds.
   */
  const startGame = () => {
    gameRef.current.startHand();
    setGameStarted(true);
    updateState();
  };

  /**
   * Processes a poker action (for both player and CPU).
   * 
   * Flow:
   * 1. Execute the action (updates bets, pot, etc.)
   * 2. Update UI to show the action
   * 3. If all hands complete betting, wait 750ms then advance to next phase
   * 
   * @param action - The poker action to process (fold, check, call, bet, raise)
   */
  const processAction = async (action: Action) => {
    // Prevent multiple actions from being processed simultaneously
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      // Execute the action in the game engine
      const result = gameRef.current.handleAction(action);
      updateState(); // Show the action immediately

      if (result.allHandsComplete) {
        // All hands finished betting for this round
        // Wait 750ms so the user can see the action text
        await new Promise(resolve => setTimeout(resolve, 750));

        // Move to next phase (preflop → flop → turn → river → showdown)
        gameRef.current.nextPhase();
        updateState();
      }
    } catch (e) {
      console.error(e);
      alert((e as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * Handler for player actions from the UI controls.
   */


  /**
   * Effect hook that triggers CPU actions when it's the CPU's turn.
   * 
   * Dependencies: gameState, gameStarted, isProcessing
   * - Runs whenever any of these change
   * - Returns early if game hasn't started, hand is over, or action is being processed
   */
  useEffect(() => {
    if (gameMode !== 'single') return; // Only run CPU logic in single player
    if (!gameStarted) return;
    if (gameState.phase === 'showdown') return; // Hand is over
    if (isProcessing) return; // Wait for current action to finish processing

    if (gameState.currentTurn === 'cpu') {
      // Delay CPU action by 1 second to make it feel more natural
      const timer = setTimeout(() => {
        // Get CPU's decision from the strategy module
        const action = getCPUAction(gameState);

        console.log(`CPU Action (Hand ${gameState.currentHandIndex + 1}):`, action);
        processAction(action);
      }, 1000);

      // Cleanup timer if component unmounts or dependencies change
      return () => clearTimeout(timer);
    }
  }, [gameState, gameStarted, isProcessing]);

  // Initialize socket when entering multiplayer mode
  const shouldConnect = gameMode === 'multi' || gameMode === 'multi_game';

  useEffect(() => {
    if (shouldConnect) {
      if (!socketRef.current) {
        setIsConnecting(true);
        const newSocket = io(import.meta.env.VITE_SERVER_URL || 'http://localhost:3001');

        newSocket.on('connect', () => {
          setIsConnecting(false);
          setConnectError(null);
          forceUpdate({});
        });

        newSocket.on('disconnect', () => {
          console.log('Socket disconnected');
          if (gameModeRef.current === 'multi_game') {
            alert('Disconnected from server. Returning to home.');
            setGameMode('home');
          }
        });

        newSocket.on('connect_error', () => {
          setIsConnecting(false);
          setConnectError('Failed to connect to server. Is it running?');
        });

        newSocket.on('room_created', (roomId) => {
          setMultiplayerRoomId(roomId);
        });

        newSocket.on('room_joined', (roomId) => {
          setMultiplayerRoomId(roomId);
        });

        newSocket.on('error', (msg) => {
          console.error('Socket error:', msg);
          if (gameMode === 'multi_game') {
            alert(msg);
            setGameMode('home');
          } else {
            setConnectError(msg);
          }
        });

        newSocket.on('game_start', (data) => {
          console.log('Game starting!', data);
          setGameMode('multi_game');
          // Don't start local game, wait for state update
        });

        newSocket.on('game_state_update', (serverState: any) => {
          if (!newSocket.id) return;

          const myId = newSocket.id;
          const playerIds = Object.keys(serverState.players);
          const opponentId = playerIds.find(id => id !== myId) || 'cpu';

          // Map server state to client state format (player/cpu)
          const clientState: any = {
            ...serverState,
            players: {
              player: serverState.players[myId],
              cpu: serverState.players[opponentId]
            },
            currentTurn: serverState.currentTurn === myId ? 'player' : 'cpu',
            dealer: serverState.dealer === myId ? 'player' : 'cpu',
            lastAggressor: serverState.lastAggressor ? (serverState.lastAggressor === myId ? 'player' : 'cpu') : null,
            winners: serverState.winners.map((w: string | null) => {
              if (w === null) return null;
              return w === myId ? 'player' : 'cpu';
            })
          };

          // Update local state
          setGameState(clientState);
          setGameStarted(true);
        });

        socketRef.current = newSocket;
      }
    } else {
      // Disconnect if we are not in multiplayer mode
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    }

    // Cleanup only when component unmounts or shouldConnect changes
    return () => {
      if (!shouldConnect && socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [shouldConnect]);

  // Check if game is over (showdown reached)
  const isGameOver = gameState.phase === 'showdown';

  const handleModeSelect = (mode: 'single' | 'multi') => {
    setGameMode(mode);
    if (mode === 'single') {
      startGame();
    }
  };

  const handleCreateRoom = () => {
    if (!socketRef.current) return;
    socketRef.current.emit('create_room');
  };

  const handleJoinRoom = (id: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit('join_room', id);
  };

  const handlePlayerAction = (action: Action) => {
    console.log('handlePlayerAction called:', action);
    console.log('Current gameMode:', gameMode);
    console.log('Socket state:', socketRef.current ? 'Connected' : 'Null', socketRef.current?.id);

    if (gameMode === 'multi_game') {
      if (socketRef.current) {
        console.log('Emitting player_action to server');
        socketRef.current.emit('player_action', action);
      } else {
        console.error('Socket is null in multi_game mode');
      }
    } else {
      processAction(action);
    }
  };

  if (gameMode === 'home') {
    return <HomeScreen onSelectMode={handleModeSelect} />;
  }

  if (gameMode === 'multi') {
    return (
      <Lobby
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onBack={() => setGameMode('home')}
        isConnecting={isConnecting}
        error={connectError}
        joinedRoomId={multiplayerRoomId}
      />
    );
  }

  // Render game table for both single player and multiplayer game modes
  return (
    <div className="app">
      {!gameStarted ? (
        // This state might be skipped if we auto-start in handleModeSelect
        // But keeping it as a fallback or for "Next Hand" logic if needed
        <div className="start-screen">
          <h1>5v5 NLHE</h1>
          <button className="start-btn" onClick={startGame}>Start Game</button>
        </div>
      ) : (
        <>
          <Table gameState={gameState} />

          <div className="controls-area">
            {isGameOver ? (
              <div className="game-over">
                <h2>Hand Complete!</h2>
                <button onClick={startGame}>Next Hand</button>
              </div>
            ) : (
              // Only show controls if it's player's turn AND (single player OR multiplayer active player)
              // For now, reusing single player controls logic
              gameState.currentTurn === 'player' && (
                <Controls
                  onAction={handlePlayerAction}
                  minRaise={gameState.minRaise}
                  maxRaise={gameState.players.player.hands[gameState.currentHandIndex].stack +
                    gameState.players.player.hands[gameState.currentHandIndex].currentBet}
                  currentBet={gameState.players.player.hands[gameState.currentHandIndex].currentBet}
                  opponentBet={gameState.players.cpu.hands[gameState.currentHandIndex].currentBet}
                  canCheck={gameState.players.player.hands[gameState.currentHandIndex].currentBet ===
                    gameState.players.cpu.hands[gameState.currentHandIndex].currentBet}
                  currentHandIndex={gameState.currentHandIndex}
                  phase={gameState.phase}
                  potSize={gameState.players.player.hands[gameState.currentHandIndex].pot +
                    gameState.players.cpu.hands[gameState.currentHandIndex].pot}
                />
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default App;
