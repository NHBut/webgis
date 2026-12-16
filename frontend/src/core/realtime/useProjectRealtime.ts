import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { CadastralFeature } from '../types';

export interface OnlineUser {
  socketId: string;
  userId: string;
  fullName: string;
  color: string;
}

export interface RemoteCursor {
  socketId: string;
  fullName: string;
  color: string;
  lat: number;
  lng: number;
}

export interface FeatureLock {
  socketId: string;
  userId: string;
  fullName: string;
  color: string;
}

export interface UseProjectRealtimeOptions {
  projectId: string;
  userId: string;
  fullName: string;
  onFeatureCreated?: (feature: CadastralFeature) => void;
  onFeatureUpdated?: (feature: CadastralFeature) => void;
  onFeatureDeleted?: (payload: { id: string }) => void;
  onLockDenied?: (payload: { featureId: string; lockedBy: string }) => void;
}

export interface UseProjectRealtimeResult {
  onlineUsers: OnlineUser[];
  remoteCursors: Record<string, RemoteCursor>;
  featureLocks: Record<string, FeatureLock>;
  mySocketId: string | null;
  emitCursor: (lat: number, lng: number) => void;
  acquireLock: (featureId: string) => void;
  releaseLock: (featureId: string) => void;
}

const CURSOR_THROTTLE_MS = 60;

/**
 * Normalizes `locks:update` payloads whether delivered directly as a map or wrapped in `{ locks }`.
 */
function normalizeLocksPayload(payload: unknown): Record<string, FeatureLock> {
  if (!payload || typeof payload !== 'object') return {};
  const record = payload as Record<string, unknown>;
  if (
    'locks' in record &&
    record.locks &&
    typeof record.locks === 'object' &&
    typeof (record.locks as Record<string, unknown>).socketId !== 'string'
  ) {
    return record.locks as Record<string, FeatureLock>;
  }
  return record as Record<string, FeatureLock>;
}

/**
 * Real-time Socket.IO collaboration hook for concurrent 2D cadastral drawing,
 * presence tracking, live collaborator cursors, and pessimistic feature locks.
 */
export function useProjectRealtime({
  projectId,
  userId,
  fullName,
  onFeatureCreated,
  onFeatureUpdated,
  onFeatureDeleted,
  onLockDenied,
}: UseProjectRealtimeOptions): UseProjectRealtimeResult {
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, RemoteCursor>>({});
  const [featureLocks, setFeatureLocks] = useState<Record<string, FeatureLock>>({});
  const [mySocketId, setMySocketId] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const lastCursorSentRef = useRef<number>(0);
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingCursorRef = useRef<{ lat: number; lng: number } | null>(null);

  const onFeatureCreatedRef = useRef(onFeatureCreated);
  const onFeatureUpdatedRef = useRef(onFeatureUpdated);
  const onFeatureDeletedRef = useRef(onFeatureDeleted);
  const onLockDeniedRef = useRef(onLockDenied);

  useEffect(() => {
    onFeatureCreatedRef.current = onFeatureCreated;
  }, [onFeatureCreated]);

  useEffect(() => {
    onFeatureUpdatedRef.current = onFeatureUpdated;
  }, [onFeatureUpdated]);

  useEffect(() => {
    onFeatureDeletedRef.current = onFeatureDeleted;
  }, [onFeatureDeleted]);

  useEffect(() => {
    onLockDeniedRef.current = onLockDenied;
  }, [onLockDenied]);

  useEffect(() => {
    if (!projectId) return;

    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: {
        token: localStorage.getItem('geotwin_token') || '',
      },
    });
    socketRef.current = socket;

    const handleConnect = () => {
      setMySocketId(socket.id ?? null);
      socket.emit('room:join', {
        projectId,
        userId,
        fullName,
      });
    };

    const handleDisconnect = () => {
      setMySocketId(null);
    };

    const handlePresenceUpdate = (payload: OnlineUser[] | { users?: OnlineUser[] }) => {
      const users = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.users)
          ? payload.users
          : [];
      setOnlineUsers(users);

      const activeSocketIds = new Set(users.map((u) => u.socketId));
      setRemoteCursors((prev) => {
        let changed = false;
        const next: Record<string, RemoteCursor> = {};
        for (const [sid, cursor] of Object.entries(prev)) {
          if (activeSocketIds.has(sid)) {
            next[sid] = cursor;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    };

    const handleCursorUpdate = (payload: RemoteCursor) => {
      if (!payload || !payload.socketId) return;
      if (payload.socketId === socket.id) return;
      setRemoteCursors((prev) => ({
        ...prev,
        [payload.socketId]: payload,
      }));
    };

    const handleLocksUpdate = (payload: unknown) => {
      setFeatureLocks(normalizeLocksPayload(payload));
    };

    const handleLockDenied = (payload: {
      projectId?: string;
      featureId?: string;
      lockedBy?: FeatureLock | string;
    }) => {
      const featureId = payload?.featureId;
      if (!featureId) return;

      let lockedByName = 'Người dùng khác';
      if (payload.lockedBy && typeof payload.lockedBy === 'object') {
        const lock = payload.lockedBy;
        lockedByName = lock.fullName || 'Người dùng khác';
        setFeatureLocks((prev) => ({
          ...prev,
          [featureId]: lock,
        }));
      } else if (typeof payload.lockedBy === 'string' && payload.lockedBy.trim()) {
        lockedByName = payload.lockedBy;
      }

      onLockDeniedRef.current?.({ featureId, lockedBy: lockedByName });
    };

    const handleFeatureCreated = (feature: CadastralFeature) => {
      if (feature?.id) {
        onFeatureCreatedRef.current?.(feature);
      }
    };

    const handleFeatureUpdated = (feature: CadastralFeature) => {
      if (feature?.id) {
        onFeatureUpdatedRef.current?.(feature);
      }
    };

    const handleFeatureDeleted = (payload: { id?: string } | string) => {
      const id = typeof payload === 'string' ? payload : payload?.id;
      if (id) {
        onFeatureDeletedRef.current?.({ id });
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('presence:update', handlePresenceUpdate);
    socket.on('cursor:update', handleCursorUpdate);
    socket.on('locks:update', handleLocksUpdate);
    socket.on('lock:denied', handleLockDenied);
    socket.on('feature:created', handleFeatureCreated);
    socket.on('feature:updated', handleFeatureUpdated);
    socket.on('feature:deleted', handleFeatureDeleted);

    return () => {
      if (trailingTimerRef.current) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
      pendingCursorRef.current = null;
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('presence:update', handlePresenceUpdate);
      socket.off('cursor:update', handleCursorUpdate);
      socket.off('locks:update', handleLocksUpdate);
      socket.off('lock:denied', handleLockDenied);
      socket.off('feature:created', handleFeatureCreated);
      socket.off('feature:updated', handleFeatureUpdated);
      socket.off('feature:deleted', handleFeatureDeleted);
      socket.disconnect();
      socketRef.current = null;
      setMySocketId(null);
      setOnlineUsers([]);
      setRemoteCursors({});
      setFeatureLocks({});
    };
  }, [projectId, userId, fullName]);

  const emitCursor = useCallback(
    (lat: number, lng: number) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) return;

      const now = Date.now();
      const elapsed = now - lastCursorSentRef.current;

      if (elapsed >= CURSOR_THROTTLE_MS) {
        lastCursorSentRef.current = now;
        pendingCursorRef.current = null;
        if (trailingTimerRef.current) {
          clearTimeout(trailingTimerRef.current);
          trailingTimerRef.current = null;
        }
        socket.emit('cursor:move', { projectId, lat, lng });
      } else {
        pendingCursorRef.current = { lat, lng };
        if (!trailingTimerRef.current) {
          trailingTimerRef.current = setTimeout(() => {
            trailingTimerRef.current = null;
            const currentSocket = socketRef.current;
            const pending = pendingCursorRef.current;
            pendingCursorRef.current = null;
            if (currentSocket && currentSocket.connected && pending) {
              lastCursorSentRef.current = Date.now();
              currentSocket.emit('cursor:move', {
                projectId,
                lat: pending.lat,
                lng: pending.lng,
              });
            }
          }, CURSOR_THROTTLE_MS - elapsed);
        }
      }
    },
    [projectId],
  );

  const acquireLock = useCallback(
    (featureId: string) => {
      if (!featureId) return;
      const socket = socketRef.current;
      if (!socket || !socket.connected) return;
      socket.emit('lock:acquire', { projectId, featureId });
    },
    [projectId],
  );

  const releaseLock = useCallback(
    (featureId: string) => {
      if (!featureId) return;
      const socket = socketRef.current;
      if (!socket || !socket.connected) return;
      socket.emit('lock:release', { projectId, featureId });
    },
    [projectId],
  );

  return {
    onlineUsers,
    remoteCursors,
    featureLocks,
    mySocketId,
    emitCursor,
    acquireLock,
    releaseLock,
  };
}
