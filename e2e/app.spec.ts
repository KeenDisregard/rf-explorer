import { test, expect } from '@playwright/test';

test.describe('RF Explorer Application', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
    });

    test('homepage loads with hero section', async ({ page }) => {
        // Check title
        await expect(page).toHaveTitle(/RF Explorer/);

        // Hero section visible
        await expect(page.locator('#hero')).toBeVisible();
        await expect(page.locator('.hero-title')).toContainText('RF');
        await expect(page.locator('.hero-title')).toContainText('Explorer');
    });

    test('antenna section loads and displays pattern', async ({ page }) => {
        // Scroll to antenna section or click button
        await page.locator('#btn-antenna').click();

        // Antenna section should be visible
        await expect(page.locator('#antenna-section')).toBeVisible();

        // Antenna canvas should exist
        const antennaCanvas = page.locator('#antenna-canvas');
        await expect(antennaCanvas).toBeVisible();
    });

    test('antenna type buttons change selection', async ({ page }) => {
        await page.locator('#btn-antenna').click();
        await page.waitForSelector('#antenna-section', { state: 'visible' });

        // Wait for buttons to be interactive
        const yagiBtn = page.locator('.antenna-btn[data-type="yagi"]');
        await yagiBtn.waitFor({ state: 'visible' });
        await yagiBtn.click();
        await expect(yagiBtn).toHaveClass(/active/, { timeout: 10000 });

        // Check info panel updates
        await expect(page.locator('#antenna-name')).toContainText(/Yagi/, { timeout: 10000 });
    });

    test('frequency section loads with controls', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        await expect(page.locator('#frequency-section')).toBeVisible();
        await expect(page.locator('#frequency-canvas')).toBeVisible();
    });

    test('frequency band buttons change selection', async ({ page }) => {
        await page.locator('#btn-frequency').click();
        await page.waitForSelector('#frequency-section', { state: 'visible' });

        // Wait for buttons to be interactive
        const freq5GHzBtn = page.locator('.freq-btn[data-freq="5000"]');
        await freq5GHzBtn.waitFor({ state: 'visible' });
        await freq5GHzBtn.click();
        await expect(freq5GHzBtn).toHaveClass(/active/, { timeout: 10000 });

        // Check that frequency name updates
        await expect(page.locator('#freq-name')).toContainText(/5 GHz/, { timeout: 10000 });
    });

    test('environment toggles work', async ({ page }) => {
        await page.locator('#btn-frequency').click();
        await page.waitForSelector('#frequency-section', { state: 'visible' });

        // Verify toggle is in DOM
        const treesCheckbox = page.locator('#toggle-trees');
        await treesCheckbox.waitFor({ state: 'attached' });

        // Use JavaScript to toggle (more reliable for custom styled checkboxes)
        await expect(treesCheckbox).not.toBeChecked();
        await treesCheckbox.evaluate((el: HTMLInputElement) => el.click());
        await expect(treesCheckbox).toBeChecked({ timeout: 5000 });
    });

    test('play/pause button works', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        const playBtn = page.locator('#btn-play');
        await expect(playBtn).toBeVisible();

        // Click to pause
        await playBtn.click();
        const playIcon = page.locator('#play-icon');
        await expect(playIcon).toContainText('▶');

        // Click to resume
        await playBtn.click();
        await expect(playIcon).toContainText('⏸');
    });

    test('compare all button works', async ({ page }) => {
        await page.locator('#btn-frequency').click();
        const compareBtn = page.locator('#btn-compare');
        await expect(compareBtn).toBeVisible();

        await compareBtn.click();
        await expect(compareBtn).toHaveClass(/active/);
        await expect(compareBtn).toContainText('Single View');
    });

    test('3D antenna view loads with WebGL canvas', async ({ page }) => {
        await page.locator('#btn-antenna').click();
        const view3DBtn = page.locator('#btn-antenna-view-3d');
        await view3DBtn.click();

        await expect(page.locator('#antenna-3d-container')).toBeVisible();
        await expect(page.locator('#antenna-3d-canvas')).toBeVisible();
    });

    test('wall material selector works', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        const wallMaterial = page.locator('#wall-material');
        await expect(wallMaterial).toBeVisible();

        // Change to concrete
        await wallMaterial.selectOption('concrete');
        await expect(wallMaterial).toHaveValue('concrete');
    });

    test('tree density selector works', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        const treeDensity = page.locator('#tree-density');
        await expect(treeDensity).toBeVisible();

        // Change to dense
        await treeDensity.selectOption('dense');
        await expect(treeDensity).toHaveValue('dense');
    });

    test('time disclaimer is visible in legend', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        await expect(page.locator('.time-disclaimer')).toBeVisible();
        await expect(page.locator('.time-disclaimer')).toContainText('Time slowed');
    });
});

test.describe('3D Propagation Section', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await page.locator('#btn-frequency').click();
        await page.locator('#btn-view-3d').click();
    });

    test('3D propagation canvas loads', async ({ page }) => {
        await expect(page.locator('#propagation-3d-container')).toBeVisible();
        await expect(page.locator('#propagation-3d-canvas')).toBeVisible();
    });
});
