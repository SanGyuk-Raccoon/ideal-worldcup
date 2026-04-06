'use client';

import type { BracketMatch, RoomState, WorldCupItem } from '../types';

interface StatsProps {
  room: RoomState;
}

interface StatCardProps {
  icon: string;
  title: string;
  value: string;
  description?: string;
}

function StatCard({ icon, title, value, description }: StatCardProps) {
  return (
    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 overflow-hidden">
      <div className="flex items-center gap-3 mb-2">
        <span className="text-2xl shrink-0">{icon}</span>
        <span className="text-sm text-amber-700 truncate">{title}</span>
      </div>
      <p className="text-sm font-bold text-gray-800 line-clamp-2 break-words">{value}</p>
      {description && (
        <p className="text-xs text-amber-600 mt-1 truncate">{description}</p>
      )}
    </div>
  );
}

// Get medal emoji based on rank
function getMedal(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return '';
}

function getLocalizedRoundName(round: number): string {
  if (round === 2) return '결승';
  if (round === 4) return '4강';
  return `${round}강`;
}

export function Stats({ room }: StatsProps) {
  const { bracket, players } = room;

  // Get rank label
  const getRankLabel = (rank: number, eliminatedRound: number | null): string => {
    if (rank === 1) return '우승';
    if (rank === 2) return '준우승';
    if (eliminatedRound) {
      const roundName = getLocalizedRoundName(eliminatedRound);
      return `${roundName} 탈락`;
    }
    return `${rank}위`;
  };

  if (bracket.length === 0) {
    return (
      <div className="text-center py-8 text-amber-600">
        통계가 없습니다
      </div>
    );
  }

  // Find closest match (smallest vote difference)
  const closestMatch = bracket.reduce<BracketMatch | null>((closest, match) => {
    const diff = Math.abs(match.votesA - match.votesB);
    if (!closest || diff < Math.abs(closest.votesA - closest.votesB)) {
      return match;
    }
    return closest;
  }, null);

  // Find first round matches
  const firstRound = room.settings.rounds;
  const firstRoundMatches = bracket.filter(m => m.round === firstRound);

  // Find eliminated (0 votes)
  const eliminated = firstRoundMatches.find(m => m.votesA === 0 || m.votesB === 0);
  const eliminatedItem = eliminated
    ? (eliminated.votesA === 0 ? eliminated.itemA : eliminated.itemB)
    : null;

  // Find landslide victory (biggest vote difference)
  const landslideMatch = bracket.reduce<BracketMatch | null>((biggest, match) => {
    const diff = Math.abs(match.votesA - match.votesB);
    if (!biggest || diff > Math.abs(biggest.votesA - biggest.votesB)) {
      return match;
    }
    return biggest;
  }, null);
  const biggestDiff = landslideMatch ? Math.abs(landslideMatch.votesA - landslideMatch.votesB) : 0;

  // Find the winner
  const finalMatch = bracket.find(m => m.round === 2);
  const winner = finalMatch
    ? (finalMatch.winner === 'A' ? finalMatch.itemA : finalMatch.itemB)
    : null;

  // Calculate item rankings
  const getItemRankings = (): { item: WorldCupItem; rank: number; eliminatedRound: number | null; totalVotes: number }[] => {
    const rankings: { item: WorldCupItem; rank: number; eliminatedRound: number | null; totalVotes: number }[] = [];
    const itemVotes: Map<string, number> = new Map();
    const itemLostRound: Map<string, number> = new Map();

    // Track total votes received and when each item lost
    bracket.forEach(match => {
      // Add votes for each item
      itemVotes.set(match.itemA.id, (itemVotes.get(match.itemA.id) || 0) + match.votesA);
      itemVotes.set(match.itemB.id, (itemVotes.get(match.itemB.id) || 0) + match.votesB);

      // Track when item lost (lower round number = later in tournament)
      const loser = match.winner === 'A' ? match.itemB : match.itemA;
      if (!itemLostRound.has(loser.id)) {
        itemLostRound.set(loser.id, match.round);
      }
    });

    // Winner
    if (winner) {
      rankings.push({
        item: winner,
        rank: 1,
        eliminatedRound: null,
        totalVotes: itemVotes.get(winner.id) || 0,
      });
    }

    // Sort losers by when they lost (lower round = better rank)
    const losers = [...itemLostRound.entries()]
      .sort((a, b) => a[1] - b[1]); // Sort by round ascending (2 is finals, higher is earlier)

    let currentRank = 2;
    losers.forEach(([itemId, round]) => {
      const item = bracket.find(m => m.itemA.id === itemId)?.itemA
        || bracket.find(m => m.itemB.id === itemId)?.itemB;
      if (item) {
        rankings.push({
          item,
          rank: currentRank,
          eliminatedRound: round,
          totalVotes: itemVotes.get(itemId) || 0,
        });
        currentRank++;
      }
    });

    return rankings;
  };

  const itemRankings = getItemRankings();

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
        <span>📊</span> 통계
      </h3>

      <div className="grid grid-cols-2 gap-3">
        {closestMatch && (
          <StatCard
            icon="🔥"
            title="최대 접전"
            value={`${closestMatch.itemA.name} vs ${closestMatch.itemB.name}`}
            description={`${closestMatch.votesA}:${closestMatch.votesB} (${getLocalizedRoundName(closestMatch.round)})`}
          />
        )}

        {landslideMatch && biggestDiff > 0 && (
          <StatCard
            icon="💨"
            title="압도적 승리"
            value={landslideMatch.winner === 'A' ? landslideMatch.itemA.name : landslideMatch.itemB.name}
            description={`${Math.max(landslideMatch.votesA, landslideMatch.votesB)}:${Math.min(landslideMatch.votesA, landslideMatch.votesB)}`}
          />
        )}

        {eliminatedItem && (
          <StatCard
            icon="💀"
            title="광탈"
            value={eliminatedItem.name}
            description="1라운드 0표 탈락"
          />
        )}

        <StatCard
          icon="🎮"
          title="총 경기 수"
          value={`${bracket.length}경기`}
          description={`${Object.keys(players).length}명 참여`}
        />
      </div>

      {/* Item Rankings */}
      <div className="mt-6">
        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2 mb-3">
          <span>🏅</span> 최종 순위
        </h3>
        <div className="space-y-2">
          {itemRankings.slice(0, 8).map(({ item, rank, eliminatedRound, totalVotes }) => (
            <div
              key={item.id}
              className={`flex items-center gap-3 p-3 rounded-xl ${
                rank === 1
                  ? 'bg-gradient-to-r from-yellow-100 to-amber-100 border-2 border-yellow-400'
                  : rank === 2
                  ? 'bg-gradient-to-r from-gray-100 to-slate-100 border border-gray-300'
                  : rank === 3
                  ? 'bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200'
                  : 'bg-amber-50/50 border border-amber-100'
              }`}
            >
              <div className="w-8 text-center font-bold text-amber-800">
                {getMedal(rank) || `${rank}위`}
              </div>
              {item.imageUrl ? (
                <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-contain" />
                </div>
              ) : item.emoji ? (
                <div className="text-2xl">{item.emoji}</div>
              ) : null}
              <div className="flex-1 min-w-0">
                <p className={`font-bold truncate ${rank === 1 ? 'text-amber-900' : 'text-gray-800'}`}>
                  {item.name}
                </p>
                <p className="text-xs text-amber-600">
                  {getRankLabel(rank, eliminatedRound)} · 총 {totalVotes}표
                </p>
              </div>
            </div>
          ))}
          {itemRankings.length > 8 && (
            <p className="text-center text-sm text-amber-500 pt-2">
              +{itemRankings.length - 8}개 더...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
