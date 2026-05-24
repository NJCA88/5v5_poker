import { Deck } from './deck';
import { evaluateHand, compareHands } from './hand_evaluator';
import type { GameState, Action, PlayerId, HandState } from './types';

const BIG_BLIND = 2;
const SMALL_BLIND = 1;
const STARTING_STACK = 200; // 100 BB per hand

export class Game {
    state: GameState;
    private deck: Deck;
    private actedHands: Set<number>; // Tracks hands acted on in the current batch

    playerIds: [string, string];

    constructor(player1Id: string, player2Id: string) {
        this.playerIds = [player1Id, player2Id];
        this.deck = new Deck();
        this.state = this.getInitialState();
        this.actedHands = new Set();
    }

    private getInitialState(): GameState {
        // Create 5 hands for each player
        const createHands = (): HandState[] => {
            return Array(5).fill(null).map(() => ({
                hand: [],
                stack: STARTING_STACK,
                currentBet: 0,
                isActive: true,
                isAllIn: false,
                lastAction: null,
                pot: 0,
            }));
        };

        return {
            deck: [],
            communityCards: [],
            players: {
                [this.playerIds[0]]: {
                    id: this.playerIds[0],
                    name: 'Player 1',
                    hands: createHands(),
                },
                [this.playerIds[1]]: {
                    id: this.playerIds[1],
                    name: 'Player 2',
                    hands: createHands(),
                },
            },
            currentHandIndex: 0,
            currentTurn: this.playerIds[0],
            dealer: this.playerIds[1], // Dealer acts first preflop (SB)
            phase: 'preflop',
            minRaise: BIG_BLIND,
            lastAggressor: null,
            winners: [null, null, null, null, null],
        };
    }

    startHand() {
        // Reset deck and shuffle
        this.deck.reset();

        // Move dealer button
        this.state.dealer = this.state.dealer === this.playerIds[0] ? this.playerIds[1] : this.playerIds[0];

        // Reset all hands for both players
        Object.values(this.state.players).forEach(p => {
            p.hands = Array(5).fill(null).map(() => ({
                hand: [],
                stack: STARTING_STACK,
                currentBet: 0,
                isActive: true,
                isAllIn: false,
                lastAction: null,
                pot: 0,
            }));
        });

        this.state.communityCards = [];
        this.state.winners = [null, null, null, null, null];
        this.state.lastAggressor = null;
        this.state.currentHandIndex = 0;
        this.actedHands.clear();

        // Deal 10 hands (5 per player) from single deck
        for (let i = 0; i < 5; i++) {
            this.state.players[this.playerIds[0]].hands[i].hand = this.deck.dealMany(2);
            this.state.players[this.playerIds[1]].hands[i].hand = this.deck.dealMany(2);
        }

        // Post blinds for all 5 hands
        const sbPlayerId = this.state.dealer;
        const bbPlayerId = sbPlayerId === this.playerIds[0] ? this.playerIds[1] : this.playerIds[0];

        for (let i = 0; i < 5; i++) {
            this.postBlind(sbPlayerId, i, SMALL_BLIND);
            this.postBlind(bbPlayerId, i, BIG_BLIND);
        }

        // Preflop: SB (dealer) acts first in heads-up
        this.state.currentTurn = sbPlayerId;
        this.state.phase = 'preflop';
        this.state.minRaise = BIG_BLIND;
    }

    private postBlind(playerId: PlayerId, handIndex: number, amount: number) {
        const hand = this.state.players[playerId].hands[handIndex];
        const actualAmount = Math.min(hand.stack, amount);
        hand.stack -= actualAmount;
        hand.currentBet += actualAmount;
        hand.pot += actualAmount;
        if (hand.stack === 0) hand.isAllIn = true;
    }

    handleAction(action: Action): { roundOver: boolean; allHandsComplete: boolean } {
        const handIndex = this.state.currentHandIndex;
        const player = this.state.players[this.state.currentTurn];
        const hand = player.hands[handIndex];
        const opponentId = this.state.currentTurn === this.playerIds[0] ? this.playerIds[1] : this.playerIds[0];
        const opponent = this.state.players[opponentId];
        const opponentHand = opponent.hands[handIndex];

        // Skip if hand is already inactive
        if (!hand.isActive) {
            return { roundOver: false, allHandsComplete: false };
        }

        switch (action.type) {
            case 'fold':
                hand.isActive = false;
                hand.lastAction = 'Fold';
                this.state.winners[handIndex] = opponentId;
                break;

            case 'check':
                hand.lastAction = 'Check';
                break;

            case 'call':
                const callAmount = opponentHand.currentBet - hand.currentBet;
                const actualCall = Math.min(hand.stack, callAmount);
                hand.stack -= actualCall;
                hand.currentBet += actualCall;
                hand.pot += actualCall;
                if (hand.stack === 0) hand.isAllIn = true;
                hand.lastAction = 'Call';
                break;

            case 'bet':
            case 'raise':
                if (!action.amount) throw new Error("Amount required for bet/raise");
                const totalBet = action.amount;
                const addedAmount = totalBet - hand.currentBet;
                hand.stack -= addedAmount;
                hand.currentBet = totalBet;
                hand.pot += addedAmount;
                if (hand.stack === 0) hand.isAllIn = true;

                this.state.minRaise = totalBet - opponentHand.currentBet;
                this.state.lastAggressor = player.id;
                hand.lastAction = `${action.type === 'bet' ? 'Bet' : 'Raise'} ${totalBet}`;
                break;
        }

        // Mark this hand as acted on in this batch
        this.actedHands.add(handIndex);

        // Find next hand for CURRENT player that needs action
        let nextHandIndex = -1;
        for (let i = 0; i < 5; i++) {
            // Only consider hands AFTER current hand (forward progress in batch)
            if (i <= handIndex) continue;

            if (this.needsAction(player.id, i)) {
                nextHandIndex = i;
                break;
            }
        }

        if (nextHandIndex !== -1) {
            // Found another hand for current player
            this.state.currentHandIndex = nextHandIndex;
            return { roundOver: false, allHandsComplete: false };
        }

        // Current player batch complete. Switch turn.
        this.state.currentTurn = opponentId;
        this.actedHands.clear();

        // Check if the NEW player has any hands to act on
        // Start from 0 for the new player
        nextHandIndex = -1;
        for (let i = 0; i < 5; i++) {
            if (this.needsAction(opponentId, i)) {
                nextHandIndex = i;
                break;
            }
        }

        if (nextHandIndex !== -1) {
            // Opponent needs to act
            this.state.currentHandIndex = nextHandIndex;
            return { roundOver: false, allHandsComplete: false };
        }

        // If opponent also doesn't need to act, check if ORIGINAL player needs to act again
        return { roundOver: true, allHandsComplete: true };
    }

    private needsAction(playerId: PlayerId, handIndex: number): boolean {
        const player = this.state.players[playerId];
        const opponent = this.state.players[playerId === this.playerIds[0] ? this.playerIds[1] : this.playerIds[0]];
        const hand = player.hands[handIndex];
        const opponentHand = opponent.hands[handIndex];
        const isDealer = this.state.dealer === playerId;

        // If I folded or am all-in, I don't act
        if (!hand.isActive || hand.isAllIn) return false;

        // If opponent folded, I don't act (I won)
        if (!opponentHand.isActive) return false;

        // If facing a bet/raise (opponent has more money in the pot)
        if (hand.currentBet < opponentHand.currentBet) return true;

        // If bets are equal
        if (hand.currentBet === opponentHand.currentBet) {
            if (this.state.phase === 'preflop') {
                // BB Option: If bets are equal (BB) and Opponent called, BB acts.
                // ONLY if BB hasn't acted yet (lastAction is null)
                if (!isDealer && hand.currentBet === BIG_BLIND && opponentHand.lastAction === 'Call' && hand.lastAction === null) {
                    return true;
                }
                // If both have acted, round is over
                if (hand.lastAction !== null && opponentHand.lastAction !== null) {
                    return false;
                }
                // If I haven't acted yet (SB facing BB)
                if (hand.lastAction === null) {
                    return true;
                }
                return false;
            } else {
                // Postflop
                // If I haven't acted yet, I need to act
                if (hand.lastAction === null) return true;

                // If opponent hasn't acted yet, I don't need to act again
                if (opponentHand.lastAction === null) return false;

                // Both have acted and bets are equal - round is over
                return false;
            }
        }

        return false;
    }

    nextPhase() {
        // Reset bets and actions for all hands
        Object.values(this.state.players).forEach(p => {
            p.hands.forEach(h => {
                h.currentBet = 0;
                h.lastAction = null;
            });
        });

        this.state.lastAggressor = null;
        this.actedHands.clear();

        switch (this.state.phase) {
            case 'preflop':
                this.state.phase = 'flop';
                this.state.communityCards = this.deck.dealMany(3);
                break;
            case 'flop':
                this.state.phase = 'turn';
                this.state.communityCards.push(this.deck.deal()!);
                break;
            case 'turn':
                this.state.phase = 'river';
                this.state.communityCards.push(this.deck.deal()!);
                break;
            case 'river':
                this.state.phase = 'showdown';
                this.resolveShowdown();
                return;
        }

        // Postflop: BB (non-dealer) acts first
        const sb = this.state.dealer;
        const bb = sb === this.playerIds[0] ? this.playerIds[1] : this.playerIds[0];
        this.state.currentTurn = bb;

        // Find first active hand for the starting player
        this.state.currentHandIndex = 0;
        let foundAction = false;
        for (let i = 0; i < 5; i++) {
            if (this.needsAction(bb, i)) {
                this.state.currentHandIndex = i;
                foundAction = true;
                break;
            }
        }

        // If no hands need action (e.g. all all-in), check if we can proceed
        if (!foundAction) {
            const allHandsAllIn = this.areAllActiveHandsAllIn();
            if (allHandsAllIn && this.state.phase !== 'showdown') {
                this.nextPhase();
            }
        }
    }

    private areAllActiveHandsAllIn(): boolean {
        for (let i = 0; i < 5; i++) {
            const playerHand = this.state.players[this.playerIds[0]].hands[i];
            const cpuHand = this.state.players[this.playerIds[1]].hands[i];

            if (playerHand.isActive && cpuHand.isActive) {
                if (!playerHand.isAllIn && !cpuHand.isAllIn) {
                    return false;
                }
            }
        }
        return true;
    }

    resolveShowdown() {
        // Evaluate each hand independently
        for (let i = 0; i < 5; i++) {
            const playerHand = this.state.players[this.playerIds[0]].hands[i];
            const cpuHand = this.state.players[this.playerIds[1]].hands[i];

            // Skip if either folded
            if (!playerHand.isActive) {
                this.state.winners[i] = this.playerIds[1];
                cpuHand.stack += playerHand.pot + cpuHand.pot;
                continue;
            }
            if (!cpuHand.isActive) {
                this.state.winners[i] = this.playerIds[0];
                playerHand.stack += playerHand.pot + cpuHand.pot;
                continue;
            }

            // Evaluate hands
            const h1 = evaluateHand(playerHand.hand, this.state.communityCards);
            const h2 = evaluateHand(cpuHand.hand, this.state.communityCards);

            const result = compareHands(h1, h2);
            const totalPot = playerHand.pot + cpuHand.pot;

            if (result > 0) {
                this.state.winners[i] = this.playerIds[0];
                playerHand.stack += totalPot;
            } else if (result < 0) {
                this.state.winners[i] = this.playerIds[1];
                cpuHand.stack += totalPot;
            } else {
                // Split pot
                this.state.winners[i] = null;
                const half = Math.floor(totalPot / 2);
                playerHand.stack += half;
                cpuHand.stack += half;
            }
        }
    }
}
