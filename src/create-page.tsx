'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { WorldCupPreset, WorldCupItem } from './types';
import {
  createEmptyItem,
  validatePreset,
  saveCustomPreset,
  createEmptyPreset,
  getCustomPresetById,
} from './custom-presets';

// Common emoji options for quick selection
const EMOJI_OPTIONS = [
  '🎯', '🏆', '⭐', '💎', '🎮', '🎬', '🎵', '📚',
  '🍔', '🍕', '🍜', '☕', '🏀', '⚽', '🎸', '🎨',
  '💖', '🔥', '✨', '🌟', '👑', '🎪', '🎭', '🎲',
];

// Validation error key to Korean message map
const validationMessages: Record<string, string> = {
  titleRequired: '제목을 입력해주세요',
  iconRequired: '아이콘을 선택해주세요',
  minItemsRequired: '최소 8개 아이템이 필요합니다',
  itemNameRequired: '모든 아이템에 이름을 입력해주세요',
};

export default function IdealWorldcupCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const editId = searchParams.get('id');
  const isEditing = !!editId;

  const [preset, setPreset] = useState<WorldCupPreset | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [items, setItems] = useState<WorldCupItem[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showValidationError, setShowValidationError] = useState(false);
  const [validationErrorKey, setValidationErrorKey] = useState('');
  const [previewItem, setPreviewItem] = useState<WorldCupItem | null>(null);

  // Load preset on mount
  useEffect(() => {
    if (editId) {
      // Edit existing preset
      const existingPreset = getCustomPresetById(editId);
      if (existingPreset) {
        setPreset(existingPreset);
        setTitle(existingPreset.title);
        setDescription(existingPreset.description);
        setIcon(existingPreset.icon);
        setItems(existingPreset.items.length > 0 ? existingPreset.items : Array(8).fill(null).map(() => createEmptyItem()));
      } else {
        // Preset not found, create new
        const newPreset = createEmptyPreset();
        setPreset(newPreset);
        setItems(Array(8).fill(null).map(() => createEmptyItem()));
      }
    } else {
      // Create new preset
      const newPreset = createEmptyPreset();
      setPreset(newPreset);
      setItems(Array(8).fill(null).map(() => createEmptyItem()));
    }
  }, [editId]);

  const handleAddItem = () => {
    setItems([...items, createEmptyItem()]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 8) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleUpdateItem = (index: number, field: keyof WorldCupItem, value: string) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const handleSave = () => {
    if (!preset) return;

    const updatedPreset: WorldCupPreset = {
      ...preset,
      title: title.trim(),
      description: description.trim(),
      icon,
      items: items.map((item) => ({
        id: item.id,
        name: item.name.trim(),
        imageUrl: item.imageUrl?.trim() || undefined,
      })),
    };

    const validation = validatePreset(updatedPreset);
    if (!validation.valid) {
      setValidationErrorKey(validation.error || 'unknown');
      setShowValidationError(true);
      return;
    }

    saveCustomPreset(updatedPreset);
    router.push('/ideal-worldcup');
  };

  // Don't render until preset is loaded
  if (!preset) {
    return (
      <div className="iwc-container flex items-center justify-center min-h-[300px]">
        <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="iwc-container space-y-6">
      {/* Validation Error Modal */}
      {showValidationError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowValidationError(false)} />
          <div className="relative w-full max-w-sm animate-pop">
            <div className="bg-gradient-to-br from-amber-50 to-orange-100 rounded-3xl border border-orange-300/50 shadow-2xl overflow-hidden">
              <div className="bg-orange-500/10 px-6 py-8 text-center">
                <div className="text-6xl mb-4">⚠️</div>
                <h3 className="text-xl font-bold text-amber-900">{validationMessages[validationErrorKey] || '알 수 없는 오류가 발생했습니다'}</h3>
              </div>
              <div className="p-4">
                <button
                  onClick={() => setShowValidationError(false)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 text-white font-bold"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Item Preview Modal - Same size as actual game */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4" onClick={() => setPreviewItem(null)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

          {/* Close button */}
          <button
            onClick={() => setPreviewItem(null)}
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white/80 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Item container - matches actual game size */}
          <div className="relative animate-pop">
            <div className="relative rounded-2xl overflow-hidden shadow-xl ring-4 ring-orange-500">
              {previewItem.imageUrl ? (
                <div className="aspect-square w-[min(85vw,70vh)] landscape:w-[min(44vw,75vh)] relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewItem.imageUrl}
                    alt={previewItem.name}
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="aspect-square w-[min(85vw,70vh)] landscape:w-[min(44vw,75vh)] relative flex items-center justify-center bg-gradient-to-br from-amber-100 via-orange-50 to-yellow-100">
                  <div className="text-[8vw] landscape:text-[5vw] font-black text-amber-900/80 text-center px-4 break-words max-w-full">
                    {previewItem.name || '(이름 없음)'}
                  </div>
                </div>
              )}
            </div>

            {/* Item name below */}
            <div className="mt-3 text-center">
              <p className="text-xl font-bold text-white drop-shadow-lg">{previewItem.name || '(이름 없음)'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/tools/ideal-worldcup" className="iwc-btn-ghost">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          뒤로
        </Link>
      </div>

      {/* Hero Section */}
      <div className="iwc-card p-6 text-center">
        <div className="text-6xl mb-2">{icon || '🎯'}</div>
        <h1 className="text-2xl font-black text-amber-900">
          {isEditing ? '편집' : '나만의 월드컵 만들기'}
        </h1>
        {!isEditing && <p className="text-amber-600 mt-2">음식, 영화, 여행지 등 원하는 주제로 나만의 이상형 월드컵을 만들어보세요!</p>}
      </div>

      {/* Guide Section - Only show for new presets */}
      {!isEditing && (
        <section className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl border border-purple-200/50 p-5 space-y-4">
          <h2 className="text-lg font-bold text-purple-900 flex items-center gap-2">
            <span>💡</span> 만들기 가이드
          </h2>

          <div className="space-y-3 text-sm">
            <div className="bg-white/70 rounded-xl p-3">
              <p className="font-medium text-purple-800 mb-1">🎯 주제 정하기</p>
              <p className="text-purple-700">월드컵 제목과 설명을 입력하세요. 예: &apos;최고의 라면&apos;, &apos;가고 싶은 여행지&apos;</p>
            </div>

            <div className="bg-white/70 rounded-xl p-3">
              <p className="font-medium text-purple-800 mb-1">🖼️ 이미지 vs 이모지</p>
              <p className="text-purple-700">이미지 URL을 입력하면 사진이 표시되고, 없으면 이모지가 표시됩니다. 이모지만으로도 충분해요!</p>
            </div>

            <div className="bg-white/70 rounded-xl p-3">
              <p className="font-medium text-purple-800 mb-1">👀 미리보기 활용</p>
              <p className="text-purple-700">각 아이템 옆의 눈 아이콘을 눌러 실제 게임에서 어떻게 보이는지 확인하세요.</p>
            </div>
          </div>
        </section>
      )}

      {/* Title & Icon */}
      <div className="iwc-card p-6 space-y-4 relative z-20">
        <div>
          <label className="block text-sm font-bold text-amber-800 mb-2">월드컵 제목</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 최고의 동물"
            className="iwc-input w-full"
            maxLength={20}
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-amber-800 mb-2">설명 (선택)</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="예: 가장 좋아하는 동물을 골라보세요"
            className="iwc-input w-full"
            maxLength={50}
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-amber-800 mb-2">아이콘</label>
          <div className="relative">
            <button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="w-full py-3 px-4 rounded-xl border-2 border-orange-200 bg-white text-3xl hover:border-orange-400 transition-colors"
            >
              {icon || '🎯'}
            </button>
            {showEmojiPicker && (
              <div className="absolute top-full left-0 right-0 mt-2 p-3 bg-white rounded-xl border-2 border-orange-200 shadow-xl z-30">
                <div className="grid grid-cols-8 gap-2">
                  {EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => {
                        setIcon(emoji);
                        setShowEmojiPicker(false);
                      }}
                      className={`text-2xl p-2 rounded-lg hover:bg-orange-100 transition-colors ${
                        icon === emoji ? 'bg-orange-200' : ''
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-orange-100">
                  <input
                    type="text"
                    placeholder="직접 입력"
                    className="iwc-input w-full text-center text-2xl"
                    maxLength={2}
                    onChange={(e) => {
                      if (e.target.value) {
                        setIcon(e.target.value);
                      }
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="iwc-card p-6">
        <div className="flex items-center justify-between mb-4">
          <label className="text-sm font-bold text-amber-800">
            아이템 ({items.length})
          </label>
          <span className="text-xs text-amber-600">최소 8개</span>
        </div>

        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
          {items.map((item, index) => (
            <div
              key={item.id}
              className="flex items-start gap-2 p-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-100"
            >
              <span className="text-sm font-bold text-amber-600 pt-2 w-6">{index + 1}</span>

              <div className="flex-1 space-y-2">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => handleUpdateItem(index, 'name', e.target.value)}
                  placeholder="이름"
                  className="iwc-input w-full text-sm"
                  maxLength={20}
                />
                <input
                  type="url"
                  value={item.imageUrl || ''}
                  onChange={(e) => handleUpdateItem(index, 'imageUrl', e.target.value)}
                  placeholder="이미지 URL (선택)"
                  className="iwc-input w-full text-sm"
                />
              </div>

              <div className="flex flex-col gap-1 shrink-0">
                <button
                  onClick={() => setPreviewItem(item)}
                  className="p-2 text-purple-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                  title="미리보기"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
                {items.length > 8 && (
                  <button
                    onClick={() => handleRemoveItem(index)}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleAddItem}
          className="w-full mt-4 py-3 rounded-xl border-2 border-dashed border-orange-300 text-orange-600 font-bold hover:border-orange-500 hover:bg-orange-50 transition-colors"
        >
          + 아이템 추가
        </button>
      </div>

      {/* Actions */}
      <div className="space-y-3">
        <button onClick={handleSave} className="iwc-btn-primary w-full text-xl">
          💾 저장하기
        </button>
        <Link href="/" className="iwc-btn-secondary w-full block text-center">
          취소
        </Link>
      </div>

      {/* Additional Info - Only show for new presets */}
      {!isEditing && (
        <section className="bg-amber-50/50 rounded-2xl border border-amber-200/50 p-5">
          <h3 className="font-bold text-amber-900 mb-3">자주 묻는 질문</h3>
          <div className="space-y-3 text-sm text-amber-800">
            <div>
              <p className="font-medium">Q. 만든 월드컵은 어디에 저장되나요?</p>
              <p className="text-amber-700 mt-1">브라우저의 로컬 저장소에 저장됩니다. 다른 기기에서는 보이지 않아요.</p>
            </div>
            <div>
              <p className="font-medium">Q. 아이템은 몇 개까지 추가할 수 있나요?</p>
              <p className="text-amber-700 mt-1">최소 8개부터 원하는 만큼 추가할 수 있어요. 32강을 하려면 32개 이상 필요합니다.</p>
            </div>
            <div>
              <p className="font-medium">Q. 이미지 URL은 어디서 가져오나요?</p>
              <p className="text-amber-700 mt-1">구글 이미지 검색 후 &apos;이미지 주소 복사&apos;를 하거나, 직접 업로드한 이미지의 URL을 사용하세요.</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
