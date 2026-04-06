'use client';

import { useState, useEffect, useCallback } from 'react';
import type { WorldCupPreset, RoomSettings, RoomState, CurrentMatch, WorldCupItem } from './types';
import {
  createRoom,
  joinRoom,
  subscribeToRoom,
  subscribeToMatchResult,
  subscribeToDelete,
  startGame,
  vote,
  resetGame,
  leaveRoom,
  deleteRoom,
  updateSettings,
  RoomError,
} from './room-manager';
import { Versus, Stats, Bracket } from './components';
import { getRoundName } from './utils';

interface IdealWorldcupRoomProps {
  isCreating: boolean;
  hostName: string;
  joinName: string;
  joinCode: string;
  preset: WorldCupPreset | null;
  settings: RoomSettings;
  onBack: () => void;
}

type ViewState = 'connecting' | 'lobby' | 'playing' | 'result';
type ResultTab = 'bracket' | 'stats';

const ERROR_MESSAGES: Record<string, string> = {
  CONNECTION_FAILED: '서버 연결에 실패했습니다',
  CONNECTION_TIMEOUT: '연결 시간이 초과되었습니다',
  JOIN_TIMEOUT: '방 참여 시간이 초과되었습니다',
  ROOM_NOT_FOUND: '방을 찾을 수 없습니다',
  ROOM_FULL: '방이 가득 찼습니다',
  ROOM_EXPIRED: '방이 만료되었습니다',
  NAME_TAKEN: '이미 사용 중인 이름입니다',
  GAME_STARTED: '게임이 이미 시작되었습니다',
  SERVER_ERROR: '서버 오류가 발생했습니다',
  UNKNOWN: '알 수 없는 오류가 발생했습니다',
};

export default function IdealWorldcupRoom({
  isCreating,
  hostName,
  joinName,
  joinCode,
  preset,
  settings,
  onBack,
}: IdealWorldcupRoomProps) {
  const [viewState, setViewState] = useState<ViewState>('connecting');
  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Match result display
  const [showMatchResult, setShowMatchResult] = useState(false);
  const [lastMatchResult, setLastMatchResult] = useState<{ match: CurrentMatch; winner: 'A' | 'B' } | null>(null);

  // Result tab
  const [resultTab, setResultTab] = useState<ResultTab>('bracket');

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

  // Delete confirmation modal
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Room deleted by host notification (for participants)
  const [showRoomDeletedNotice, setShowRoomDeletedNotice] = useState(false);

  // Connect to room on mount
  useEffect(() => {
    let mounted = true;

    const connect = async () => {
      try {
        let result;
        if (isCreating && preset) {
          result = await createRoom(hostName, preset, settings);
        } else {
          result = await joinRoom(joinCode, joinName);
        }
        if (mounted) {
          setRoom(result.room);
          setPlayerId(result.odingId);
          setViewState(result.room.status === 'playing' ? 'playing' : 'lobby');
        }
      } catch (err) {
        if (mounted) {
          if (err instanceof RoomError) {
            setError(ERROR_MESSAGES[err.type] || err.message);
          } else {
            setError('알 수 없는 오류가 발생했습니다');
          }
        }
      }
    };

    connect();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to room updates
  useEffect(() => {
    if (!room) return;

    const unsubRoom = subscribeToRoom((updatedRoom) => {
      if (updatedRoom) {
        setRoom(updatedRoom);

        if (updatedRoom.status === 'playing' && viewState !== 'playing') {
          setViewState('playing');
        } else if (updatedRoom.status === 'finished' && viewState !== 'result') {
          setViewState('result');
        } else if (updatedRoom.status === 'waiting' && (viewState === 'result' || viewState === 'playing')) {
          setViewState('lobby');
        }
      }
      // Note: null case is now handled by subscribeToDelete
    });

    const unsubMatch = subscribeToMatchResult((match, winner) => {
      setLastMatchResult({ match, winner });
      setShowMatchResult(true);
      setTimeout(() => setShowMatchResult(false), 2000);
    });

    // Subscribe to room deletion - show notice to participants
    const unsubDelete = subscribeToDelete(() => {
      // Check if current user is not the host (host initiated deletion)
      if (room?.hostId !== playerId) {
        setShowRoomDeletedNotice(true);
      } else {
        // Host deleted the room, just go back
        onBack();
      }
    });

    return () => {
      unsubRoom();
      unsubMatch();
      unsubDelete();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.code, room?.hostId, playerId, viewState, onBack]);

  // Timer effect
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!room?.currentMatch?.deadline) {
      setTimeRemaining(null);
      return;
    }

    const deadline = room.currentMatch.deadline;
    const updateTimer = () => {
      const remaining = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setTimeRemaining(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [room?.currentMatch?.deadline]);

  const handleStartGame = () => {
    if (!playerId) return;
    startGame(playerId);
  };

  const handleVote = (choice: 'A' | 'B') => {
    if (!playerId) return;
    vote(playerId, choice);
  };

  const handleResetGame = () => {
    if (!playerId) return;
    resetGame(playerId);
  };

  const handleLeaveRoom = () => {
    if (!playerId) return;
    leaveRoom(playerId);
    onBack();
  };

  const handleDeleteRoom = () => {
    setShowDeleteConfirm(true);
  };

  const confirmDeleteRoom = async () => {
    if (!playerId) return;
    await deleteRoom(playerId);
    // onBack() will be called via subscribeToRoom receiving null
  };

  const copyRoomCode = () => {
    if (room?.code) {
      navigator.clipboard.writeText(room.code);
    }
  };

  const isHost = room?.hostId === playerId;
  const players = room?.players ? Object.values(room.players) : [];
  const votes = room?.currentMatch?.votes || [];
  const myVote = votes.find((v) => v.odingId === playerId)?.choice || null;

  // Room deleted by host notification
  if (showRoomDeletedNotice) {
    return (
      <div className="iwc-container">
        <div className="iwc-card p-8 text-center border-orange-300 bg-gradient-to-br from-amber-50 to-orange-50">
          <div className="text-7xl mb-4 animate-bounce">👋</div>
          <h2 className="text-2xl font-bold text-amber-800 mb-3">방이 종료되었습니다</h2>
          <p className="text-amber-600 mb-6">호스트가 방을 삭제했습니다.</p>
          <button onClick={onBack} className="iwc-btn-primary">
            돌아가기
          </button>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="iwc-container">
        <div className="iwc-card p-8 text-center border-red-300 bg-gradient-to-br from-red-50 to-orange-50">
          <div className="text-6xl mb-4">😢</div>
          <h2 className="text-xl font-bold text-red-700 mb-2">오류가 발생했습니다</h2>
          <p className="text-red-600/80 mb-6">{error}</p>
          <button onClick={onBack} className="iwc-btn-secondary">
            돌아가기
          </button>
        </div>
      </div>
    );
  }

  // Connecting state
  if (viewState === 'connecting') {
    return (
      <div className="iwc-container flex flex-col items-center justify-center min-h-[300px]">
        <div className="w-16 h-16 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin mb-4" />
        <p className="text-slate-400">연결 중...</p>
      </div>
    );
  }

  // Result screen
  if (viewState === 'result' && room) {
    const finalMatch = room.bracket.find((m) => m.round === 2);
    const winner = finalMatch ? (finalMatch.winner === 'A' ? finalMatch.itemA : finalMatch.itemB) : null;

    return (
      <div className="iwc-container space-y-6">
        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
            <div className="relative w-full max-w-sm animate-pop">
              <div className="bg-gradient-to-br from-amber-50 to-orange-100 rounded-3xl border border-orange-300/50 shadow-2xl overflow-hidden">
                <div className="px-6 py-8 text-center">
                  <div className="text-6xl mb-4">🗑️</div>
                  <h3 className="text-xl font-bold text-amber-900 mb-2">방 삭제</h3>
                  <p className="text-amber-700 text-sm">정말 방을 삭제하시겠습니까?</p>
                </div>
                <div className="p-4 space-y-2 bg-orange-100/50">
                  <button
                    onClick={confirmDeleteRoom}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-red-500 to-red-600 text-white font-bold hover:from-red-600 hover:to-red-700 transition-all"
                  >
                    방 삭제
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="w-full py-3 rounded-xl bg-white text-amber-700 font-bold border border-orange-200 hover:bg-orange-50 transition-all"
                  >
                    취소
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Winner announcement */}
        <div className="text-center py-8">
          {winner?.imageUrl ? (
            <div className="w-32 h-32 mx-auto mb-4 rounded-2xl overflow-hidden shadow-xl ring-4 ring-yellow-400 animate-bounce-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={winner.imageUrl} alt={winner.name} className="w-full h-full object-contain" />
            </div>
          ) : winner?.emoji ? (
            <div className="text-8xl mb-4 animate-bounce-in">{winner.emoji}</div>
          ) : (
            <div className="text-8xl mb-4 animate-bounce-in">🏆</div>
          )}
          <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400">
            {winner && winner.name}
          </h2>
          <p className="text-amber-600 mt-2">우승</p>
        </div>

        {/* Tab buttons */}
        <div className="flex gap-2">
          <button
            onClick={() => setResultTab('bracket')}
            className={`flex-1 py-3 rounded-xl font-bold transition-all ${
              resultTab === 'bracket'
                ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white'
                : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
            }`}
          >
            🏆 토너먼트
          </button>
          <button
            onClick={() => setResultTab('stats')}
            className={`flex-1 py-3 rounded-xl font-bold transition-all ${
              resultTab === 'stats'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white'
                : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
            }`}
          >
            📊 통계
          </button>
        </div>

        {/* Tab content */}
        <div className="iwc-card p-4">
          {resultTab === 'bracket' ? (
            <Bracket bracket={room.bracket} rounds={room.settings.rounds} />
          ) : (
            <Stats room={room} />
          )}
        </div>

        {/* Actions */}
        {isHost ? (
          <div className="space-y-3">
            <button onClick={handleResetGame} className="iwc-btn-primary w-full">
              🔄 다시 하기
            </button>
            <button onClick={handleDeleteRoom} className="iwc-btn-secondary w-full text-red-400">
              🗑️ 방 삭제
            </button>
          </div>
        ) : (
          <button
            onClick={handleLeaveRoom}
            className="w-full py-3 rounded-xl border-2 border-amber-200 text-amber-600 hover:bg-amber-50 hover:border-amber-300 transition-all flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            나가기
          </button>
        )}
      </div>
    );
  }

  // Playing screen
  if (viewState === 'playing' && room?.currentMatch) {
    const matchesInRound = room.settings.rounds / 2;
    // Determine if we should show winner animation (when match result is shown)
    const displayWinner = showMatchResult && lastMatchResult ? lastMatchResult.winner : null;

    return (
      <div className="iwc-container space-y-6">
        <Versus
          presetTitle={room.preset.title}
          presetIcon={room.preset.icon}
          round={room.currentMatch.round}
          matchIndex={room.currentMatch.matchIndex}
          totalMatches={matchesInRound}
          itemA={room.currentMatch.itemA}
          itemB={room.currentMatch.itemB}
          votes={room.currentMatch.votes}
          totalPlayers={players.length}
          timeRemaining={timeRemaining}
          timeLimit={room.settings.timeLimit}
          myVote={myVote}
          onVote={handleVote}
          onCancel={isHost && !displayWinner ? handleResetGame : undefined}
          winner={displayWinner}
        />
      </div>
    );
  }

  // Lobby screen
  if (viewState === 'lobby' && room) {
    return (
      <div className="iwc-container space-y-6">
        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
            <div className="relative w-full max-w-sm animate-pop">
              <div className="bg-gradient-to-br from-amber-50 to-orange-100 rounded-3xl border border-orange-300/50 shadow-2xl overflow-hidden">
                <div className="px-6 py-8 text-center">
                  <div className="text-6xl mb-4">🗑️</div>
                  <h3 className="text-xl font-bold text-amber-900 mb-2">방 삭제</h3>
                  <p className="text-amber-700 text-sm">정말 방을 삭제하시겠습니까?</p>
                </div>
                <div className="p-4 space-y-2 bg-orange-100/50">
                  <button
                    onClick={confirmDeleteRoom}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-red-500 to-red-600 text-white font-bold hover:from-red-600 hover:to-red-700 transition-all"
                  >
                    방 삭제
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="w-full py-3 rounded-xl bg-white text-amber-700 font-bold border border-orange-200 hover:bg-orange-50 transition-all"
                  >
                    취소
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Worldcup Hero - Prominent display */}
        <div className="iwc-card p-6 text-center relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-2 left-4 text-4xl">{room.preset.icon}</div>
            <div className="absolute bottom-2 right-4 text-4xl">{room.preset.icon}</div>
          </div>

          <div className="relative">
            <div className="text-7xl mb-3 animate-bounce" style={{ animationDuration: '2s' }}>
              {room.preset.icon}
            </div>
            <h2 className="text-2xl font-black text-amber-900 mb-1">{room.preset.title}</h2>
            {room.preset.description && (
              <p className="text-sm text-amber-600 mb-2">{room.preset.description}</p>
            )}
            <div className="flex items-center justify-center gap-3 text-sm">
              <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-medium">
                {room.settings.rounds}강
              </span>
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">
                {room.settings.timeLimit ? `⏱️ ${room.settings.timeLimit}초` : `⏱️ 없음`}
              </span>
            </div>
          </div>
        </div>

        {/* Room Code - Easy to share */}
        <div className="iwc-card p-4">
          <div className="text-center">
            <p className="text-sm text-amber-600 mb-2">방 코드</p>
            <button
              onClick={copyRoomCode}
              className="group inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-r from-orange-100 to-amber-100 border-2 border-orange-200 hover:border-orange-400 transition-all"
            >
              <span className="font-mono text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-red-500 tracking-widest">
                {room.code}
              </span>
              <svg className="w-6 h-6 text-orange-400 group-hover:text-orange-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
            <p className="text-xs text-amber-500 mt-2">탭하여 복사</p>
          </div>
        </div>

        {/* Players list */}
        <div className="iwc-card p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-amber-800 flex items-center gap-2">
              참가자
              <span className="px-2 py-0.5 text-sm rounded-lg bg-orange-100 text-orange-600 font-medium">
                {players.length}
              </span>
            </h3>
            <div className="flex items-center gap-2 text-sm text-green-600">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              대기 중
            </div>
          </div>

          <div className="space-y-2">
            {players.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
                  p.id === playerId
                    ? 'bg-gradient-to-r from-orange-100 to-amber-100 border border-orange-300'
                    : 'bg-amber-50/80'
                }`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-md shrink-0 ${
                  p.isHost
                    ? 'bg-gradient-to-br from-yellow-400 to-orange-500'
                    : 'bg-gradient-to-br from-amber-300 to-orange-400'
                }`}>
                  {p.isHost ? '👑' : '😊'}
                </div>
                <span className="font-bold text-amber-900 flex-1 truncate">
                  {p.name}
                  {p.id === playerId && (
                    <span className="text-amber-500 text-sm font-normal ml-2">(나)</span>
                  )}
                </span>
                {p.isHost && (
                  <span className="text-xs px-2 py-1 rounded-lg bg-orange-200 text-orange-700 font-medium shrink-0">HOST</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Host controls */}
        {isHost ? (
          <div className="space-y-3">
            <button
              onClick={handleStartGame}
              disabled={players.length < 1}
              className="iwc-btn-primary w-full text-xl"
            >
              🚀 게임 시작
            </button>
            <button onClick={handleDeleteRoom} className="w-full py-3 rounded-xl text-red-500 hover:bg-red-50 transition-colors text-sm">
              방 삭제
            </button>
          </div>
        ) : (
          <div className="text-center space-y-4">
            <p className="text-amber-600 text-sm">호스트가 게임을 시작할 때까지 기다려주세요</p>
            <button
              onClick={handleLeaveRoom}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-200 text-amber-500 hover:text-amber-700 hover:bg-amber-50 hover:border-amber-300 transition-all text-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              나가기
            </button>
          </div>
        )}
      </div>
    );
  }

  return null;
}
