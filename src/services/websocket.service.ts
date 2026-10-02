/* eslint-disable @typescript-eslint/no-explicit-any -- WebSocket payloads are dynamically typed per event */
import { io, Socket } from "socket.io-client";
import { getStoredToken } from "./auth.service";

const API_URL =
  process.env.NEXT_PUBLIC_WS_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000";

export type Handler<T = any> = (payload: T) => void;

export interface BinUpdatedPayload {
  binId: string;
  fillLevelPct: number;
  batteryPct?: number | null;
  status: string;
  recordedAt: string;
  district?: string | null;
}

export interface AlertEventPayload {
  id?: string;
  binId?: string;
  gatewayId?: string;
  type: string;
  severity?: string;
  message: string;
  isResolved: boolean;
  triggeredAt?: string;
  resolvedAt?: string | null;
}

class WebsocketClient {
  private socket: Socket | null = null;
  private handlers = new Map<string, Set<Handler>>();
  private initialized = false;

  constructor() {
    if (typeof window !== "undefined") {
      // Auto-sync socket connection state when user logs in or out
      window.addEventListener("auth-change", () => {
        const token = getStoredToken();
        if (token) {
          this.connect();
        } else {
          this.disconnect();
        }
      });
    }
  }

  connect(): void {
    if (typeof window === "undefined") return;

    const token = getStoredToken();
    if (!token) {
      if (this.socket) {
        this.disconnect();
      }
      return;
    }

    if (this.socket?.connected) {
      return;
    }

    if (this.socket) {
      this.socket.disconnect();
    }

    const wsUrl = API_URL.replace(/\/$/, "");

    this.socket = io(wsUrl, {
      path: "/socket.io",
      auth: (cb) => {
        cb({ token: getStoredToken() });
      },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
    });

    // Register pre-existing handlers on the new socket instance exactly once
    for (const [event, set] of this.handlers) {
      for (const fn of set) {
        this.socket.on(event, fn);
      }
    }

    this.socket.on("connect", () => {
      console.info("[WS] Connected to SmartBin Gateway:", this.socket?.id);
    });

    this.socket.on("disconnect", (reason) => {
      console.info("[WS] Disconnected:", reason);
    });

    this.socket.on("connect_error", (err) => {
      console.warn("[WS] Connection error:", err.message);
      if (
        err.message.includes("jwt expired") ||
        err.message.includes("Unauthorized") ||
        err.message.includes("no token")
      ) {
        console.warn(
          "[WS] Auth failed or token expired. Disconnecting socket.",
        );
        this.disconnect();
      }
    });

    this.initialized = true;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  isConnected(): boolean {
    return !!this.socket?.connected;
  }

  on<T = any>(event: string, handler: Handler<T>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    const set = this.handlers.get(event)!;
    const isNew = !set.has(handler as Handler);
    set.add(handler as Handler);

    // Lazy auto-connect if socket not initialized yet
    if (!this.socket) {
      const token = getStoredToken();
      if (token) {
        this.connect();
      }
    } else if (isNew) {
      // Register listener on active socket
      this.socket.on(event, handler as Handler);
    }

    return () => this.off(event, handler);
  }

  off<T = any>(event: string, handler: Handler<T>): void {
    const set = this.handlers.get(event);
    if (set) {
      set.delete(handler as Handler);
      if (set.size === 0) {
        this.handlers.delete(event);
      }
    }
    this.socket?.off(event, handler as Handler);
  }

  emit(event: string, data?: unknown): void {
    this.socket?.emit(event, data);
  }
}

export const websocketService = new WebsocketClient();
