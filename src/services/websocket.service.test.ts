/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { websocketService } from "./websocket.service";
import * as authService from "./auth.service";

// Mock socket.io-client
const mockSocket = {
  id: "test-socket-id",
  connected: false,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  disconnect: vi.fn(),
  removeAllListeners: vi.fn(),
};

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => mockSocket),
}));

describe("websocketService Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.connected = false;
    window.localStorage.clear();
    window.sessionStorage.clear();
    websocketService.disconnect();
  });

  afterEach(() => {
    websocketService.disconnect();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("does not connect if no auth token is present in storage", () => {
    vi.spyOn(authService, "getStoredToken").mockReturnValue(null);
    websocketService.connect();
    expect(websocketService.isConnected()).toBe(false);
  });

  it("connects when auth token is present in storage", () => {
    vi.spyOn(authService, "getStoredToken").mockReturnValue("valid-jwt-token");
    websocketService.connect();
    expect(mockSocket.on).toHaveBeenCalledWith("connect", expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith(
      "disconnect",
      expect.any(Function),
    );
    expect(mockSocket.on).toHaveBeenCalledWith(
      "connect_error",
      expect.any(Function),
    );
  });

  it("registers event listeners using on() and unregisters with off()", () => {
    vi.spyOn(authService, "getStoredToken").mockReturnValue("valid-jwt-token");
    const testHandler = vi.fn();

    const unsubscribe = websocketService.on("bin:updated", testHandler);
    expect(mockSocket.on).toHaveBeenCalledWith("bin:updated", testHandler);

    unsubscribe();
    expect(mockSocket.off).toHaveBeenCalledWith("bin:updated", testHandler);
  });

  it("emits events via underlying socket", () => {
    vi.spyOn(authService, "getStoredToken").mockReturnValue("valid-jwt-token");
    websocketService.connect();

    websocketService.emit("test-event", { hello: "world" });
    expect(mockSocket.emit).toHaveBeenCalledWith("test-event", {
      hello: "world",
    });
  });

  it("cleans up resources on disconnect()", () => {
    vi.spyOn(authService, "getStoredToken").mockReturnValue("valid-jwt-token");
    websocketService.connect();

    websocketService.disconnect();
    expect(mockSocket.removeAllListeners).toHaveBeenCalled();
    expect(mockSocket.disconnect).toHaveBeenCalled();
    expect(websocketService.isConnected()).toBe(false);
  });

  it("registers handlers once and does not duplicate invocations across multiple connect or reconnect cycles", () => {
    vi.spyOn(authService, "getStoredToken").mockReturnValue("valid-jwt-token");
    const testHandler = vi.fn();

    const socketListeners = new Map<string, Array<(...args: any[]) => void>>();
    mockSocket.on.mockImplementation(
      (event: string, cb: (...args: any[]) => void) => {
        if (!socketListeners.has(event)) {
          socketListeners.set(event, []);
        }
        socketListeners.get(event)!.push(cb);
        return mockSocket;
      },
    );

    const unsubscribe = websocketService.on("bin:updated", testHandler);

    // Initial registration check
    expect(mockSocket.on).toHaveBeenCalledWith("bin:updated", testHandler);
    const initialRegistrationCount = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "bin:updated",
    ).length;
    expect(initialRegistrationCount).toBe(1);

    // Simulate multiple socket 'connect' events (e.g. repeated reconnects)
    const connectListeners = socketListeners.get("connect") || [];
    expect(connectListeners.length).toBeGreaterThan(0);
    connectListeners.forEach((fn) => fn());
    connectListeners.forEach((fn) => fn());
    connectListeners.forEach((fn) => fn());

    // Verify bin:updated was NOT re-registered on the socket instance
    const registrationCountAfterReconnects = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "bin:updated",
    ).length;
    expect(registrationCountAfterReconnects).toBe(1);

    // Trigger an incoming event from the socket
    const binListeners = socketListeners.get("bin:updated") || [];
    const samplePayload = {
      binId: "bin-1",
      fillLevelPct: 75,
      status: "available",
      recordedAt: new Date().toISOString(),
    };
    binListeners.forEach((fn) => fn(samplePayload));

    // Must be invoked exactly once
    expect(testHandler).toHaveBeenCalledTimes(1);
    expect(testHandler).toHaveBeenCalledWith(samplePayload);

    unsubscribe();
  });
});
