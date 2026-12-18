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

    test('antenna 2D/3D view toggle switches cleanly with WebGL canvas', async ({ page }) => {
        await page.locator('#btn-antenna').click();
        await page.waitForSelector('#antenna-section', { state: 'visible' });

        await page.locator('#btn-antenna-view-3d').click();
        await expect(page.locator('#antenna-3d-container')).toBeVisible();
        await expect(page.locator('#antenna-3d-canvas')).toBeVisible();

        await page.locator('#btn-antenna-view-2d').click();
        await expect(page.locator('#antenna-2d-container')).toBeVisible();
        await expect(page.locator('#antenna-canvas')).toBeVisible();
    });

    test('wall material and tree density update link budget readout', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        const linkBudget = page.locator('#stat-link-budget');
        const initialText = await linkBudget.textContent();

        const wallMaterial = page.locator('#wall-material');
        await expect(wallMaterial).toBeVisible();
        await wallMaterial.selectOption('concrete');
        await expect(wallMaterial).toHaveValue('concrete');
        await expect(linkBudget).not.toHaveText(initialText ?? '');

        const treeDensity = page.locator('#tree-density');
        await expect(treeDensity).toBeVisible();
        await treeDensity.selectOption('dense');
        await expect(treeDensity).toHaveValue('dense');
    });

    test('compare all button toggles mode label', async ({ page }) => {
        await page.locator('#btn-frequency').click();
        const compareBtn = page.locator('#btn-compare');
        await expect(compareBtn).toContainText('Compare All');
        await compareBtn.click();
        await expect(compareBtn).toHaveClass(/active/);
        await expect(compareBtn).toContainText('Single View');
    });

    test('time disclaimer is visible in legend', async ({ page }) => {
        await page.locator('#btn-frequency').click();

        await expect(page.locator('.time-disclaimer')).toBeVisible();
        await expect(page.locator('.time-disclaimer')).toContainText('Time slowed');
    });
});

test.describe('3D Propagation View', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await page.locator('#frequency-section').scrollIntoViewIfNeeded();
    });

    test('3D propagation canvas toggles cleanly with controls', async ({ page }) => {
        await page.locator('#btn-view-3d').click();
        await expect(page.locator('#propagation-3d-container')).toBeVisible();
        await expect(page.locator('#propagation-3d-canvas')).toBeVisible();

        const freq2400Btn = page.locator('.freq-btn[data-freq="2400"]');
        await freq2400Btn.click();
        await expect(freq2400Btn).toHaveClass(/active/);

        await expect(page.locator('#toggle-walls')).toBeAttached();
        await expect(page.locator('#toggle-trees')).toBeAttached();
        await expect(page.locator('#toggle-exterior')).toBeAttached();

        await page.locator('#btn-view-2d').click();
        await expect(page.locator('#propagation-2d-container')).toBeVisible();
    });

    test('loads and toggles 3D views with zero console or page errors', async ({ page }) => {
        const errors: string[] = [];
        page.on('console', msg => {
            if (msg.type() === 'error') errors.push(msg.text());
        });
        page.on('pageerror', err => errors.push(err.message));

        await page.locator('#btn-antenna-view-3d').click();
        await page.locator('#btn-view-3d').click();
        await expect(page.locator('#propagation-3d-canvas')).toBeVisible();
        expect(errors).toEqual([]);
    });
});
