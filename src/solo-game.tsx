'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type { WorldCupPreset, WorldCupItem, RoomSettings, BracketMatch } from './types';
import { Versus, Bracket } from './components';
import { shuffleArray } from './utils';

interface SoloGameProps {
  preset: WorldCupPreset;
  settings: RoomSettings;
  onBack: () => void;
}

type GameState = 'playing' | 'result';

interface SoloMatch {
  round: number;
  matchIndex: number;
  itemA: WorldCupItem;
  itemB: WorldCupItem;
}

export default function SoloGame({ preset, settings, onBack }: SoloGameProps) {
  const [gameState, setGameState] = useState<GameState>('playing');
  const [bracket, setBracket] = useState<BracketMatch[]>([]);

  // Initialize shuffled items
  const shuffledItems = useMemo(() => {
    const items = shuffleArray([...preset.items]).slice(0, settings.rounds);
    return items;
  }, [preset.items, settings.rounds]);

  // Current round state (use number type since round decreases: 32 -> 16 -> 8 -> 4 -> 2)
  const [currentRound, setCurrentRound] = useState<number>(settings.rounds);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [roundWinners, setRoundWinners] = useState<WorldCupItem[]>([]);
  const [currentItems, setCurrentItems] = useState<WorldCupItem[]>(shuffledItems);

  // Show match result animation
  const [matchWinner, setMatchWinner] = useState<'A' | 'B' | null>(null);

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number | null>(settings.timeLimit);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutTriggeredRef = useRef<boolean>(false);

  const currentMatch: SoloMatch | null = useMemo(() => {
    if (gameState !== 'playing') return null;

    const itemAIndex = currentMatchIndex * 2;
    const itemBIndex = currentMatchIndex * 2 + 1;

    if (itemAIndex >= currentItems.length) return null;

    return {
      round: currentRound,
      matchIndex: currentMatchIndex,
      itemA: currentItems[itemAIndex],
      itemB: currentItems[itemBIndex],
    };
  }, [gameState, currentRound, currentMatchIndex, currentItems]);

  const totalMatchesInRound = currentRound / 2;

  const handleVote = useCallback((choice: 'A' | 'B') => {
    if (!currentMatch || matchWinner) return;

    const winner = choice === 'A' ? currentMatch.itemA : currentMatch.itemB;

    // Record in bracket
    const bracketMatch: BracketMatch = {
      round: currentRound,
      matchIndex: currentMatchIndex,
      itemA: currentMatch.itemA,
      itemB: currentMatch.itemB,
      winner: choice,
      votesA: choice === 'A' ? 1 : 0,
      votesB: choice === 'B' ? 1 : 0,
    };
    setBracket(prev => [...prev, bracketMatch]);

    // Show result animation
    setMatchWinner(choice);

    setTimeout(() => {
      setMatchWinner(null);

      const newWinners = [...roundWinners, winner];

      // Check if round is complete
      if (currentMatchIndex + 1 >= totalMatchesInRound) {
        // Round complete
        if (currentRound === 2) {
          // Game finished - winner is determined
          setGameState('result');
        } else {
          // Next round
          const nextRound = currentRound / 2;
          setCurrentRound(nextRound);
          setCurrentMatchIndex(0);
          setCurrentItems(newWinners);
          setRoundWinners([]);
        }
      } else {
        // Next match in same round
        setRoundWinners(newWinners);
        setCurrentMatchIndex(prev => prev + 1);
      }
    }, 1200);
  }, [currentMatch, currentRound, currentMatchIndex, roundWinners, totalMatchesInRound, matchWinner]);

  // Timer countdown effect
  useEffect(() => {
    // Clear existing timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // Reset timeout flag for new match
    timeoutTriggeredRef.current = false;

    // Don't start timer if no time limit, not playing, or winner is being shown
    if (!settings.timeLimit || gameState !== 'playing' || matchWinner) {
      return;
    }

    // Reset timer for new match
    setTimeRemaining(settings.timeLimit);

    // Start countdown
    timerRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev === null || prev <= 1) {
          // Time's up
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [settings.timeLimit, gameState, currentMatchIndex, currentRound, matchWinner]);

  // Handle timeout - auto-select random choice
  useEffect(() => {
    if (timeRemaining === 0 && !matchWinner && currentMatch && !timeoutTriggeredRef.current) {
      timeoutTriggeredRef.current = true;
      const randomChoice = Math.random() < 0.5 ? 'A' : 'B';
      handleVote(randomChoice);
    }
  }, [timeRemaining, matchWinner, currentMatch, handleVote]);

  const handlePlayAgain = () => {
    // Reset game
    const newShuffled = shuffleArray([...preset.items]).slice(0, settings.rounds);
    setCurrentRound(settings.rounds);
    setCurrentMatchIndex(0);
    setRoundWinners([]);
    setCurrentItems(newShuffled);
    setBracket([]);
    setTimeRemaining(settings.timeLimit);
    timeoutTriggeredRef.current = false;
    setGameState('playing');
  };

  // Result screen
  if (gameState === 'result') {
    const finalMatch = bracket.find(m => m.round === 2);
    const winner = finalMatch ? (finalMatch.winner === 'A' ? finalMatch.itemA : finalMatch.itemB) : null;

    return (
      <div className="iwc-container space-y-6">
        {/* Confetti effect */}
        <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={i}
              className="absolute text-2xl"
              style={{
                left: `${Math.random() * 100}%`,
                top: '-10%',
                animation: `iwc-float-particle ${3 + Math.random() * 2}s linear infinite`,
                animationDelay: `${Math.random() * 2}s`,
              }}
            >
              {['🎉', '🎊', '✨', '⭐', '🌟', '💫'][Math.floor(Math.random() * 6)]}
            </div>
          ))}
        </div>

        {/* Winner announcement */}
        <div className="iwc-winner-card relative overflow-hidden">
          {/* Animated glow behind */}
          <div className="absolute inset-0 bg-gradient-to-br from-yellow-300/20 via-orange-300/20 to-red-300/20 animate-pulse" />

          {/* Sparkles */}
          <div className="absolute top-2 left-4 text-3xl animate-bounce" style={{ animationDuration: '1s' }}>✨</div>
          <div className="absolute top-4 right-6 text-2xl animate-bounce" style={{ animationDuration: '1.5s', animationDelay: '0.3s' }}>🌟</div>
          <div className="absolute bottom-4 left-8 text-2xl animate-bounce" style={{ animationDuration: '1.2s', animationDelay: '0.6s' }}>⭐</div>
          <div className="absolute bottom-2 right-4 text-3xl animate-bounce" style={{ animationDuration: '1.3s', animationDelay: '0.9s' }}>✨</div>

          <div className="relative">
            <div className="text-3xl mb-2 iwc-crown">👑</div>
            {winner?.imageUrl ? (
              <div className="w-40 h-40 mx-auto mb-4 rounded-2xl overflow-hidden shadow-xl ring-4 ring-yellow-400 animate-bounce" style={{ animationDuration: '2s' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={winner.imageUrl} alt={winner.name} className="w-full h-full object-contain" />
              </div>
            ) : winner?.emoji ? (
              <div className="text-9xl mb-4 animate-bounce iwc-fire" style={{ animationDuration: '2s' }}>
                {winner.emoji}
              </div>
            ) : (
              <div className="text-6xl mb-4 animate-bounce iwc-fire font-black text-amber-900/80" style={{ animationDuration: '2s' }}>
                🏆
              </div>
            )}
            <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-500 via-orange-500 to-red-500 iwc-sparkle">
              {winner && winner.name}
            </h2>
            <p className="text-orange-700 mt-3 font-bold text-xl">🏆 우승 🏆</p>
          </div>
        </div>

        {/* Bracket */}
        <div className="iwc-card p-4">
          <Bracket bracket={bracket} rounds={settings.rounds} />
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <button onClick={handlePlayAgain} className="iwc-btn-primary w-full text-xl">
            🔄 다시 하기
          </button>
          <button onClick={onBack} className="iwc-btn-secondary w-full">
            👋 돌아가기
          </button>
        </div>
      </div>
    );
  }

  // Playing screen
  return (
    <div className="iwc-container space-y-6">
      {/* Back button */}
      {!matchWinner && (
        <button
          onClick={onBack}
          className="iwc-btn-ghost"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          돌아가기
        </button>
      )}

      {currentMatch && (
        <Versus
          presetTitle={preset.title}
          presetIcon={preset.icon}
          round={currentMatch.round}
          matchIndex={currentMatch.matchIndex}
          totalMatches={totalMatchesInRound}
          itemA={currentMatch.itemA}
          itemB={currentMatch.itemB}
          votes={[]}
          totalPlayers={1}
          timeRemaining={timeRemaining}
          timeLimit={settings.timeLimit}
          myVote={null}
          onVote={handleVote}
          winner={matchWinner}
        />
      )}
    </div>
  );
}
