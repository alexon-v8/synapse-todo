import { WebrtcProvider } from 'y-webrtc';
import { doc } from './crdt';
import type { SyncRoomConfig, PeerPresence, UserProfile } from '../types/synapse';

const DEFAULT_SIGNALING_SERVERS = [
  'wss://signaling.yjs.dev',
  'wss://y-webrtc-signaling-eu.herokuapp.com',
  'wss://y-webrtc-signaling-us.herokuapp.com',
];

export interface SyncStatus {
  connected: boolean;
  roomId: string;
  peerCount: number;
  encrypted: boolean;
  signalingServers: string[];
}

let activeProvider: WebrtcProvider | null = null;
let currentConfig: SyncRoomConfig | null = null;

// Subscribers for connection status and peers
const statusSubscribers: Array<(status: SyncStatus) => void> = [];
const peersSubscribers: Array<(peers: PeerPresence[]) => void> = [];

// Default local profile
const localUser: UserProfile = {
  id: 'usr-' + Math.random().toString(36).substring(2, 9),
  name: 'CyberPilot_' + Math.floor(100 + Math.random() * 900),
  avatarColor: '#00f2fe',
  role: 'lead',
  clientColor: '#00f2fe',
  status: 'online',
  lastActive: Date.now(),
};

/**
 * Initializes or reconnects to a P2P WebRTC mesh room with optional password encryption.
 */
export function connectToRoom(config: SyncRoomConfig): WebrtcProvider {
  // If already connected to this exact room with the same password, return current provider
  if (
    activeProvider &&
    currentConfig &&
    currentConfig.roomId === config.roomId &&
    currentConfig.password === config.password
  ) {
    return activeProvider;
  }

  // Destroy previous session if switching rooms
  if (activeProvider) {
    activeProvider.destroy();
    activeProvider = null;
  }

  currentConfig = config;
  const signaling = config.signalingServers && config.signalingServers.length > 0
    ? config.signalingServers
    : DEFAULT_SIGNALING_SERVERS;

  // y-webrtc provider with optional password encryption for DataChannels
  const provider = new WebrtcProvider(config.roomId, doc, {
    signaling,
    password: config.password || undefined,
  });

  activeProvider = provider;

  // Initialize awareness state
  provider.awareness.setLocalStateField('user', localUser);
  provider.awareness.setLocalStateField('lastPing', Date.now());

  // Listen to peer awareness updates
  provider.awareness.on('change', () => {
    const states = provider.awareness.getStates();
    const peers: PeerPresence[] = [];

    states.forEach((state) => {
      if (state && (state as { user?: UserProfile }).user) {
        peers.push(state as unknown as PeerPresence);
      }
    });

    peersSubscribers.forEach((cb) => cb(peers));
    notifyStatusChange();
  });

  // Listen to provider connection events
  provider.on('status', () => {
    notifyStatusChange();
  });

  provider.on('peers', () => {
    notifyStatusChange();
  });

  notifyStatusChange();
  return provider;
}

/**
 * Disconnects and destroys active WebRTC provider.
 */
export function disconnectRoom(): void {
  if (activeProvider) {
    activeProvider.destroy();
    activeProvider = null;
    notifyStatusChange();
  }
}

/**
 * Gets current sync status.
 */
export function getSyncStatus(): SyncStatus {
  const isConnected = activeProvider ? activeProvider.connected : false;
  const peerCount = activeProvider ? activeProvider.room?.webrtcConns?.size || 0 : 0;

  return {
    connected: isConnected,
    roomId: currentConfig?.roomId || 'offline-sandbox',
    peerCount,
    encrypted: Boolean(currentConfig?.password),
    signalingServers: currentConfig?.signalingServers || DEFAULT_SIGNALING_SERVERS,
  };
}

function notifyStatusChange(): void {
  const status = getSyncStatus();
  statusSubscribers.forEach((cb) => cb(status));
}

/**
 * Subscribe to sync status changes.
 */
export function subscribeToSyncStatus(callback: (status: SyncStatus) => void): () => void {
  callback(getSyncStatus());
  statusSubscribers.push(callback);
  return () => {
    const idx = statusSubscribers.indexOf(callback);
    if (idx !== -1) statusSubscribers.splice(idx, 1);
  };
}

/**
 * Subscribe to online peer presences.
 */
export function subscribeToPeers(callback: (peers: PeerPresence[]) => void): () => void {
  peersSubscribers.push(callback);
  return () => {
    const idx = peersSubscribers.indexOf(callback);
    if (idx !== -1) peersSubscribers.splice(idx, 1);
  };
}

/**
 * Update current client awareness info.
 */
export function updateLocalPresence(update: Partial<PeerPresence>): void {
  if (!activeProvider) return;

  const currentLocal = (activeProvider.awareness.getLocalState() as Partial<PeerPresence>) || {};
  activeProvider.awareness.setLocalState({
    ...currentLocal,
    ...update,
    lastPing: Date.now(),
  });
}

/**
 * Set the local user's profile.
 */
export function setLocalUserProfile(profile: Partial<UserProfile>): void {
  Object.assign(localUser, profile);
  if (activeProvider) {
    activeProvider.awareness.setLocalStateField('user', localUser);
  }
}

export function getLocalUserProfile(): UserProfile {
  return { ...localUser };
}

export function getActiveProvider(): WebrtcProvider | null {
  return activeProvider;
}
