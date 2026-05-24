import React from 'react';
import { Card } from './Card';
import type { GameState, HandState, PlayerId } from '../logic/types';
import './Table.css';

interface TableProps {
    gameState: GameState;
}

export const Table: React.FC<TableProps> = ({ gameState }) => {
    const { players, communityCards, dealer, currentTurn, currentHandIndex, phase, winners } = gameState;

    const renderHand = (handState: HandState, handIndex: number, playerId: PlayerId, isSelf: boolean) => {
        const showCards = !isSelf && phase !== 'showdown' ? false : true;
        const isActive = handState.isActive;
        const isCurrentHand = currentHandIndex === handIndex && currentTurn === playerId;
        const winner = winners[handIndex];
        const isWinner = winner === playerId;

        return (
            <div
                key={`${playerId}-${handIndex}`}
                className={`single-hand ${!isActive ? 'folded' : ''} ${isCurrentHand ? 'active-hand' : ''} ${isSelf ? 'self' : 'opponent'}`}
                style={{ gridArea: `${isSelf ? 'plr' : 'cpu'}${handIndex + 1}` }}
            >
                {!isSelf && (
                    <div className="hand-header">
                        <span className="hand-number">Hand {handIndex + 1}</span>
                        {dealer === playerId && <div className="dealer-button">D</div>}
                    </div>
                )}
                {isSelf && dealer === playerId && (
                    <div className="hand-header">
                        <div className="dealer-button">D</div>
                    </div>
                )}

                <div className="hand-cards">
                    {handState.hand.map((card, i) => (
                        <Card key={i} card={card} hidden={!showCards} />
                    ))}
                </div>

                <div className="hand-info">
                    <div className="hand-stack">Stack: {handState.stack}</div>
                </div>

                {phase === 'showdown' && isWinner && (
                    <div className="winner-badge">WIN!</div>
                )}
            </div>
        );
    };

    const renderActionSlot = (index: number) => {
        const playerHand = players.player.hands[index];
        const cpuHand = players.cpu.hands[index];
        const totalPot = playerHand.pot + cpuHand.pot;
        const winner = winners[index];

        const getActionDisplay = (hand: HandState, playerId: PlayerId) => {
            // Show blind indicators at start of hand (preflop, no action yet)
            if (phase === 'preflop' && !hand.lastAction) {
                const isDealer = dealer === playerId;
                if (isDealer) {
                    return <div className="action-text blind-text">SB: 1</div>;
                } else {
                    return <div className="action-text blind-text">BB: 2</div>;
                }
            }

            if (!hand.lastAction) return null;

            return (
                <div className="action-text">
                    {hand.lastAction}
                </div>
            );
        };

        // Determine pot position based on winner
        let potClass = 'pot-display';
        if (winner === 'player') {
            potClass += ' pot-won-player';
        } else if (winner === 'cpu') {
            potClass += ' pot-won-cpu';
        }

        return (
            <div key={`action-${index}`} className="action-slot" style={{ gridArea: `act${index + 1}` }}>
                {/* CPU Action (Top) */}
                <div className="player-action-text">
                    {getActionDisplay(cpuHand, 'cpu')}
                </div>

                {/* Pot (Middle) */}
                <div className={potClass}>
                    <span className="pot-label">Pot</span>
                    <span className="pot-amount">{totalPot}</span>
                </div>

                {/* Player Action (Bottom) */}
                <div className="player-action-text">
                    {getActionDisplay(playerHand, 'player')}
                </div>
            </div>
        );
    };

    return (
        <div className="poker-table-grid">
            {/* CPU Hands */}
            {players.cpu.hands.map((hand, i) => renderHand(hand, i, 'cpu', false))}

            {/* Action / Pot Slots */}
            {Array(5).fill(null).map((_, i) => renderActionSlot(i))}

            {/* Community Cards (Overlapping Action Row) */}
            <div className="community-row-overlay">
                <div className="community-cards">
                    {communityCards.length > 0 && (
                        <div className="street-label">
                            {phase === 'flop' && 'FLOP'}
                            {phase === 'turn' && 'TURN'}
                            {phase === 'river' && 'RIVER'}
                        </div>
                    )}
                    <div className="cards-container">
                        {communityCards.map((card, i) => {
                            // Determine if this card is newly dealt
                            const isNewCard =
                                (phase === 'flop' && i < 3) || // All 3 flop cards are new
                                (phase === 'turn' && i === 3) || // 4th card is new on turn
                                (phase === 'river' && i === 4); // 5th card is new on river

                            return (
                                <div key={i} className={`card-wrapper ${isNewCard ? 'new-card' : ''}`}>
                                    <Card card={card} />
                                </div>
                            );
                        })}
                    </div>
                    {communityCards.length === 0 && <div className="empty-community">Waiting for Flop...</div>}
                </div>
            </div>

            {/* Player Hands */}
            {players.player.hands.map((hand, i) => renderHand(hand, i, 'player', true))}
        </div>
    );
};
