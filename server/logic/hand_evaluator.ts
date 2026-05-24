import type { Card, Rank, Suit } from './types';

export type HandRank =
    | 'High Card'
    | 'Pair'
    | 'Two Pair'
    | 'Three of a Kind'
    | 'Straight'
    | 'Flush'
    | 'Full House'
    | 'Four of a Kind'
    | 'Straight Flush'
    | 'Royal Flush';

const RANK_VALUES: Record<Rank, number> = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
    'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

const HAND_RANK_VALUES: Record<HandRank, number> = {
    'High Card': 1,
    'Pair': 2,
    'Two Pair': 3,
    'Three of a Kind': 4,
    'Straight': 5,
    'Flush': 6,
    'Full House': 7,
    'Four of a Kind': 8,
    'Straight Flush': 9,
    'Royal Flush': 10
};

interface EvaluatedHand {
    rank: HandRank;
    score: number; // Primary score for the rank
    tieBreakers: number[]; // Values to break ties (e.g., kicker)
}

export function evaluateHand(holeCards: Card[], communityCards: Card[]): EvaluatedHand {
    const allCards = [...holeCards, ...communityCards];
    // We need to find the best 5-card combination
    // Since 7 choose 5 is only 21 combinations, we can brute force check all of them or use a smarter heuristic.
    // Given the constraints and simplicity, checking all 21 is fine, but sorting and analyzing is often cleaner.

    // Let's analyze the 7 cards directly to find the best pattern.

    // Sort by rank descending
    allCards.sort((a, b) => RANK_VALUES[b.rank] - RANK_VALUES[a.rank]);

    const flush = checkFlush(allCards);
    const straight = checkStraight(allCards);

    if (flush && straight) {
        // Check for straight flush
        // We need to see if the flush cards form a straight
        const flushCards = allCards.filter(c => c.suit === flush.suit);
        const straightFlush = checkStraight(flushCards);
        if (straightFlush) {
            if (straightFlush.highCard === 14) {
                return { rank: 'Royal Flush', score: HAND_RANK_VALUES['Royal Flush'], tieBreakers: [] };
            }
            return { rank: 'Straight Flush', score: HAND_RANK_VALUES['Straight Flush'], tieBreakers: [straightFlush.highCard] };
        }
    }

    if (checkFourOfAKind(allCards)) return checkFourOfAKind(allCards)!;
    if (checkFullHouse(allCards)) return checkFullHouse(allCards)!;
    if (flush) return { rank: 'Flush', score: HAND_RANK_VALUES['Flush'], tieBreakers: flush.tieBreakers };
    if (straight) return { rank: 'Straight', score: HAND_RANK_VALUES['Straight'], tieBreakers: [straight.highCard] };
    if (checkThreeOfAKind(allCards)) return checkThreeOfAKind(allCards)!;
    if (checkTwoPair(allCards)) return checkTwoPair(allCards)!;
    if (checkPair(allCards)) return checkPair(allCards)!;

    return {
        rank: 'High Card',
        score: HAND_RANK_VALUES['High Card'],
        tieBreakers: allCards.slice(0, 5).map(c => RANK_VALUES[c.rank])
    };
}

function checkFlush(cards: Card[]): { suit: Suit, tieBreakers: number[] } | null {
    const suits: Record<string, Card[]> = { hearts: [], diamonds: [], clubs: [], spades: [] };
    for (const card of cards) {
        suits[card.suit].push(card);
    }

    for (const suit in suits) {
        if (suits[suit].length >= 5) {
            return {
                suit: suit as Suit,
                tieBreakers: suits[suit].slice(0, 5).map(c => RANK_VALUES[c.rank])
            };
        }
    }
    return null;
}

function checkStraight(cards: Card[]): { highCard: number } | null {
    // Filter unique ranks
    const uniqueRanks = Array.from(new Set(cards.map(c => RANK_VALUES[c.rank])));
    uniqueRanks.sort((a, b) => b - a);

    // Check for Ace low straight (A, 5, 4, 3, 2)
    if (uniqueRanks.includes(14) && uniqueRanks.includes(2) && uniqueRanks.includes(3) && uniqueRanks.includes(4) && uniqueRanks.includes(5)) {
        // If we don't have a higher straight, this is 5 high
        // But we need to check if there is a normal straight first
    }

    for (let i = 0; i < uniqueRanks.length - 4; i++) {
        if (uniqueRanks[i] - uniqueRanks[i + 4] === 4) {
            return { highCard: uniqueRanks[i] };
        }
    }

    // Special case: 5-high straight (A, 2, 3, 4, 5)
    // uniqueRanks is sorted desc, so it would look like [14, ..., 5, 4, 3, 2]
    if (uniqueRanks.includes(14) && uniqueRanks.includes(5) && uniqueRanks.includes(4) && uniqueRanks.includes(3) && uniqueRanks.includes(2)) {
        return { highCard: 5 };
    }

    return null;
}

function checkFourOfAKind(cards: Card[]): EvaluatedHand | null {
    const counts = getRankCounts(cards);
    const ranks = Object.keys(counts).map(Number).sort((a, b) => b - a);

    for (const rank of ranks) {
        if (counts[rank] === 4) {
            const kicker = cards.find(c => RANK_VALUES[c.rank] !== rank)!;
            return {
                rank: 'Four of a Kind',
                score: HAND_RANK_VALUES['Four of a Kind'],
                tieBreakers: [rank, RANK_VALUES[kicker.rank]]
            };
        }
    }
    return null;
}

function checkFullHouse(cards: Card[]): EvaluatedHand | null {
    const counts = getRankCounts(cards);
    const ranks = Object.keys(counts).map(Number).sort((a, b) => b - a);

    let three: number | null = null;
    let two: number | null = null;

    // Find highest three
    for (const rank of ranks) {
        if (counts[rank] >= 3) {
            three = rank;
            break;
        }
    }

    if (three !== null) {
        for (const rank of ranks) {
            if (rank === three) continue;
            if (counts[rank] >= 2) {
                two = rank;
                break;
            }
        }
    }

    if (three !== null && two !== null) {
        return {
            rank: 'Full House',
            score: HAND_RANK_VALUES['Full House'],
            tieBreakers: [three, two]
        };
    }
    return null;
}

function checkThreeOfAKind(cards: Card[]): EvaluatedHand | null {
    const counts = getRankCounts(cards);
    const ranks = Object.keys(counts).map(Number).sort((a, b) => b - a);

    for (const rank of ranks) {
        if (counts[rank] === 3) {
            const kickers = cards.filter(c => RANK_VALUES[c.rank] !== rank).slice(0, 2).map(c => RANK_VALUES[c.rank]);
            return {
                rank: 'Three of a Kind',
                score: HAND_RANK_VALUES['Three of a Kind'],
                tieBreakers: [rank, ...kickers]
            };
        }
    }
    return null;
}

function checkTwoPair(cards: Card[]): EvaluatedHand | null {
    const counts = getRankCounts(cards);
    const ranks = Object.keys(counts).map(Number).sort((a, b) => b - a);
    const pairs: number[] = [];

    for (const rank of ranks) {
        if (counts[rank] >= 2) {
            pairs.push(rank);
        }
    }

    if (pairs.length >= 2) {
        const topTwo = pairs.slice(0, 2);
        const kicker = cards.find(c => RANK_VALUES[c.rank] !== topTwo[0] && RANK_VALUES[c.rank] !== topTwo[1])!;
        return {
            rank: 'Two Pair',
            score: HAND_RANK_VALUES['Two Pair'],
            tieBreakers: [...topTwo, RANK_VALUES[kicker.rank]]
        };
    }
    return null;
}

function checkPair(cards: Card[]): EvaluatedHand | null {
    const counts = getRankCounts(cards);
    const ranks = Object.keys(counts).map(Number).sort((a, b) => b - a);

    for (const rank of ranks) {
        if (counts[rank] === 2) {
            const kickers = cards.filter(c => RANK_VALUES[c.rank] !== rank).slice(0, 3).map(c => RANK_VALUES[c.rank]);
            return {
                rank: 'Pair',
                score: HAND_RANK_VALUES['Pair'],
                tieBreakers: [rank, ...kickers]
            };
        }
    }
    return null;
}

function getRankCounts(cards: Card[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const card of cards) {
        const val = RANK_VALUES[card.rank];
        counts[val] = (counts[val] || 0) + 1;
    }
    return counts;
}

// Returns > 0 if hand1 wins, < 0 if hand2 wins, 0 if tie
export function compareHands(hand1: EvaluatedHand, hand2: EvaluatedHand): number {
    if (hand1.score !== hand2.score) {
        return hand1.score - hand2.score;
    }

    for (let i = 0; i < hand1.tieBreakers.length; i++) {
        if (hand1.tieBreakers[i] !== hand2.tieBreakers[i]) {
            return hand1.tieBreakers[i] - hand2.tieBreakers[i];
        }
    }

    return 0;
}
