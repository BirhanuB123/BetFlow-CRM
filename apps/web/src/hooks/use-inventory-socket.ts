"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

import { API_BASE_URL } from "@/lib/api";

export type UnitStatusChange = {
  unitId: string;
  status: string;
  timestamp: string;
  details?: {
    unitNumber?: string;
    from?: string;
    source?: string;
    reservationId?: string;
  };
};

/**
 * Subscribes to live unit status changes on the API's /inventory namespace.
 *
 * Replaces the previous approach of reading a global `window.io`, which was
 * never loaded — socket.io-client was not a dependency, so no socket code in
 * the app ever ran and `socketConnected` was permanently false. The client is
 * now a real import.
 *
 * The handler is held in a ref so a caller can pass an inline closure without
 * tearing down and re-establishing the connection on every render.
 */
export function useInventorySocket(
  onStatusChange: (change: UnitStatusChange) => void,
): { connected: boolean } {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onStatusChange);

  useEffect(() => {
    handlerRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    // The gateway is mounted on the API origin, not under the /api path.
    const origin = API_BASE_URL.replace(/\/api\/?$/, "");

    let socket: Socket | null = null;
    try {
      socket = io(`${origin}/inventory`, {
        transports: ["websocket", "polling"],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
        // Agents often work on weak connections; fail quietly rather than
        // blocking the page while the handshake times out.
        timeout: 8000,
      });
    } catch {
      return;
    }

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleStatus = (change: UnitStatusChange) =>
      handlerRef.current(change);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleDisconnect);
    socket.on("inventory:status_changed", handleStatus);

    return () => {
      socket?.off("connect", handleConnect);
      socket?.off("disconnect", handleDisconnect);
      socket?.off("connect_error", handleDisconnect);
      socket?.off("inventory:status_changed", handleStatus);
      socket?.disconnect();
    };
  }, []);

  return { connected };
}
