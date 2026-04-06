'use client';

import type { BracketMatch, WorldCupItem } from '../types';

interface BracketProps {
  bracket: BracketMatch[];
  rounds: number;
}

function getLocalizedRoundName(round: number): string {
  if (round === 2) return '결승';
  if (round === 4) return '4강';
  return `${round}강`;
}

export function Bracket({ bracket, rounds }: BracketProps) {
  // Group matches by round
  const matchesByRound: Record<number, BracketMatch[]> = {};

  // Initialize rounds
  for (let r = rounds; r >= 2; r = r / 2) {
    matchesByRound[r] = [];
  }

  // Populate matches
  bracket.forEach(match => {
    if (matchesByRound[match.round]) {
      matchesByRound[match.round].push(match);
    }
  });

  // Sort rounds from lowest (final) to highest (first round) - finals at top
  const sortedRounds = Object.keys(matchesByRound)
    .map(Number)
    .sort((a, b) => a - b);

  if (bracket.length === 0) {
    return (
      <div className="text-center py-8 text-amber-500">
        아직 진행된 경기가 없습니다
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-bold text-amber-900 flex items-center gap-2">
        <span className="iwc-crown">🏆</span> 토너먼트
      </h3>

      <div className="space-y-4">
        {sortedRounds.map(round => {
          const matches = matchesByRound[round];
          if (matches.length === 0) return null;

          return (
            <div key={round}>
              <h4 className="text-sm font-bold text-amber-600 mb-2 flex items-center gap-1">
                <span>⚔️</span> {getLocalizedRoundName(round)}
              </h4>
              <div className="space-y-2">
                {matches.map((match, idx) => (
                  <div
                    key={`${round}-${idx}`}
                    className="flex items-center gap-2 p-3 rounded-xl bg-gradient-to-r from-amber-50/80 to-orange-50/80 border border-orange-200/50 overflow-hidden"
                  >
                    {/* Item A */}
                    <div className={`flex-1 min-w-0 flex items-center gap-2 p-2 rounded-lg transition-all overflow-hidden ${
                      match.winner === 'A'
                        ? 'bg-gradient-to-r from-orange-100 to-amber-100 border-2 border-orange-400 shadow-md shadow-orange-200/50'
                        : 'bg-white/80 border border-orange-100'
                    }`}>
                      {match.itemA.imageUrl ? (
                        <div className="w-8 h-8 rounded overflow-hidden shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={match.itemA.imageUrl} alt={match.itemA.name} className="w-full h-full object-contain" />
                        </div>
                      ) : match.itemA.emoji ? (
                        <span className="text-xl shrink-0">{match.itemA.emoji}</span>
                      ) : null}
                      <span className={`font-medium truncate ${
                        match.winner === 'A' ? 'text-orange-800 font-bold' : 'text-amber-600'
                      }`}>
                        {match.itemA.name}
                      </span>
                      {match.winner === 'A' && <span className="ml-auto shrink-0 text-orange-500">🔥</span>}
                    </div>

                    <span className="text-orange-400 text-xs font-bold shrink-0">VS</span>

                    {/* Item B */}
                    <div className={`flex-1 min-w-0 flex items-center gap-2 p-2 rounded-lg transition-all overflow-hidden ${
                      match.winner === 'B'
                        ? 'bg-gradient-to-r from-orange-100 to-amber-100 border-2 border-orange-400 shadow-md shadow-orange-200/50'
                        : 'bg-white/80 border border-orange-100'
                    }`}>
                      {match.itemB.imageUrl ? (
                        <div className="w-8 h-8 rounded overflow-hidden shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={match.itemB.imageUrl} alt={match.itemB.name} className="w-full h-full object-contain" />
                        </div>
                      ) : match.itemB.emoji ? (
                        <span className="text-xl shrink-0">{match.itemB.emoji}</span>
                      ) : null}
                      <span className={`font-medium truncate ${
                        match.winner === 'B' ? 'text-orange-800 font-bold' : 'text-amber-600'
                      }`}>
                        {match.itemB.name}
                      </span>
                      {match.winner === 'B' && <span className="ml-auto shrink-0 text-orange-500">🔥</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
