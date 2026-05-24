import React, { useState } from 'react';
import type { Action, GamePhase } from '../logic/types';
import './Controls.css';

interface ControlsProps {
    onAction: (action: Action) => void;
    minRaise: number;
    maxRaise: number;
    currentBet: number; // Amount player has already bet this round
    opponentBet: number; // Amount opponent has bet this round
    canCheck: boolean;
    currentHandIndex: number; // Which hand (0-4) is currently being played
    phase: GamePhase; // Current game phase
    potSize: number; // Total pot size for the current hand
}

export const Controls: React.FC<ControlsProps> = ({
    onAction,
    minRaise,
    maxRaise,
    currentBet,
    opponentBet,
    canCheck,
    currentHandIndex,
    phase,
    potSize
}) => {
    // Ensure minimum bet is at least 2
    const effectiveMinRaise = Math.max(2, minRaise);
    const minBetAmount = effectiveMinRaise + opponentBet;

    const [raiseAmount, setRaiseAmount] = useState(minBetAmount);

    const callAmount = opponentBet - currentBet;

    // Determine if this is a "Bet" or "Raise"
    // Preflop: always "Raise" (blinds are already posted)
    // Postflop: "Bet" if opponent hasn't bet yet, "Raise" if they have
    const isBet = phase !== 'preflop' && opponentBet === 0;
    const actionType = isBet ? 'bet' : 'raise';
    const actionLabel = isBet ? 'Bet' : 'Raise';

    const handlePresetClick = (fraction: number) => {
        // Calculate pot size for betting: Current Pot + Opponent Bet + My Call portion?
        // Standard interpretation: Current Total Pot in the middle
        // If facing a bet, usually it's (Pot + OpponentBet + CallAmount) * Fraction + CallAmount?
        // Let's stick to simple: (Current Total Pot) * Fraction
        // But if pot is 0 (start of street?), use blinds?
        // Actually potSize passed in includes current bets.

        // If raising, we usually want to raise ON TOP of the call?
        // Or is the target amount the TOTAL bet?
        // "Bet 1/2 Pot" usually means adding 1/2 pot to the middle.
        // If I am betting (opponentBet = 0): Bet = Pot * Fraction.
        // If I am raising: Raise to = CallAmount + (Pot + CallAmount + OpponentBet) * Fraction?
        // This gets complex. Let's try a simpler heuristic first that feels right.
        // Target Total Bet = CurrentBet + (PotSize * Fraction).
        // Wait, raiseAmount is the "Raise To" value (Total bet).

        // Let's try: New Total Bet = OpponentBet + (PotSize * Fraction)
        // If PotSize includes the bets, we might be double counting.
        // Let's assume PotSize is the total money currently in the pot (including current street bets).

        const amountToAdd = Math.round(potSize * fraction);
        let newTotal = opponentBet + amountToAdd;

        // Clamp to min/max
        if (newTotal < minBetAmount) newTotal = minBetAmount;
        if (newTotal > maxRaise + currentBet) newTotal = maxRaise + currentBet; // maxRaise is usually stack + currentBet passed from App? 
        // Wait, maxRaise prop in App.tsx is: stack + currentBet.
        // So maxRaise IS the max total bet.

        if (newTotal > maxRaise) newTotal = maxRaise;

        setRaiseAmount(newTotal);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseInt(e.target.value);
        if (!isNaN(val)) {
            setRaiseAmount(val);
        }
    };

    return (
        <div className="controls">
            <div className="hand-indicator">
                Playing Hand {currentHandIndex + 1} of 5
            </div>

            <div className="preset-bets">
                <button onClick={() => handlePresetClick(1 / 3)}>1/3 Pot</button>
                <button onClick={() => handlePresetClick(1 / 2)}>1/2 Pot</button>
                <button onClick={() => handlePresetClick(3 / 4)}>3/4 Pot</button>
            </div>

            <div className="all-actions-row">
                <button className="action-btn fold" onClick={() => {
                    console.log('Fold clicked');
                    onAction({ type: 'fold' });
                }}>Fold</button>

                {canCheck ? (
                    <button className="action-btn check" onClick={() => onAction({ type: 'check' })}>Check</button>
                ) : (
                    <button className="action-btn call" onClick={() => onAction({ type: 'call' })}>
                        Call {callAmount}
                    </button>
                )}

                <input
                    type="number"
                    min={minBetAmount}
                    max={maxRaise}
                    value={raiseAmount}
                    onChange={handleInputChange}
                    className="bet-input-inline"
                />

                <input
                    type="range"
                    min={minBetAmount}
                    max={maxRaise}
                    value={raiseAmount}
                    onChange={(e) => setRaiseAmount(Number(e.target.value))}
                    className="bet-slider-inline"
                />

                <button
                    className="action-btn bet"
                    onClick={() => onAction({ type: actionType, amount: raiseAmount })}
                    disabled={raiseAmount < minBetAmount || raiseAmount > maxRaise}
                >
                    {actionLabel} {raiseAmount}
                </button>
            </div>
        </div>
    );
};
