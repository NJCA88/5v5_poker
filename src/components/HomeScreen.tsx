import React from 'react';
import './HomeScreen.css';

interface HomeScreenProps {
    onSelectMode: (mode: 'single' | 'multi') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onSelectMode }) => {
    return (
        <div className="home-screen">
            <div className="title-container">
                <h1 className="main-title">5v5 NLHE</h1>
                <p className="subtitle">Heads Up Poker</p>
            </div>

            <div className="mode-selection">
                <button
                    className="mode-btn single-player"
                    onClick={() => onSelectMode('single')}
                >
                    <div className="btn-content">
                        <span className="btn-title">1 Player</span>
                        <span className="btn-desc">vs CPU</span>
                    </div>
                </button>

                <button
                    className="mode-btn multi-player"
                    onClick={() => onSelectMode('multi')}
                >
                    <div className="btn-content">
                        <span className="btn-title">2 Player</span>
                        <span className="btn-desc">Online Multiplayer</span>
                    </div>
                </button>
            </div>
        </div>
    );
};
