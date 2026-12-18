import { afterEach, vi } from "vitest";

// Each test that changes the clock or spies on a real object cleans up here.
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
