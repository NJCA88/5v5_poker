export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  suit: Suit;
  rank: Rank;
}

export type Hand = Card[];

export type PlayerId = 'player' | 'cpu';

// Individual hand state - each player has 5 of these
export interface HandState {
  hand: Hand; // The 2 cards
  stack: number; // 100 BB per hand
  currentBet: number;
  isActive: boolean; // False if folded
  isAllIn: boolean;
  lastAction: string | null;
  pot: number; // Each hand has its own pot
}

export interface Player {
  id: PlayerId;
  name: string;
  hands: HandState[]; // Array of 5 hands
}

export type GamePhase = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export interface GameState {
  deck: Card[];
  communityCards: Card[];
  players: Record<PlayerId, Player>;
  currentHandIndex: number; // Which hand (0-4) is currently acting
  currentTurn: PlayerId;
  dealer: PlayerId;
  phase: GamePhase;
  minRaise: number;
  lastAggressor: PlayerId | null;
  winners: (PlayerId | null)[]; // Array of 5 winners (one per hand)
}

export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in';

export interface Action {
  type: ActionType;
  amount?: number; // For bet/raise
  handIndex?: number; // Which hand this action is for
}
