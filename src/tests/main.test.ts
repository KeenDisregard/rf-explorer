import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';

vi.mock('../styles/index.css', () => ({}));
const initAppMock = vi.fn();
vi.mock('../app', () => ({
    initApp: initAppMock
}));

describe('main.ts', () => {
    let consoleLogSpy: MockInstance;
    let originalAddEventListener: typeof document.addEventListener;
    let domContentLoadedCallback: EventListenerOrEventListenerObject | null = null;

    beforeEach(() => {
        consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.resetModules();
        delete (window as unknown as Record<string, unknown>).RFPhysics;
        delete (window as unknown as Record<string, unknown>).Antenna3D;
        delete (window as unknown as Record<string, unknown>).Propagation3D;
        initAppMock.mockClear();

        originalAddEventListener = document.addEventListener;
        document.addEventListener = vi.fn((event, cb) => {
            if (event === 'DOMContentLoaded') {
                domContentLoadedCallback = cb;
            }
        });
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
        document.addEventListener = originalAddEventListener;
        domContentLoadedCallback = null;
    });

    it('should set global modules on window and log message', async () => {
        await import('../main');

        expect((window as unknown as Record<string, unknown>).RFPhysics).toBeDefined();
        expect((window as unknown as { RFPhysics: { FREQUENCY_BANDS: unknown } }).RFPhysics.FREQUENCY_BANDS).toBeDefined();

        expect((window as unknown as Record<string, unknown>).Antenna3D).toBeDefined();
        expect((window as unknown as { Antenna3D: { init: unknown } }).Antenna3D.init).toBeDefined();

        expect((window as unknown as Record<string, unknown>).Propagation3D).toBeDefined();
        expect((window as unknown as { Propagation3D: { init: unknown } }).Propagation3D.init).toBeDefined();

        expect(consoleLogSpy).toHaveBeenCalledWith('RF Explorer - Full TypeScript build');
    });

    it('should call initApp on DOMContentLoaded', async () => {
        await import('../main');

        expect(document.addEventListener).toHaveBeenCalledWith('DOMContentLoaded', expect.any(Function));

        if (domContentLoadedCallback && typeof domContentLoadedCallback === 'function') {
            domContentLoadedCallback(new Event('DOMContentLoaded'));
        }

        expect(initAppMock).toHaveBeenCalled();
    });
});
