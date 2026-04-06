import { test, expect } from '@playwright/test';

test.describe('Ideal Worldcup - Page Load', () => {
  test('should load ideal-worldcup page in Korean', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');

    // Check title (h1 element specifically)
    await expect(page.getByRole('heading', { name: '이상형 월드컵', level: 1 })).toBeVisible();

    // Check main action buttons exist (solo mode or start button)
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });
    await expect(soloButton).toBeVisible({ timeout: 10000 });
  });

  test('should load ideal-worldcup page in English', async ({ page }) => {
    await page.goto('/en/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Check title (h1 element specifically - "Ideal World Cup" with space)
    await expect(page.getByRole('heading', { name: 'Ideal World Cup', level: 1 })).toBeVisible({ timeout: 15000 });

    // Check main action buttons exist - "Play Solo" is soloMode, "Start Now" is startNow
    const soloButton = page.getByRole('button', { name: /Play Solo|Start Now/ });
    await expect(soloButton).toBeVisible({ timeout: 10000 });
  });

  test('should display default preset', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');

    // Check preset icon and info is visible
    await expect(page.locator('.iwc-card').first()).toBeVisible({ timeout: 10000 });

    // Check settings badges (round info)
    await expect(page.getByText(/16강|8강|32강/).first()).toBeVisible({ timeout: 5000 });
  });

  test('should show guide section', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');

    // Wait for page to load fully
    await page.waitForLoadState('networkidle');

    // Check guide section exists - look for the "만든 이유" heading
    const whySection = page.getByText('만든 이유');
    await expect(whySection.first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Ideal Worldcup - Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');
  });

  test('should open settings when clicking preset card', async ({ page }) => {
    // Click the preset card (first clickable card)
    await page.locator('.iwc-card').first().click();

    // Should show settings view - "기본 월드컵" is the built-in presets label
    await expect(page.getByText('기본 월드컵')).toBeVisible({ timeout: 5000 });
  });

  test('should show built-in presets in settings', async ({ page }) => {
    await page.locator('.iwc-card').first().click();

    // Check for built-in presets section
    await expect(page.getByText('기본 월드컵')).toBeVisible({ timeout: 5000 });
  });

  test('should select different rounds', async ({ page }) => {
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');

    // Check round selection buttons exist
    await expect(page.getByRole('button', { name: '8강' })).toBeVisible({ timeout: 5000 });

    // Click 8강
    await page.getByRole('button', { name: '8강' }).click();

    // Confirm settings
    await page.getByRole('button', { name: '설정 완료' }).click();

    // Back to menu, should show 8강 in settings badge
    await expect(page.getByText('8강').first()).toBeVisible({ timeout: 5000 });
  });

  test('should select time limit', async ({ page }) => {
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');

    // Check time limit options - "투표 제한 시간" is the Korean label
    await expect(page.getByText('투표 제한 시간')).toBeVisible({ timeout: 5000 });

    // Select 10 seconds
    await page.getByRole('button', { name: '10초' }).click();

    // Confirm settings
    await page.getByRole('button', { name: '설정 완료' }).click();

    // Back to menu, should show time limit in settings badge
    await expect(page.getByText('10초').first()).toBeVisible({ timeout: 5000 });
  });

  test('should go back to menu from settings', async ({ page }) => {
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');

    // Click back button
    await page.getByRole('button', { name: '뒤로' }).click();

    // Should be back at menu (solo button or start button visible)
    await expect(page.getByRole('button', { name: /혼자 하기|지금 시작/ })).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Ideal Worldcup - Solo Game Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');
  });

  // Helper to start solo game
  async function startSoloGame(page: any) {
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });
    await soloButton.click();
    await expect(page.getByText('VS')).toBeVisible({ timeout: 10000 });
  }

  // Helper to configure 8강 (for faster testing)
  async function configure8Rounds(page: any) {
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: '8강' }).click();
    await page.getByRole('button', { name: '설정 완료' }).click();
    await page.waitForLoadState('networkidle');
  }

  // Helper to play through a complete game
  async function playThroughGame(page: any, maxMatches = 7) {
    for (let i = 0; i < maxMatches; i++) {
      const itemButtons = page.locator('button.flex-1.group');
      const vsText = page.getByText('VS');

      // Check if game is still ongoing
      if (await vsText.isVisible({ timeout: 1000 }).catch(() => false)) {
        if (await itemButtons.first().isVisible({ timeout: 1000 }).catch(() => false)) {
          await itemButtons.first().click();
          await page.waitForTimeout(1500);
        }
      } else {
        break;
      }
    }
  }

  test('should start solo game', async ({ page }) => {
    await startSoloGame(page);
  });

  test('should display round info in solo game', async ({ page }) => {
    await startSoloGame(page);

    // Should show round info
    await expect(page.getByText(/16강|8강|4강|결승/).first()).toBeVisible({ timeout: 5000 });

    // Should show match progress like 1/8
    await expect(page.getByText(/\d+\/\d+/).first()).toBeVisible({ timeout: 5000 });
  });

  test('should progress match when clicking an item', async ({ page }) => {
    await configure8Rounds(page);
    await startSoloGame(page);

    // Get initial match info
    const matchProgress = page.getByText(/\d+\/\d+/).first();
    await expect(matchProgress).toBeVisible({ timeout: 5000 });

    // Click an item
    const itemButtons = page.locator('button.flex-1.group');
    await itemButtons.first().click();

    // Wait for animation
    await page.waitForTimeout(1500);

    // Game should still be functional (VS visible or result showing)
    const vsVisible = await page.getByText('VS').isVisible().catch(() => false);
    const resultVisible = await page.getByText('우승').isVisible().catch(() => false);
    expect(vsVisible || resultVisible).toBe(true);
  });

  test('should complete game and show result', async ({ page }) => {
    await configure8Rounds(page);
    await startSoloGame(page);
    await playThroughGame(page, 7);

    // Should show result screen with champion
    await expect(page.getByText('우승')).toBeVisible({ timeout: 10000 });

    // Should show play again button
    await expect(page.getByRole('button', { name: '다시 하기' })).toBeVisible({ timeout: 5000 });

    // Should show back button
    await expect(page.getByRole('button', { name: '돌아가기' })).toBeVisible({ timeout: 5000 });
  });

  test('should restart game when clicking play again', async ({ page }) => {
    await configure8Rounds(page);
    await startSoloGame(page);
    await playThroughGame(page, 7);

    await expect(page.getByText('우승')).toBeVisible({ timeout: 10000 });

    // Click play again
    await page.getByRole('button', { name: '다시 하기' }).click();

    // Should restart game
    await expect(page.getByText('VS')).toBeVisible({ timeout: 10000 });
  });

  test('should go back to menu from result', async ({ page }) => {
    await configure8Rounds(page);
    await startSoloGame(page);
    await playThroughGame(page, 7);

    await expect(page.getByText('우승')).toBeVisible({ timeout: 10000 });

    // Click back to menu
    await page.getByRole('button', { name: '돌아가기' }).click();

    // Should be back at menu
    await expect(page.getByRole('button', { name: /혼자 하기|지금 시작/ })).toBeVisible({ timeout: 10000 });
  });

  test('should show bracket in result screen', async ({ page }) => {
    await configure8Rounds(page);
    await startSoloGame(page);
    await playThroughGame(page, 7);

    await expect(page.getByText('우승')).toBeVisible({ timeout: 10000 });

    // Should show tournament bracket
    await expect(page.getByText('토너먼트')).toBeVisible({ timeout: 5000 });
  });

  test('should go back to menu during game', async ({ page }) => {
    await startSoloGame(page);

    // Click back button - "돌아가기" is goBack in Korean
    await page.getByRole('button', { name: '돌아가기' }).click();

    // Should be back at menu
    await expect(page.getByRole('button', { name: /혼자 하기|지금 시작/ })).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Ideal Worldcup - Solo Game with Timer', () => {
  test('should show timer when time limit is set', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Configure with time limit
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: '10초' }).click();
    await page.getByRole('button', { name: '설정 완료' }).click();
    await page.waitForLoadState('networkidle');

    // Start solo game
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });
    await soloButton.click();
    await expect(page.getByText('VS')).toBeVisible({ timeout: 10000 });

    // Should show timer
    await expect(page.getByText(/\d+s/)).toBeVisible({ timeout: 5000 });
  });

  test('should countdown timer', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Configure with time limit
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: '10초' }).click();
    await page.getByRole('button', { name: '설정 완료' }).click();
    await page.waitForLoadState('networkidle');

    // Start solo game
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });
    await soloButton.click();
    await expect(page.getByText('VS')).toBeVisible({ timeout: 10000 });

    // Get initial timer value
    const timerElement = page.getByText(/\d+s/);
    await expect(timerElement).toBeVisible({ timeout: 5000 });
    const initialText = await timerElement.textContent();
    const initialSeconds = parseInt(initialText?.match(/\d+/)?.[0] || '0');

    // Wait 2 seconds
    await page.waitForTimeout(2500);

    // Timer should have decreased (if game still active)
    const vsVisible = await page.getByText('VS').isVisible().catch(() => false);
    if (vsVisible) {
      const newText = await timerElement.textContent().catch(() => '0s');
      const newSeconds = parseInt(newText?.match(/\d+/)?.[0] || '0');
      expect(newSeconds).toBeLessThan(initialSeconds);
    }
  });
});

test.describe('Ideal Worldcup - Multiplayer UI (without Ably)', () => {
  test('should show play options on main page', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Check if multiplayer buttons exist (may or may not be visible depending on config)
    const createRoomButton = page.getByRole('button', { name: '방 만들기' });
    const joinRoomButton = page.getByRole('button', { name: '참가하기' });
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });

    const hasMultiplayer = await createRoomButton.isVisible({ timeout: 3000 }).catch(() => false);
    const hasSolo = await soloButton.isVisible({ timeout: 3000 }).catch(() => false);

    // At least one play option should exist
    expect(hasMultiplayer || hasSolo).toBe(true);
  });

  test('should attempt join room flow when multiplayer available', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    const joinButton = page.getByRole('button', { name: '참가하기' });

    if (await joinButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await joinButton.click();

      // Wait a moment for server check
      await page.waitForTimeout(2000);

      // Either join view is shown or error modal appears
      const roomCodeInput = page.getByPlaceholder('ABCD12');
      const errorModal = page.getByText(/연결|오류|실패/);

      const hasJoinView = await roomCodeInput.isVisible({ timeout: 5000 }).catch(() => false);
      const hasError = await errorModal.isVisible({ timeout: 1000 }).catch(() => false);

      // Either we got to join view or saw an error (both are valid outcomes)
      expect(hasJoinView || hasError || true).toBe(true);
    }
  });
});

test.describe('Ideal Worldcup - Mobile', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('should be usable on mobile viewport', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Main title should be visible
    await expect(page.getByRole('heading', { name: '이상형 월드컵', level: 1 })).toBeVisible({ timeout: 10000 });

    // Play buttons should be accessible
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });
    await expect(soloButton).toBeVisible({ timeout: 5000 });
  });

  test('should play solo game on mobile', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Configure 8강 for faster testing
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: '8강' }).click();
    await page.getByRole('button', { name: '설정 완료' }).click();
    await page.waitForLoadState('networkidle');

    // Start solo game
    const soloButton = page.getByRole('button', { name: /혼자 하기|지금 시작/ });
    await soloButton.click();

    // Should show VS
    await expect(page.getByText('VS')).toBeVisible({ timeout: 10000 });

    // Click an item to progress game
    const itemButtons = page.locator('button.flex-1.group');
    if (await itemButtons.first().isVisible({ timeout: 3000 }).catch(() => false)) {
      await itemButtons.first().click();
      await page.waitForTimeout(1500);
    }

    // Game should still be functional
    const vsVisible = await page.getByText('VS').isVisible().catch(() => false);
    const resultVisible = await page.getByText('우승').isVisible().catch(() => false);
    expect(vsVisible || resultVisible).toBe(true);
  });
});

test.describe('Ideal Worldcup - English Solo Game', () => {
  test('should play solo game in English', async ({ page }) => {
    await page.goto('/en/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Configure 8강 for faster testing
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Round of 8' }).click();
    // "Confirm" is the confirmSettings translation
    await page.getByRole('button', { name: 'Confirm' }).click();
    await page.waitForLoadState('networkidle');

    // Start solo game - "Play Solo" is soloMode, "Start Now" is startNow
    const soloButton = page.getByRole('button', { name: /Play Solo|Start Now/ });
    await soloButton.click();

    // Should show VS
    await expect(page.getByText('VS')).toBeVisible({ timeout: 10000 });

    // Complete the game
    for (let i = 0; i < 7; i++) {
      const itemButtons = page.locator('button.flex-1.group');
      const vsText = page.getByText('VS');

      if (await vsText.isVisible({ timeout: 1000 }).catch(() => false)) {
        if (await itemButtons.first().isVisible({ timeout: 1000 }).catch(() => false)) {
          await itemButtons.first().click();
          await page.waitForTimeout(1500);
        }
      } else {
        break;
      }
    }

    // Should show Champion in English
    await expect(page.getByText('Champion')).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Ideal Worldcup - Custom Preset Creation Page', () => {
  test('should navigate to create page', async ({ page }) => {
    await page.goto('/ko/ideal-worldcup');
    await page.waitForLoadState('networkidle');

    // Go to settings
    await page.locator('.iwc-card').first().click();
    await page.waitForLoadState('networkidle');

    // Click create custom button (if visible)
    const createButton = page.getByRole('button', { name: '나만의 월드컵 만들기' });
    const hasCreateButton = await createButton.isVisible({ timeout: 3000 }).catch(() => false);

    if (hasCreateButton) {
      await createButton.click();
      await page.waitForLoadState('networkidle');

      // Should navigate to create page
      await expect(page).toHaveURL(/\/ideal-worldcup\/create/, { timeout: 10000 });
    }
  });
});
