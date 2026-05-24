import type { Action, GameState } from './types';

/**
 * CPU Strategy Module
 * 
 * This file contains the decision-making logic for the CPU opponent.
 * Currently implements a simple random strategy with basic bet sizing.
 * 
 * Future enhancements could include:
 * - Hand strength evaluation
 * - Position awareness
 * - Pot odds calculations
 * - GTO (Game Theory Optimal) strategies
 */

/**
 * Determines the CPU's action based on the current game state.
 * 
 * @param gameState - The current state of the game
 * @returns An Action object representing what the CPU will do
 */
export function getCPUAction(gameState: GameState): Action {
    const handIndex = gameState.currentHandIndex;
    const cpuHand = gameState.players.cpu.hands[handIndex];
    const playerHand = gameState.players.player.hands[handIndex];

    // Calculate how much the CPU needs to call to match the player's bet
    const callAmount = playerHand.currentBet - cpuHand.currentBet;

    // Decision tree based on whether CPU faces a bet or can check
    if (callAmount === 0) {
        // No bet to call - CPU can check for free
        return decideWhenCanCheck();
    } else {
        // Facing a bet - CPU must decide to fold, call, or raise
        return decideWhenFacingBet(gameState, callAmount);
    }
}

/**
 * CPU decision logic when it can check (no bet to call).
 * 
 * Current strategy:
 * - 20% of the time: Make a small bet (2 chips)
 * - 80% of the time: Check
 * 
 * @param gameState - The current game state
 * @returns Action to take
 */
function decideWhenCanCheck(): Action {
    // Random number between 0 and 1
    const random = Math.random();

    if (random < 0.2) {
        // 20% chance to bet
        // TODO: Make bet sizing more sophisticated (based on pot size, hand strength, etc.)
        return { type: 'bet', amount: 2 };
    } else {
        // 80% chance to check
        return { type: 'check' };
    }
}

/**
 * CPU decision logic when facing a bet.
 * 
 * Current strategy:
 * - 10% of the time: Fold
 * - 20% of the time: Raise (half pot sizing)
 * - 70% of the time: Call
 * 
 * @param gameState - The current game state
 * @param callAmount - How much the CPU needs to call
 * @returns Action to take
 */
function decideWhenFacingBet(gameState: GameState, callAmount: number): Action {
    const random = Math.random();

    if (random < 0.1) {
        // 10% chance to fold
        return { type: 'fold' };
    } else if (random < 0.3) {
        // 20% chance to raise (0.1 to 0.3 range)
        return calculateHalfPotRaise(gameState, callAmount);
    } else {
        // 70% chance to call (0.3 to 1.0 range)
        return { type: 'call' };
    }
}

/**
 * Calculates a half-pot raise amount.
 * 
 * Half-pot raise formula:
 * 1. Calculate pot size after calling
 * 2. Raise by half of that amount
 * 
 * Example: Pot is 10, need to call 5
 * - Pot after call: 10 + 5 = 15
 * - Half pot raise: 15 / 2 = 7.5 (rounded down to 7)
 * - Total bet: current bet + call amount + raise amount
 * 
 * @param gameState - The current game state
 * @param callAmount - How much needs to be called
 * @returns Raise action with calculated amount
 */
function calculateHalfPotRaise(gameState: GameState, callAmount: number): Action {
    const handIndex = gameState.currentHandIndex;
    const cpuHand = gameState.players.cpu.hands[handIndex];

    // Step 1: Calculate what the pot would be after calling
    const potAfterCall = cpuHand.pot + callAmount;

    // Step 2: Calculate half of that pot (rounded down)
    const raiseAmount = Math.floor(potAfterCall / 2);

    // Step 3: Total bet is current bet + call + raise
    const totalBet = cpuHand.currentBet + callAmount + raiseAmount;

    // Safety check: Don't raise more than we have
    // If we don't have enough chips, just call instead
    if (totalBet > cpuHand.stack + cpuHand.currentBet) {
        return { type: 'call' };
    }

    return { type: 'raise', amount: totalBet };
}

