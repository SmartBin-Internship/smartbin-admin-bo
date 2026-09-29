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
});
