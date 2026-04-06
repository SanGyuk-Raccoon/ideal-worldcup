'use client';

import type { WorldCupItem, Vote } from '../types';

interface VersusProps {
  presetTitle: string;
  presetIcon: string;
  round: number;
  matchIndex: number;
  totalMatches: number;
  itemA: WorldCupItem;
  itemB: WorldCupItem;
  votes: Vote[];
  totalPlayers: number;
  timeRemaining: number | null;
  timeLimit: number | null; // Total time limit in seconds
  myVote: 'A' | 'B' | null;
  onVote: (choice: 'A' | 'B') => void;
  onCancel?: () => void;
  winner?: 'A' | 'B' | null;
}

function ItemCard({
  item,
  itemName,
  side,
  isSelected,
  onClick,
  isWinner,
  isLoser,
  selectedText,
}: {
  item: WorldCupItem;
  itemName: string;
  side: 'A' | 'B';
  isSelected: boolean;
  onClick: () => void;
  isWinner?: boolean;
  isLoser?: boolean;
  selectedText: string;
}) {
  const isLeft = side === 'A';
  const selectedRing = isLeft
    ? 'ring-4 ring-orange-500'
    : 'ring-4 ring-pink-500';
  const hoverRing = isLeft
    ? 'hover:ring-2 hover:ring-orange-400'
    : 'hover:ring-2 hover:ring-pink-400';

  // Animation classes for win/lose
  const getAnimationClass = () => {
    if (isWinner) {
      // Winner moves to center
      return isLeft
        ? 'animate-[winnerMoveRight_0.6s_ease-out_forwards] landscape:animate-[winnerMoveRightLandscape_0.6s_ease-out_forwards]'
        : 'animate-[winnerMoveLeft_0.6s_ease-out_forwards] landscape:animate-[winnerMoveLeftLandscape_0.6s_ease-out_forwards]';
    }
    if (isLoser) {
      return 'animate-[loserFadeOut_0.4s_ease-out_forwards]';
    }
    return '';
  };

  return (
    <button
      onClick={onClick}
      disabled={isWinner || isLoser}
      className={`flex-1 group flex flex-col items-center transition-all duration-300 ${
        isSelected ? 'scale-[1.02]' : 'hover:scale-[1.01]'
      } ${getAnimationClass()}`}
    >
      {/* Image/Emoji area - Responsive 1:1 size, with space for ads */}
      <div className={`relative rounded-2xl overflow-hidden shadow-xl ${
        isSelected || isWinner ? selectedRing : hoverRing
      } ${isWinner ? 'ring-4 ring-yellow-400' : ''}`}>
        {item.imageUrl ? (
          <div className="aspect-square w-[min(80vw,33vh)] landscape:w-[min(42vw,65vh)] relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageUrl}
              alt={itemName}
              className="absolute inset-0 w-full h-full object-contain"
            />
          </div>
        ) : (
          <div className={`aspect-square w-[min(80vw,33vh)] landscape:w-[min(42vw,65vh)] relative flex items-center justify-center ${
            isLeft
              ? 'bg-gradient-to-br from-amber-100 via-orange-50 to-yellow-100'
              : 'bg-gradient-to-br from-pink-100 via-rose-50 to-red-100'
          }`}>
            {item.emoji ? (
              <div className="text-[22vw] landscape:text-[14vw] group-hover:scale-110 transition-transform duration-300 drop-shadow-lg">
                {item.emoji}
              </div>
            ) : (
              <div className={`text-[7vw] landscape:text-[4vw] font-black text-center px-4 break-words max-w-full group-hover:scale-105 transition-transform duration-300 ${
                isLeft ? 'text-amber-900/80' : 'text-pink-900/80'
              }`}>
                {itemName}
              </div>
            )}
          </div>
        )}

        {/* Selection indicator */}
        {isSelected && !isWinner && (
          <div className="absolute top-2 right-2">
            <div className={`px-2 py-1 rounded-full text-white text-xs font-bold shadow-lg animate-bounce ${
              isLeft ? 'bg-gradient-to-r from-orange-500 to-red-500' : 'bg-gradient-to-r from-pink-500 to-red-500'
            }`}>
              🔥 {selectedText}
            </div>
          </div>
        )}

        {/* Shimmer effect on hover */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
        </div>
      </div>

      {/* Item name - below image */}
      <div className={`mt-3 px-3 py-2 rounded-xl ${
        isSelected || isWinner
          ? isLeft ? 'bg-orange-100' : 'bg-pink-100'
          : 'bg-gray-50'
      } ${isWinner ? 'bg-gradient-to-r from-yellow-100 to-orange-100' : ''}`}>
        <p className={`text-lg sm:text-xl font-bold text-center truncate ${
          isSelected || isWinner
            ? isLeft ? 'text-orange-700' : 'text-pink-700'
            : 'text-gray-800'
        } ${isWinner ? 'text-amber-900' : ''}`}>
          {itemName}
        </p>
      </div>
    </button>
  );
}

function getLocalizedRoundName(r: number): string {
  if (r === 2) return '결승';
  if (r === 4) return '4강';
  return `${r}강`;
}

export function Versus({
  presetTitle,
  presetIcon,
  round,
  matchIndex,
  totalMatches,
  itemA,
  itemB,
  votes,
  totalPlayers,
  timeRemaining,
  timeLimit,
  myVote,
  onVote,
  onCancel,
  winner,
}: VersusProps) {
  const votedCount = votes.length;

  return (
    <div className="space-y-3">
      {/* Preset Title */}
      <div className={`flex items-center justify-center gap-2 transition-opacity duration-300 ${winner ? 'opacity-0' : ''}`}>
        <h2 className="text-lg font-bold text-amber-900">
          {presetIcon} {presetTitle}
        </h2>
        {onCancel && !winner && (
          <button
            onClick={onCancel}
            className="p-1.5 rounded-full text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            title="중단"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Round Info */}
      <div className={`text-center transition-opacity duration-300 ${winner ? 'opacity-0' : ''}`}>
        <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-gradient-to-r from-amber-50 to-orange-50 shadow-lg shadow-orange-200/30 border border-orange-200/50">
          <span className="text-base font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-500 via-red-500 to-pink-500">
            {getLocalizedRoundName(round)}
          </span>
          <span className="text-orange-300">|</span>
          <span className="text-amber-600 text-sm font-medium">
            {matchIndex + 1}/{totalMatches}
          </span>
        </div>
      </div>

      {/* VS Battle - Vertical on portrait, Horizontal on landscape */}
      <div className="flex flex-col landscape:flex-row items-center justify-center gap-2 relative">
        {/* Item A */}
        <ItemCard
          item={itemA}
          itemName={itemA.name}
          side="A"
          isSelected={myVote === 'A'}
          onClick={() => onVote('A')}
          isWinner={winner === 'A'}
          isLoser={winner === 'B'}
          selectedText="선택!"
        />

        {/* VS Badge - Floating in center, hide on winner */}
        <div className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 transition-opacity duration-300 ${winner ? 'opacity-0' : ''}`}>
          <div className="iwc-vs-badge">
            <span className="text-xl font-black text-white drop-shadow-lg">VS</span>
          </div>
        </div>

        {/* Item B */}
        <ItemCard
          item={itemB}
          itemName={itemB.name}
          side="B"
          isSelected={myVote === 'B'}
          onClick={() => onVote('B')}
          isWinner={winner === 'B'}
          isLoser={winner === 'A'}
          selectedText="선택!"
        />
      </div>

      {/* Vote status */}
      {totalPlayers > 1 && !winner && (
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-50 to-orange-50 shadow-lg shadow-orange-200/30 border border-orange-200/50">
            <div className="flex -space-x-1">
              {Array.from({ length: Math.min(votedCount, 5) }).map((_, i) => (
                <div
                  key={i}
                  className="w-6 h-6 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 border-2 border-white flex items-center justify-center text-xs text-white shadow-md"
                >
                  ✓
                </div>
              ))}
            </div>
            <span className="text-amber-700 text-sm font-medium">
              {votedCount}/{totalPlayers}명 투표 완료
            </span>
          </div>
        </div>
      )}

      {/* Timer Bar - Fixed at bottom */}
      {timeLimit !== null && timeRemaining !== null && !winner && (
        <div className="fixed bottom-0 left-0 right-0 z-50">
          {/* Timer text */}
          <div className="flex justify-center mb-1">
            <span className={`text-sm font-bold px-3 py-1 rounded-t-lg ${
              timeRemaining <= 5
                ? 'bg-red-500 text-white animate-pulse'
                : timeRemaining <= 10
                  ? 'bg-orange-500 text-white'
                  : 'bg-amber-100 text-amber-800'
            }`}>
              ⏱️ {timeRemaining}s
            </span>
          </div>
          {/* Progress bar container */}
          <div className="h-2 bg-gray-200 relative overflow-hidden">
            {/* Animated gradient bar */}
            <div
              className={`absolute top-0 left-0 h-full transition-all duration-1000 ease-linear ${
                timeRemaining <= 5
                  ? 'bg-gradient-to-r from-red-500 via-red-400 to-red-600 animate-pulse'
                  : timeRemaining <= 10
                    ? 'bg-gradient-to-r from-orange-500 via-yellow-400 to-orange-500'
                    : 'bg-gradient-to-r from-green-500 via-emerald-400 to-green-500'
              }`}
              style={{
                width: `${(timeRemaining / timeLimit) * 100}%`,
              }}
            />
            {/* Shimmer effect */}
            <div
              className="absolute top-0 left-0 h-full w-20 pointer-events-none"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)',
                animation: 'iwc-shimmer 1.5s infinite',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
