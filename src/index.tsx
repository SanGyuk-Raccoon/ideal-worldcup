'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { getAllPresets, getPreset, getBuiltInPresets } from './presets';
import type { WorldCupPreset, RoomSettings } from './types';
import { isMultiplayerConfigured, checkServerHealth, getAvailableCapacity, RoomError, type RoomErrorType } from './room-manager';
import { getPresetTheme, getGradientClass } from './utils';
import {
  getCustomPresets,
  deleteCustomPreset,
} from './custom-presets';
import { getUserAblyKey, setUserAblyKey, clearUserAblyKey } from './lib/ably';

const IdealWorldcupRoom = dynamic(() => import('./room'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-16">
      <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
    </div>
  ),
});

const SoloGame = dynamic(() => import('./solo-game'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-16">
      <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
    </div>
  ),
});

type ViewState = 'menu' | 'settings' | 'create-name' | 'join' | 'room' | 'solo';

interface IdealWorldcupProps {
  presetId?: string;
}

export default function IdealWorldcup({ presetId }: IdealWorldcupProps) {
  const [viewState, setViewState] = useState<ViewState>('menu');
  const [isMultiplayerReady, setIsMultiplayerReady] = useState(false);
  const [isCheckingServer, setIsCheckingServer] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showServerError, setShowServerError] = useState(false);
  const [showValidationError, setShowValidationError] = useState(false);
  const [validationErrorMessage, setValidationErrorMessage] = useState('');

  // Ably key state
  const [customAblyKey, setCustomAblyKey] = useState('');
  const [isUsingCustomKey, setIsUsingCustomKey] = useState(false);

  // Room creation state
  const [hostName, setHostName] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<WorldCupPreset | null>(
    presetId ? getPreset(presetId) || null : null
  );
  const [settings, setSettings] = useState<RoomSettings>({
    rounds: 16,
    timeLimit: null,
    maxPlayers: 20,
  });

  // Join room state
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState('');

  // Capacity state
  const [availableCapacity, setAvailableCapacity] = useState<number>(200);
  const [isLoadingCapacity, setIsLoadingCapacity] = useState(false);

  // Custom presets state
  const [customPresets, setCustomPresets] = useState<WorldCupPreset[]>([]);

  const builtInPresets = getBuiltInPresets();
  const presets = getAllPresets();

  useEffect(() => {
    setIsMultiplayerReady(isMultiplayerConfigured());
    setCustomPresets(getCustomPresets());

    // If presetId is provided, preselect it
    if (presetId) {
      const preset = getPreset(presetId);
      if (preset) {
        setSelectedPreset(preset);
      }
    }
  }, [presetId]);

  const router = useRouter();

  const handleDeleteCustomPreset = (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    deleteCustomPreset(id);
    setCustomPresets(getCustomPresets());
    // If the deleted preset was selected, clear selection
    if (selectedPreset?.id === id) {
      setSelectedPreset(null);
    }
  };

  const handleEditCustomPreset = (preset: WorldCupPreset) => {
    router.push(`/ideal-worldcup/create?id=${preset.id}`);
  };

  const handleEnterCreateMode = async () => {
    if (!selectedPreset) {
      setValidationErrorMessage('월드컵을 선택해주세요');
      setShowValidationError(true);
      return;
    }

    setIsCheckingServer(true);
    setServerError(null);
    setIsLoadingCapacity(true);

    try {
      await checkServerHealth();

      // Fetch available capacity
      const capacity = await getAvailableCapacity();
      setAvailableCapacity(capacity);

      // Auto-adjust maxPlayers if current setting exceeds capacity
      if (settings.maxPlayers > capacity) {
        const validOptions = [10, 20, 30, 40, 50].filter(n => n <= capacity);
        if (validOptions.length > 0) {
          setSettings(s => ({ ...s, maxPlayers: validOptions[validOptions.length - 1] as 10 | 20 | 30 | 40 | 50 }));
        }
      }

      setViewState('create-name');
    } catch (err) {
      if (err instanceof RoomError) {
        setServerError('서버 연결에 실패했습니다');
      } else {
        setServerError('알 수 없는 오류가 발생했습니다');
      }
      setShowServerError(true);
    } finally {
      setIsCheckingServer(false);
      setIsLoadingCapacity(false);
    }
  };

  const handleEnterJoinMode = async () => {
    setIsCheckingServer(true);
    setServerError(null);

    try {
      await checkServerHealth();
      setViewState('join');
    } catch (err) {
      if (err instanceof RoomError) {
        setServerError('서버 연결에 실패했습니다');
      } else {
        setServerError('알 수 없는 오류가 발생했습니다');
      }
      setShowServerError(true);
    } finally {
      setIsCheckingServer(false);
    }
  };

  const handleStartCreate = () => {
    if (!hostName.trim()) {
      setValidationErrorMessage('이름을 입력해주세요');
      setShowValidationError(true);
      return;
    }
    setJoinCode(''); // Clear joinCode to ensure isCreating is true
    setViewState('room');
  };

  const handleStartJoin = () => {
    if (!joinCode.trim()) {
      setValidationErrorMessage('방 코드를 입력해주세요');
      setShowValidationError(true);
      return;
    }
    if (!joinName.trim()) {
      setValidationErrorMessage('이름을 입력해주세요');
      setShowValidationError(true);
      return;
    }
    setViewState('room');
  };

  const handleStartSolo = () => {
    if (!selectedPreset) {
      setValidationErrorMessage('월드컵을 선택해주세요');
      setShowValidationError(true);
      return;
    }
    setViewState('solo');
  };

  // Auto-select first preset if none selected
  useEffect(() => {
    if (!selectedPreset && presets.length > 0) {
      setSelectedPreset(presets[0]);
    }
  }, [presets, selectedPreset]);

  // Calculate available rounds based on item count (minimum 8 items guaranteed)
  const getAvailableRounds = (itemCount: number): (8 | 16 | 32)[] => {
    const rounds: (8 | 16 | 32)[] = [8];
    if (itemCount >= 16) rounds.push(16);
    if (itemCount >= 32) rounds.push(32);
    return rounds;
  };

  const itemCount = selectedPreset?.items.length ?? 0;
  const availableRounds = getAvailableRounds(itemCount);
  const maxAvailableRound = availableRounds[availableRounds.length - 1];

  // Auto-adjust rounds when preset changes
  useEffect(() => {
    if (selectedPreset && !availableRounds.includes(settings.rounds)) {
      setSettings((prev) => ({ ...prev, rounds: maxAvailableRound }));
    }
  }, [selectedPreset?.id, itemCount, settings.rounds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Server Error Modal
  const renderServerErrorModal = () => {
    if (!showServerError) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowServerError(false)} />
        <div className="relative w-full max-w-sm animate-pop">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-3xl border border-red-500/30 shadow-2xl overflow-hidden">
            <div className="bg-red-500/10 px-6 py-8 text-center">
              <div className="text-6xl mb-4">🔌</div>
              <h3 className="text-xl font-bold text-white">{serverError}</h3>
              <p className="text-sm text-slate-400 mt-2">잠시 후 다시 시도해주세요</p>
            </div>
            <div className="p-4 space-y-3">
              <button
                onClick={() => {
                  setShowServerError(false);
                  handleEnterCreateMode();
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 text-white font-bold hover:from-yellow-600 hover:to-orange-600 transition-all"
              >
                🔄 다시 시도
              </button>
              <button
                onClick={() => setShowServerError(false)}
                className="w-full py-3 rounded-xl bg-slate-700/50 text-slate-300 font-medium hover:bg-slate-700"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Validation Error Modal
  const renderValidationErrorModal = () => {
    if (!showValidationError) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowValidationError(false)} />
        <div className="relative w-full max-w-sm animate-pop">
          <div className="bg-gradient-to-br from-amber-50 to-orange-100 rounded-3xl border border-orange-300/50 shadow-2xl shadow-orange-500/20 overflow-hidden">
            <div className="bg-orange-500/10 px-6 py-8 text-center">
              <div className="text-6xl mb-4 animate-bounce" style={{ animationDuration: '2s' }}>⚠️</div>
              <h3 className="text-xl font-bold text-amber-900">{validationErrorMessage}</h3>
              <p className="text-sm text-amber-700 mt-2">입력 내용을 확인하고 다시 시도해주세요</p>
            </div>
            <div className="p-4">
              <button
                onClick={() => setShowValidationError(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 text-white font-bold hover:from-orange-600 hover:via-red-600 hover:to-pink-600 transition-all shadow-lg shadow-orange-300/50"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Room view
  if (viewState === 'room') {
    return (
      <IdealWorldcupRoom
        isCreating={!joinCode}
        hostName={hostName}
        joinName={joinName}
        joinCode={joinCode}
        preset={selectedPreset}
        settings={settings}
        onBack={() => setViewState('menu')}
      />
    );
  }

  // Solo game view
  if (viewState === 'solo' && selectedPreset) {
    return (
      <SoloGame
        preset={selectedPreset}
        settings={settings}
        onBack={() => setViewState('menu')}
      />
    );
  }


  // Settings view
  if (viewState === 'settings') {
    return (
      <div className="iwc-container space-y-6">
        <button
          onClick={() => setViewState('menu')}
          className="iwc-btn-ghost"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          뒤로
        </button>

        <div className="iwc-card p-6 text-center">
          <div className="text-5xl mb-2">⚙️</div>
          <h2 className="text-2xl font-black text-amber-900">설정</h2>
        </div>

        {/* Built-in Presets */}
        <div className="iwc-card p-5">
          <label className="block text-sm font-bold text-amber-800 mb-3">기본 월드컵</label>
          <div className="grid grid-cols-2 gap-3">
            {builtInPresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setSelectedPreset(preset)}
                className={`p-4 rounded-xl border-2 transition-all text-center ${
                  selectedPreset?.id === preset.id
                    ? 'border-orange-500 bg-gradient-to-br from-orange-50 to-amber-100 shadow-lg shadow-orange-200/50'
                    : 'border-orange-200/50 bg-gradient-to-br from-white to-amber-50/50 hover:border-orange-300 hover:shadow-md'
                }`}
              >
                <div className={`text-4xl mb-2 ${selectedPreset?.id === preset.id ? 'scale-110' : ''} transition-transform`}>
                  {preset.icon}
                </div>
                <div className={`font-bold text-sm ${selectedPreset?.id === preset.id ? 'text-orange-700' : 'text-amber-800'}`}>
                  {preset.title}
                </div>
                <div className="text-xs text-amber-500 mt-1">{preset.items.length}개</div>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Presets */}
        <div className="iwc-card p-5">
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-bold text-amber-800">내 월드컵</label>
            <button
              onClick={() => router.push('/ideal-worldcup/create')}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs font-bold hover:from-purple-600 hover:to-pink-600 transition-all"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              새로 만들기
            </button>
          </div>

          {customPresets.length > 0 ? (
            <div className="space-y-2">
              {customPresets.map((preset) => (
                <div
                  key={preset.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                    selectedPreset?.id === preset.id
                      ? 'border-purple-500 bg-gradient-to-br from-purple-50 to-pink-50'
                      : 'border-purple-200/50 bg-white hover:border-purple-300'
                  }`}
                  onClick={() => setSelectedPreset(preset)}
                >
                  <div className="text-3xl">{preset.icon}</div>
                  <div className="flex-1 min-w-0">
                    <div className={`font-bold text-sm truncate ${selectedPreset?.id === preset.id ? 'text-purple-700' : 'text-amber-900'}`}>
                      {preset.title}
                    </div>
                    <div className="text-xs text-amber-500">{preset.items.length}개</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleEditCustomPreset(preset); }}
                      className="p-1.5 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteCustomPreset(preset.id); }}
                      className="p-1.5 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-amber-500 text-sm">
              아직 만든 월드컵이 없어요
            </div>
          )}
        </div>

        {/* Game Settings */}
        <div className="iwc-card p-5 space-y-4">
          {/* Ably Key Settings */}
          <div className="pt-2 border-t border-amber-200/50">
            <label className="block text-sm font-bold text-amber-800 mb-2 flex items-center gap-2">
              <span>🔑</span> 멀티플레이어 설정
              <a 
                href="https://ably.com/dashboard" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-[10px] font-normal text-blue-500 hover:underline"
              >
                키 발급받기
              </a>
            </label>
            <div className="space-y-2">
              <div className="relative">
                <input
                  type="password"
                  value={customAblyKey}
                  onChange={(e) => setCustomAblyKey(e.target.value)}
                  placeholder="Ably API Key를 입력하세요"
                  className="iwc-input w-full text-xs pr-20"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                  {isUsingCustomKey ? (
                    <button
                      onClick={handleClearAblyKey}
                      className="px-2 py-1 rounded-lg bg-red-100 text-red-600 text-[10px] font-bold hover:bg-red-200"
                    >
                      삭제
                    </button>
                  ) : (
                    <button
                      onClick={handleSaveAblyKey}
                      className="px-2 py-1 rounded-lg bg-blue-100 text-blue-600 text-[10px] font-bold hover:bg-blue-200"
                    >
                      저장
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-amber-600 leading-tight">
                * 개별 Ably API 키를 등록하면 더 안정적으로 많은 인원과 즐길 수 있습니다. 키는 브라우저에만 저장됩니다.
              </p>
            </div>
          </div>

          {/* Rounds */}
          <div>
            <label className="block text-sm font-bold text-amber-800 mb-2">
              라운드
              {selectedPreset && (
                <span className="font-normal text-amber-500 ml-2">
                  ({selectedPreset.items.length}개 아이템)
                </span>
              )}
            </label>
            <div className="flex gap-2">
              {([8, 16, 32] as const).map((round) => {
                const isAvailable = availableRounds.includes(round);
                return (
                  <button
                    key={round}
                    onClick={() => isAvailable && setSettings({ ...settings, rounds: round })}
                    disabled={!isAvailable}
                    className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all ${
                      settings.rounds === round
                        ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-md'
                        : isAvailable
                        ? 'bg-amber-100/80 text-amber-700 hover:bg-amber-200/80'
                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {round}강
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time limit */}
          <div>
            <label className="block text-sm font-bold text-amber-800 mb-2">투표 제한 시간</label>
            <div className="flex gap-2">
              {([null, 10, 20, 30] as const).map((time) => (
                <button
                  key={time ?? 'none'}
                  onClick={() => setSettings({ ...settings, timeLimit: time })}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all ${
                    settings.timeLimit === time
                      ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md'
                      : 'bg-amber-100/80 text-amber-700 hover:bg-amber-200/80'
                  }`}
                >
                  {time ? `${time}초` : '없음'}
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Confirm Button */}
        <button
          onClick={() => setViewState('menu')}
          disabled={!selectedPreset}
          className="iwc-btn-primary w-full text-xl"
        >
          ✓ 설정 완료
        </button>
      </div>
    );
  }

  // Join view
  if (viewState === 'join') {
    return (
      <div className="iwc-container space-y-6">
        {renderServerErrorModal()}
        {renderValidationErrorModal()}

        <button
          onClick={() => setViewState('menu')}
          className="iwc-btn-ghost"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          뒤로
        </button>

        <div className="iwc-card p-6 text-center relative overflow-hidden">
          <div className="absolute top-2 left-4 text-xl animate-bounce" style={{ animationDuration: '2s' }}>🌟</div>
          <div className="text-6xl mb-2 iwc-fire">🚪</div>
          <h2 className="text-2xl font-black text-amber-900">방 참여하기</h2>
        </div>

        <div className="iwc-card p-6 space-y-4">
          <div>
            <label className="block text-sm font-bold text-amber-800 mb-2">방 코드</label>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ABCD12"
              maxLength={6}
              className="iwc-input w-full text-center text-3xl font-mono tracking-[0.3em] uppercase"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-amber-800 mb-2">이름</label>
            <input
              type="text"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="이름을 입력하세요"
              className="iwc-input w-full"
            />
          </div>
        </div>

        <button onClick={handleStartJoin} className="iwc-btn-primary w-full text-xl">
          🎮 참여하기
        </button>
      </div>
    );
  }

  // Create room - just name input
  if (viewState === 'create-name') {
    return (
      <div className="iwc-container space-y-6">
        {renderServerErrorModal()}
        {renderValidationErrorModal()}

        <button
          onClick={() => setViewState('menu')}
          className="iwc-btn-ghost"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          뒤로
        </button>

        {/* Selected preset info */}
        <div className="iwc-card p-6 text-center">
          <div className="text-5xl mb-2">{selectedPreset?.icon}</div>
          <h2 className="text-xl font-black text-amber-900">{selectedPreset?.title}</h2>
          {selectedPreset?.description && (
            <p className="text-sm text-amber-600 mt-1">{selectedPreset.description}</p>
          )}
          <div className="flex items-center justify-center gap-2 mt-2 text-sm text-amber-600">
            <span className="px-2 py-1 rounded-lg bg-orange-100">{settings.rounds}강</span>
            <span className="px-2 py-1 rounded-lg bg-amber-100">
              {settings.timeLimit ? `${settings.timeLimit}초` : '없음'}
            </span>
          </div>
        </div>

        {/* Host name */}
        <div className="iwc-card p-6 space-y-4">
          <div>
            <label className="block text-sm font-bold text-amber-800 mb-2">이름</label>
            <input
              type="text"
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              placeholder="이름을 입력하세요"
              className="iwc-input w-full text-center text-lg"
              autoFocus
            />
          </div>

          {/* Max players */}
          <div>
            <label className="block text-sm font-bold text-amber-800 mb-2">
              최대 인원
              {availableCapacity < 50 && (
                <span className="ml-2 text-xs font-normal text-amber-600">
                  (남은 자리: {availableCapacity}명)
                </span>
              )}
            </label>
            <div className="flex gap-2">
              {([10, 20, 30, 40, 50] as const).map((count) => {
                const isDisabled = count > availableCapacity;
                return (
                  <button
                    key={count}
                    onClick={() => !isDisabled && setSettings({ ...settings, maxPlayers: count })}
                    disabled={isDisabled}
                    className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all ${
                      isDisabled
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : settings.maxPlayers === count
                          ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-md'
                          : 'bg-amber-100/80 text-amber-700 hover:bg-amber-200/80'
                    }`}
                  >
                    {count}명
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          onClick={handleStartCreate}
          disabled={!hostName.trim()}
          className="iwc-btn-primary w-full text-xl"
        >
          🚀 방 만들기
        </button>
      </div>
    );
  }

  // Menu view
  const theme = getPresetTheme(selectedPreset?.theme);
  const gradientClass = getGradientClass(theme);

  return (
    <div className="iwc-container space-y-6">
      {renderServerErrorModal()}
      {renderValidationErrorModal()}

      {/* Header */}
      <div className="text-center py-4">
        <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-500 via-orange-500 to-red-500">
          이상형 월드컵
        </h1>
        <p className="text-amber-600 text-sm mt-1">친구들과 함께 투표해서 우승자를 결정하세요!</p>
      </div>

      {/* Selected Preset Hero */}
      <button
        onClick={() => setViewState('settings')}
        className="w-full iwc-card p-6 text-center relative overflow-hidden group hover:shadow-lg transition-all"
      >
        {/* Background decoration */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-2 left-4 text-3xl">{selectedPreset?.icon}</div>
          <div className="absolute bottom-2 right-4 text-3xl">{selectedPreset?.icon}</div>
        </div>

        <div className="relative">
          <div className="text-6xl mb-3 group-hover:scale-110 transition-transform">
            {selectedPreset?.icon || '🎯'}
          </div>
          <h2 className="text-xl font-black text-amber-900 mb-1">
            {selectedPreset ? selectedPreset.title : '월드컵 선택'}
          </h2>
          {selectedPreset?.description && (
            <p className="text-sm text-amber-600 mb-2">{selectedPreset.description}</p>
          )}

          {/* Settings badges */}
          <div className="flex items-center justify-center gap-2 text-sm">
            <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-medium">
              {settings.rounds}강
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">
              {settings.timeLimit ? `⏱️ ${settings.timeLimit}초` : `⏱️ 없음`}
            </span>
          </div>

          {/* Settings hint */}
          <div className="mt-3 text-xs text-amber-500 flex items-center justify-center gap-1">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            탭하여 변경
          </div>
        </div>
      </button>

      {/* Action Buttons */}
      {isMultiplayerReady ? (
        <div className="space-y-3">
          {/* Multiplayer buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleEnterCreateMode}
              disabled={isCheckingServer || !selectedPreset}
              className={`group relative p-4 rounded-2xl bg-gradient-to-br ${gradientClass} transition-all duration-300 text-center hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-orange-300/40 overflow-hidden`}
            >
              {isCheckingServer ? (
                <div className="w-8 h-8 mx-auto mb-2 border-3 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <div className="text-3xl mb-1">👥</div>
              )}
              <div className="font-bold text-white text-sm">방 만들기</div>
            </button>

            <button
              onClick={handleEnterJoinMode}
              disabled={isCheckingServer}
              className="group relative p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-100 border-2 border-orange-200 hover:border-orange-400 transition-all duration-300 text-center hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 shadow-md"
            >
              {isCheckingServer ? (
                <div className="w-8 h-8 mx-auto mb-2 border-3 border-orange-300 border-t-orange-500 rounded-full animate-spin" />
              ) : (
                <div className="text-3xl mb-1">🚪</div>
              )}
              <div className="font-bold text-amber-900 text-sm">방 참여하기</div>
            </button>
          </div>

          {/* Solo button */}
          <button
            onClick={handleStartSolo}
            disabled={!selectedPreset}
            className="w-full p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 hover:border-amber-400 transition-all text-center disabled:opacity-50"
          >
            <div className="flex items-center justify-center gap-3">
              <span className="text-2xl">🎮</span>
              <span className="font-bold text-amber-800">혼자 하기</span>
            </div>
          </button>
        </div>
      ) : (
        <button
          onClick={handleStartSolo}
          disabled={!selectedPreset}
          className="iwc-btn-primary w-full text-xl"
        >
          🎮 바로 시작하기
        </button>
      )}

      {/* Guide Section */}
      <section className="mt-8 bg-white/70 backdrop-blur-sm rounded-3xl border border-orange-200/50 shadow-lg p-6 space-y-6">
        {/* Why */}
        <div>
          <h2 className="text-lg font-bold text-amber-900 flex items-center gap-2 mb-2">
            <span>💭</span> 만든 이유
          </h2>
          <p className="text-amber-800 leading-relaxed">단체에서 커스텀 이상형 월드컵을 만들고, 다 같이 함께 하고 싶었는데 적당한 무료 플랫폼이 없어서 직접 만들었어요!</p>
        </div>

        {/* Features */}
        <div>
          <h3 className="text-lg font-bold text-amber-900 flex items-center gap-2 mb-3">
            <span>✨</span> 주요 기능
          </h3>
          <ul className="space-y-2 text-amber-800">
            <li>🎨 커스텀 월드컵 - 음식, 영화, 여행지... 뭐든 내 마음대로!</li>
            <li>👥 멀티플레이어 - 친구들과 실시간 동시 투표</li>
          </ul>
        </div>

        {/* How to use */}
        <div>
          <h3 className="text-lg font-bold text-amber-900 flex items-center gap-2 mb-3">
            <span>🎮</span> 사용 방법
          </h3>
          <div className="space-y-3">
            <div className="bg-orange-50 rounded-xl p-3">
              <p className="text-orange-600 font-medium mb-1">🎯 혼자 하기</p>
              <p className="text-amber-700 text-sm">빠르게 나만의 월드컵! 프리셋 선택하고 바로 시작.</p>
            </div>
            <div className="bg-red-50 rounded-xl p-3">
              <p className="text-red-500 font-medium mb-1">👥 함께 하기 (추천!)</p>
              <p className="text-amber-700 text-sm">방 만들고 코드 공유. 친구들이 접속하면 다 같이 실시간 투표!</p>
            </div>
            <div className="bg-pink-50 rounded-xl p-3">
              <p className="text-pink-500 font-medium mb-1">🎨 커스텀 월드컵</p>
              <p className="text-amber-700 text-sm">설정에서 &apos;새로 만들기&apos;로 나만의 주제 월드컵을 만들어보세요.</p>
            </div>
          </div>
        </div>

        {/* Tip */}
        <div className="bg-amber-100/80 border border-amber-300/50 rounded-xl p-4">
          <p className="text-amber-700 font-medium mb-1">💡 팁</p>
          <p className="text-amber-600 text-sm">라운드 수는 아이템 개수에 따라 선택할 수 있어요. 32강 하려면 32개 이상 아이템 필요!</p>
        </div>
      </section>
    </div>
  );
}
