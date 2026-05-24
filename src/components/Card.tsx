import React from 'react';
import type { Card as CardType } from '../logic/types';
import './Card.css';

interface CardProps {
    card: CardType | null; // null for face down
    hidden?: boolean;
}

export const Card: React.FC<CardProps> = ({ card, hidden }) => {
    if (hidden || !card) {
        return <div className="card back"></div>;
    }

    const isRed = card.suit === 'hearts' || card.suit === 'diamonds';

    const suitSymbol = {
        hearts: '♥',
        diamonds: '♦',
        clubs: '♣',
        spades: '♠'
    }[card.suit];

    return (
        <div className={`card ${card.suit} ${isRed ? 'red' : 'black'}`}>
            <div className="card-top-left">
                <div className="rank">{card.rank}</div>
            </div>
            <div className="card-center">
                {suitSymbol}
            </div>
            <div className="card-bottom-right">
                <div className="rank">{card.rank}</div>
            </div>
        </div>
    );
};
