import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { authService, type AuthTokenPayload } from '../application/authService.js';

export interface PresenceUser {
  socketId: string;
  userId: string;
  fullName: string;
  color: string;
}

export type FeatureLock = PresenceUser;

export type FeatureEventName = 'feature:created' | 'feature:updated' | 'feature:deleted';

interface RoomJoinPayload {
  projectId: string;
  userId: string;
  fullName: string;
}

interface CursorMovePayload {
  projectId: string;
  lat: number;
  lng: number;
}

interface LockPayload {
  projectId: string;
  featureId: string;
}

const USER_COLOR_PALETTE = [
  '#ef4444',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#84cc16',
  '#14b8a6',
  '#6366f1',
  '#d946ef',
];

let ioInstance: SocketIOServer | null = null;
const presenceByProject = new Map<string, Map<string, PresenceUser>>();
const locksByProject = new Map<string, Map<string, FeatureLock>>();

function roomName(projectId: string): string {
  return `project:${projectId}`;
}

function getOrCreatePresenceMap(projectId: string): Map<string, PresenceUser> {
  let map = presenceByProject.get(projectId);
  if (!map) {
    map = new Map<string, PresenceUser>();
    presenceByProject.set(projectId, map);
  }
  return map;
}

function getOrCreateLocksMap(projectId: string): Map<string, FeatureLock> {
  let map = locksByProject.get(projectId);
  if (!map) {
    map = new Map<string, FeatureLock>();
    locksByProject.set(projectId, map);
  }
  return map;
}

function pickDistinctColor(presence: Map<string, PresenceUser>): string {
  const usedColors = new Set(Array.from(presence.values(), (entry) => entry.color));
  const available = USER_COLOR_PALETTE.find((color) => !usedColors.has(color));
  if (available) return available;
  return USER_COLOR_PALETTE[presence.size % USER_COLOR_PALETTE.length];
}

function serializePresence(projectId: string): PresenceUser[] {
  const map = presenceByProject.get(projectId);
  return map ? Array.from(map.values()) : [];
}

function serializeLocks(projectId: string): Record<string, FeatureLock> {
  const map = locksByProject.get(projectId);
  return map ? Object.fromEntries(map.entries()) : {};
}

function releaseLocksForSocket(projectId: string, socketId: string): boolean {
  const locks = locksByProject.get(projectId);
  if (!locks) return false;
  let changed = false;
  for (const [featureId, lock] of locks.entries()) {
    if (lock.socketId === socketId) {
      locks.delete(featureId);
      changed = true;
    }
  }
  if (locks.size === 0) {
    locksByProject.delete(projectId);
  }
  return changed;
}

function leaveProjectRoom(projectId: string, socket: Socket): void {
  const presence = presenceByProject.get(projectId);
  const hadPresence = presence?.delete(socket.id) ?? false;
  if (presence && presence.size === 0) {
    presenceByProject.delete(projectId);
  }
  const hadLocks = releaseLocksForSocket(projectId, socket.id);

  if (hadPresence || hadLocks) {
    const room = roomName(projectId);
    ioInstance?.to(room).emit('presence:update', serializePresence(projectId));
    ioInstance?.to(room).emit('locks:update', serializeLocks(projectId));
  }
}

/**
 * Initializes the Socket.IO real-time collaboration hub on the provided HTTP server.
 */
export function initRealtimeHub(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
  });

  ioInstance = io;

  io.use((socket, next) => {
    const rawToken = socket.handshake.auth?.token;
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    if (!token) {
      next(new Error('Unauthorized'));
      return;
    }
    try {
      const user = authService.verifyToken(token);
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('room:join', (payload: RoomJoinPayload) => {
      const projectId = String(payload?.projectId ?? '').trim();
      if (!projectId) return;

      // Remove socket from any previously joined project rooms to keep presence clean.
      for (const [existingProjectId, members] of presenceByProject.entries()) {
        if (existingProjectId !== projectId && members.has(socket.id)) {
          void socket.leave(roomName(existingProjectId));
          leaveProjectRoom(existingProjectId, socket);
        }
      }

      const room = roomName(projectId);
      void socket.join(room);

      const presence = getOrCreatePresenceMap(projectId);
      const existingUser = presence.get(socket.id);
      const authedUser = socket.data.user as AuthTokenPayload | undefined;
      const user: PresenceUser = {
        socketId: socket.id,
        userId: authedUser?.userId ?? String(payload?.userId ?? ''),
        fullName: authedUser?.fullName || String(payload?.fullName ?? 'Người dùng'),
        color: existingUser?.color ?? pickDistinctColor(presence),
      };
      presence.set(socket.id, user);

      io.to(room).emit('presence:update', serializePresence(projectId));
      io.to(room).emit('locks:update', serializeLocks(projectId));
    });

    socket.on('cursor:move', (payload: CursorMovePayload) => {
      const projectId = String(payload?.projectId ?? '').trim();
      if (!projectId) return;
      const user = presenceByProject.get(projectId)?.get(socket.id);
      if (!user) return;

      const lat = Number(payload?.lat);
      const lng = Number(payload?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      socket.to(roomName(projectId)).emit('cursor:update', {
        socketId: socket.id,
        fullName: user.fullName,
        color: user.color,
        lat,
        lng,
      });
    });

    socket.on('lock:acquire', (payload: LockPayload) => {
      const projectId = String(payload?.projectId ?? '').trim();
      const featureId = String(payload?.featureId ?? '').trim();
      if (!projectId || !featureId) return;

      const user = presenceByProject.get(projectId)?.get(socket.id);
      if (!user) return;

      const locks = getOrCreateLocksMap(projectId);
      const currentLock = locks.get(featureId);

      if (!currentLock || currentLock.socketId === socket.id) {
        locks.set(featureId, user);
        io.to(roomName(projectId)).emit('locks:update', serializeLocks(projectId));
      } else {
        socket.emit('lock:denied', {
          projectId,
          featureId,
          lockedBy: currentLock,
        });
      }
    });

    socket.on('lock:release', (payload: LockPayload) => {
      const projectId = String(payload?.projectId ?? '').trim();
      const featureId = String(payload?.featureId ?? '').trim();
      if (!projectId || !featureId) return;

      const user = presenceByProject.get(projectId)?.get(socket.id);
      if (!user) return;

      const locks = locksByProject.get(projectId);
      const currentLock = locks?.get(featureId);
      if (!locks || !currentLock || currentLock.socketId !== socket.id) return;

      locks.delete(featureId);
      if (locks.size === 0) {
        locksByProject.delete(projectId);
      }
      io.to(roomName(projectId)).emit('locks:update', serializeLocks(projectId));
    });

    socket.on('disconnect', () => {
      const projectIds = new Set<string>([
        ...presenceByProject.keys(),
        ...locksByProject.keys(),
      ]);
      for (const projectId of projectIds) {
        const hasPresence = presenceByProject.get(projectId)?.has(socket.id) ?? false;
        const hasLock = Array.from(locksByProject.get(projectId)?.values() ?? []).some(
          (l) => l.socketId === socket.id,
        );
        if (hasPresence || hasLock) {
          leaveProjectRoom(projectId, socket);
        }
      }
    });
  });

  return io;
}

/**
 * Checks whether a feature is currently soft-locked by another user.
 */
export function isFeatureLockedByOther(
  projectId: string,
  featureId: string,
  userId: string,
): FeatureLock | null {
  if (!projectId || !featureId) return null;
  const lock = locksByProject.get(projectId)?.get(featureId);
  if (!lock) return null;
  if (userId && lock.userId === userId) {
    return null;
  }
  return lock;
}

/**
 * Releases a feature lock (if present) and broadcasts updated locks to the project room.
 */
export function releaseFeatureLock(projectId: string, featureId: string): void {
  if (!projectId || !featureId) return;
  const locks = locksByProject.get(projectId);
  if (!locks || !locks.has(featureId)) return;
  locks.delete(featureId);
  if (locks.size === 0) {
    locksByProject.delete(projectId);
  }
  ioInstance?.to(roomName(projectId)).emit('locks:update', serializeLocks(projectId));
}

/**
 * Broadcasts a feature create/update/delete event to all clients in a project room.
 */
export function broadcastFeatureEvent(
  projectId: string,
  event: FeatureEventName,
  payload: unknown,
): void {
  if (!ioInstance || !projectId) return;
  ioInstance.to(roomName(projectId)).emit(event, payload);
}
