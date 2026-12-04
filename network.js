// Multiplayer networking layer:
// - Primary backend: Supabase Postgres (rooms table) + Supabase Realtime (Presence + Broadcast)
// - Built-in fallback when Supabase keys are not yet set: Local Browser Multi-Tab Mode (BroadcastChannel + localStorage)
//   so two browser tabs can test the full multiplayer loop immediately.

import { getSupabaseConfig } from './config.js';
import { sanitizeName, sanitizeRoomName, sanitizeRoomCode } from './icons.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // Excludes I and O to avoid confusion
const LOCAL_ROOMS_KEY = 'deathrun_local_rooms_v1';
const AWAY_DISCONNECT_MS = 20000;

function randomId(prefix = 'p') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function generateRoomCode(len = 5) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export class NetworkManager {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.playerId = this._loadOrCreatePlayerId();
    this.playerProfile = {
      id: this.playerId,
      name: 'Player',
      color: '#ff6b9d',
    };

    this.mode = 'local'; // 'supabase' | 'local'
    this.supabase = null;
    this.channel = null;
    this.bc = null;

    this.room = null; // Current room metadata
    this.players = new Map(); // id -> { id, name, color, joinedAt }
    this.hostId = null;
    this.joinedAt = 0;

    this.heartbeatTimer = null;
    this.localPresenceTimer = null;
    this.localPeersLastSeen = new Map();

    this.hiddenAt = null;
    this.isConnected = false;

    this.initBackend();
    this._bindLifecycle();
  }

  _loadOrCreatePlayerId() {
    // Use sessionStorage so two tabs in the same browser get two distinct player IDs!
    try {
      let id = sessionStorage.getItem('deathrun_session_pid');
      if (!id) {
        id = randomId('p');
        sessionStorage.setItem('deathrun_session_pid', id);
      }
      return id;
    } catch (_) {
      return randomId('p');
    }
  }

  initBackend() {
    const cfg = getSupabaseConfig();
    if (cfg.isConfigured && window.supabase && typeof window.supabase.createClient === 'function') {
      try {
        this.supabase = window.supabase.createClient(cfg.url, cfg.anonKey, {
          realtime: { params: { eventsPerSecond: 30 } },
        });
        this.mode = 'supabase';
      } catch (err) {
        console.warn('Supabase init failed, falling back to Local Tab Mode:', err);
        this.supabase = null;
        this.mode = 'local';
      }
    } else {
      this.supabase = null;
      this.mode = 'local';
    }
    if (this.cb.onBackendMode) this.cb.onBackendMode(this.mode);
  }

  setProfile(name, color) {
    this.playerProfile = {
      id: this.playerId,
      name: sanitizeName(name, 'Player', 16),
      color: color || '#ff6b9d',
    };
    if (this.isConnected && this.room) {
      this._trackPresence();
    }
  }

  isHost() {
    return Boolean(this.room && this.hostId === this.playerId);
  }

  getSortedPlayers() {
    return Array.from(this.players.values()).sort((a, b) => {
      if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
      return a.id.localeCompare(b.id);
    });
  }

  // ---------- ROOM BROWSER & CREATION ----------

  async listPublicRooms() {
    if (this.mode === 'supabase' && this.supabase) {
      // Best-effort prune stale rooms
      this.supabase.rpc('cleanup_stale_rooms').then(() => {}).catch(() => {});
      const cutoff = new Date(Date.now() - 38000).toISOString();
      const { data, error } = await this.supabase
        .from('rooms')
        .select('*')
        .eq('is_public', true)
        .gt('player_count', 0)
        .gte('updated_at', cutoff)
        .order('updated_at', { ascending: false })
        .limit(40);
      if (error) throw new Error(error.message || 'Could not load rooms.');
      return (data || []).map((r) => this._normalizeRoomRow(r));
    }

    // Local Tab Mode
    const all = this._readLocalRooms();
    const now = Date.now();
    const fresh = all.filter((r) => now - r.updatedAtMs < 35000 && r.player_count > 0);
    this._writeLocalRooms(fresh);
    return fresh.filter((r) => r.is_public);
  }

  async findRoomByCode(rawCode) {
    const code = sanitizeRoomCode(rawCode);
    if (code.length < 4) throw new Error('Enter a 4 or 5 letter room code.');

    if (this.mode === 'supabase' && this.supabase) {
      const cutoff = new Date(Date.now() - 45000).toISOString();
      const { data, error } = await this.supabase
        .from('rooms')
        .select('*')
        .eq('code', code)
        .gte('updated_at', cutoff)
        .maybeSingle();
      if (error) throw new Error(error.message || 'Lookup failed.');
      if (!data) throw new Error('Room not found or already closed.');
      return this._normalizeRoomRow(data);
    }

    const all = this._readLocalRooms();
    const now = Date.now();
    const match = all.find((r) => r.code === code && now - r.updatedAtMs < 40000);
    if (!match) throw new Error('Room not found in this browser.');
    return match;
  }

  async createRoom({ name, maxPlayers = 8, isPublic = true, mapId = 'random', roundsTotal = 5 }) {
    const cleanName = sanitizeRoomName(name, `${this.playerProfile.name}'s Run`, 28);
    const code = generateRoomCode(5);
    const id = randomId('room');
    const clampedMax = Math.max(2, Math.min(12, Number(maxPlayers) || 8));
    const clampedRounds = Math.max(1, Math.min(15, Number(roundsTotal) || 5));

    const row = {
      id,
      code,
      name: cleanName,
      host_id: this.playerId,
      host_name: this.playerProfile.name,
      is_public: Boolean(isPublic),
      max_players: clampedMax,
      player_count: 1,
      map_id: mapId || 'random',
      rounds_total: clampedRounds,
      status: 'waiting',
    };

    if (this.mode === 'supabase' && this.supabase) {
      const { data, error } = await this.supabase
        .from('rooms')
        .insert({ ...row, updated_at: new Date().toISOString() })
        .select()
        .single();
      if (error) throw new Error(error.message || 'Could not create room.');
      await this._enterRoom(this._normalizeRoomRow(data), true);
      return this.room;
    }

    // Local Tab Mode
    const localRow = { ...row, updatedAtMs: Date.now() };
    const all = this._readLocalRooms().filter((r) => r.code !== code);
    all.push(localRow);
    this._writeLocalRooms(all);
    await this._enterRoom(localRow, true);
    return this.room;
  }

  async joinRoom(roomObj) {
    if (!roomObj || !roomObj.code) throw new Error('Invalid room.');
    if (roomObj.player_count >= roomObj.max_players) {
      throw new Error('This room is full.');
    }
    await this._enterRoom(roomObj, false);
    return this.room;
  }

  async updateRoomMeta(patch) {
    if (!this.room || !this.isHost()) return;
    this.room = { ...this.room, ...patch };

    if (this.mode === 'supabase' && this.supabase) {
      try {
        await this.supabase
          .from('rooms')
          .update({
            ...patch,
            updated_at: new Date().toISOString(),
          })
          .eq('id', this.room.id);
      } catch (_) {
        // Non-fatal
      }
    } else {
      const all = this._readLocalRooms();
      const idx = all.findIndex((r) => r.id === this.room.id);
      if (idx >= 0) {
        all[idx] = { ...all[idx], ...patch, updatedAtMs: Date.now() };
        this._writeLocalRooms(all);
      }
    }
    this.broadcast('room_meta', { room: this.room });
  }

  async leaveRoom(silent = false) {
    const prevRoom = this.room;
    const wasHost = this.isHost();
    const remainingCount = Math.max(0, this.players.size - 1);

    this._stopTimers();

    if (this.channel) {
      try {
        await this.channel.untrack();
        await this.supabase.removeChannel(this.channel);
      } catch (_) {}
      this.channel = null;
    }

    if (this.bc) {
      try {
        this.bc.postMessage({ type: 'peer_leave', from: this.playerId });
        this.bc.close();
      } catch (_) {}
      this.bc = null;
    }

    this.isConnected = false;
    this.room = null;
    this.players.clear();
    this.hostId = null;

    // Clean up room row if empty
    if (prevRoom && remainingCount === 0) {
      await this._deleteRoomRow(prevRoom.id);
    } else if (prevRoom && wasHost) {
      // Next host will take over via presence leave event
    }

    if (!silent && this.cb.onLeftRoom) {
      this.cb.onLeftRoom();
    }
  }

  // ---------- REALTIME ROOM CONNECTION ----------

  async _enterRoom(roomObj, asCreator) {
    await this.leaveRoom(true);
    this.room = { ...roomObj };
    this.joinedAt = Date.now() - (asCreator ? 1000 : 0);
    this.players.clear();
    this.players.set(this.playerId, {
      ...this.playerProfile,
      joinedAt: this.joinedAt,
    });
    this.hostId = asCreator ? this.playerId : roomObj.host_id;

    if (this.mode === 'supabase' && this.supabase) {
      await this._connectSupabaseChannel(roomObj.code);
    } else {
      this._connectLocalChannel(roomObj.code);
    }

    this.isConnected = true;
    this._startHeartbeat();

    // Ask host for current match/lobby state if joining an existing room
    if (!asCreator) {
      setTimeout(() => {
        this.broadcast('sync_request', { from: this.playerId });
      }, 280);
    }
  }

  async _connectSupabaseChannel(code) {
    const channelName = `deathrun:room:${code}`;
    const ch = this.supabase.channel(channelName, {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: this.playerId },
      },
    });

    ch.on('presence', { event: 'sync' }, () => {
      this._handleSupabasePresenceSync(ch.presenceState());
    });

    ch.on('broadcast', { event: 'msg' }, ({ payload }) => {
      if (!payload || payload.from === this.playerId) return;
      this._handleIncomingMessage(payload.type, payload.data, payload.from);
    });

    await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Connection timed out. Check your Supabase URL and network.'));
        }
      }, 10000);

      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await ch.track({
            id: this.playerId,
            name: this.playerProfile.name,
            color: this.playerProfile.color,
            joinedAt: this.joinedAt,
          });
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(new Error('Could not connect to realtime room channel.'));
          }
        }
      });
    });

    this.channel = ch;
  }

  _handleSupabasePresenceSync(stateObj) {
    const prevIds = new Set(this.players.keys());
    const nextMap = new Map();

    for (const key of Object.keys(stateObj || {})) {
      const entries = stateObj[key];
      if (!entries || !entries.length) continue;
      const latest = entries[entries.length - 1];
      const pid = latest.id || key;
      nextMap.set(pid, {
        id: pid,
        name: sanitizeName(latest.name, 'Player', 16),
        color: latest.color || '#ff6b9d',
        joinedAt: Number(latest.joinedAt) || Date.now(),
      });
    }

    // Always keep self present while connected
    if (!nextMap.has(this.playerId)) {
      nextMap.set(this.playerId, {
        ...this.playerProfile,
        joinedAt: this.joinedAt,
      });
    }

    this._applyRosterUpdate(prevIds, nextMap);
  }

  // ---------- LOCAL MULTI-TAB FALLBACK (BroadcastChannel) ----------

  _connectLocalChannel(code) {
    const channelName = `deathrun_local_room_${code}`;
    this.localPeersLastSeen.clear();
    this.bc = new BroadcastChannel(channelName);

    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.from === this.playerId) return;

      if (msg.type === 'peer_ping') {
        const prevIds = new Set(this.players.keys());
        this.localPeersLastSeen.set(msg.from, Date.now());
        this.players.set(msg.from, {
          id: msg.from,
          name: sanitizeName(msg.profile.name, 'Player', 16),
          color: msg.profile.color || '#ff6b9d',
          joinedAt: msg.profile.joinedAt || Date.now(),
        });
        if (!prevIds.has(msg.from)) {
          // Reply immediately so the newcomer discovers us right away
          this._sendLocalPresencePing();
          this._applyRosterUpdate(prevIds, new Map(this.players));
        } else {
          // Profile update
          if (this.cb.onRosterChange) this.cb.onRosterChange(this.getSortedPlayers(), this.hostId);
        }
        return;
      }

      if (msg.type === 'peer_leave') {
        const prevIds = new Set(this.players.keys());
        this.localPeersLastSeen.delete(msg.from);
        this.players.delete(msg.from);
        this._applyRosterUpdate(prevIds, new Map(this.players));
        return;
      }

      if (msg.type === 'msg') {
        this._handleIncomingMessage(msg.event, msg.data, msg.from);
      }
    };

    this._sendLocalPresencePing();
    this.localPresenceTimer = setInterval(() => {
      this._sendLocalPresencePing();
      // Evict peers silent for > 5 seconds (closed tab)
      const now = Date.now();
      let changed = false;
      const prevIds = new Set(this.players.keys());
      for (const [pid, seen] of this.localPeersLastSeen.entries()) {
        if (now - seen > 5000) {
          this.localPeersLastSeen.delete(pid);
          this.players.delete(pid);
          changed = true;
        }
      }
      if (changed) {
        this._applyRosterUpdate(prevIds, new Map(this.players));
      }
    }, 1200);
  }

  _sendLocalPresencePing() {
    if (!this.bc) return;
    this.bc.postMessage({
      type: 'peer_ping',
      from: this.playerId,
      profile: {
        ...this.playerProfile,
        joinedAt: this.joinedAt,
      },
    });
  }

  // ---------- ROSTER, HOST MIGRATION & BROADCAST ----------

  _applyRosterUpdate(prevIds, nextMap) {
    this.players = nextMap;
    const sorted = this.getSortedPlayers();

    // Detect departed players
    const departed = [];
    for (const pid of prevIds) {
      if (!nextMap.has(pid)) departed.push(pid);
    }

    // Deterministic Host Election: earliest joinedAt player is Host
    const prevHost = this.hostId;
    const nextHost = sorted.length > 0 ? sorted[0].id : this.playerId;
    this.hostId = nextHost;

    if (prevHost !== nextHost && this.room) {
      const hostObj = nextMap.get(nextHost);
      this.room.host_id = nextHost;
      if (hostObj) this.room.host_name = hostObj.name;
      if (nextHost === this.playerId) {
        this.updateRoomMeta({
          host_id: this.playerId,
          host_name: this.playerProfile.name,
          player_count: sorted.length,
        });
      }
      if (this.cb.onHostChanged) this.cb.onHostChanged(nextHost, hostObj ? hostObj.name : 'Host');
    } else if (this.isHost() && this.room) {
      this.room.player_count = sorted.length;
    }

    for (const pid of departed) {
      if (this.cb.onPlayerLeft) this.cb.onPlayerLeft(pid);
    }
    if (this.cb.onRosterChange) {
      this.cb.onRosterChange(sorted, this.hostId);
    }
  }

  broadcast(type, data = {}) {
    if (!this.isConnected) return;
    if (this.mode === 'supabase' && this.channel) {
      this.channel.send({
        type: 'broadcast',
        event: 'msg',
        payload: { type, data, from: this.playerId },
      });
    } else if (this.bc) {
      this.bc.postMessage({
        type: 'msg',
        event: type,
        data,
        from: this.playerId,
      });
    }
  }

  _handleIncomingMessage(type, data, from) {
    if (type === 'room_meta' && data && data.room) {
      this.room = { ...this.room, ...data.room };
      if (this.cb.onRoomMeta) this.cb.onRoomMeta(this.room);
      return;
    }
    if (this.cb.onMessage) {
      this.cb.onMessage(type, data, from);
    }
  }

  _trackPresence() {
    if (this.mode === 'supabase' && this.channel) {
      this.channel.track({
        id: this.playerId,
        name: this.playerProfile.name,
        color: this.playerProfile.color,
        joinedAt: this.joinedAt,
      }).catch(() => {});
    } else {
      this._sendLocalPresencePing();
    }
  }

  _startHeartbeat() {
    this._stopTimers(false);
    this.heartbeatTimer = setInterval(async () => {
      if (!this.room || !this.isConnected) return;
      if (this.isHost()) {
        await this.updateRoomMeta({
          player_count: Math.max(1, this.players.size),
          host_id: this.playerId,
          host_name: this.playerProfile.name,
        });
      }
    }, 10000);
  }

  _stopTimers(stopLocal = true) {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (stopLocal && this.localPresenceTimer) {
      clearInterval(this.localPresenceTimer);
      this.localPresenceTimer = null;
    }
  }

  async _deleteRoomRow(roomId) {
    if (this.mode === 'supabase' && this.supabase) {
      try {
        await this.supabase.from('rooms').delete().eq('id', roomId);
      } catch (_) {}
    } else {
      const all = this._readLocalRooms().filter((r) => r.id !== roomId);
      this._writeLocalRooms(all);
    }
  }

  // ---------- IPAD SAFARI BACKGROUNDING & RECONNECT ----------

  _bindLifecycle() {
    const onHide = () => {
      if (!this.hiddenAt) {
        this.hiddenAt = Date.now();
      }
      if (this.cb.onAppHidden) this.cb.onAppHidden();
    };

    const onReturn = async () => {
      if (!this.hiddenAt) return;
      const awayMs = Date.now() - this.hiddenAt;
      this.hiddenAt = null;
      if (this.cb.onAppVisible) this.cb.onAppVisible(awayMs);

      if (!this.room || !this.isConnected) return;

      if (awayMs >= AWAY_DISCONNECT_MS) {
        // Away too long: disconnect cleanly rather than stalling others
        await this.leaveRoom(true);
        if (this.cb.onAwayDisconnect) {
          this.cb.onAwayDisconnect('You were away too long and disconnected from the room.');
        }
        return;
      }

      // Brief backgrounding (e.g. quick Safari switch / notification): verify room & auto-reconnect!
      const roomCode = this.room.code;
      try {
        const latestRoom = await this.findRoomByCode(roomCode);
        if (this.mode === 'supabase') {
          await this._enterRoom(latestRoom, this.hostId === this.playerId);
        } else {
          this._sendLocalPresencePing();
          this.broadcast('sync_request', { from: this.playerId });
        }
        if (this.cb.onReconnected) this.cb.onReconnected(latestRoom);
      } catch (_) {
        await this.leaveRoom(true);
        if (this.cb.onAwayDisconnect) {
          this.cb.onAwayDisconnect('The room closed while you were away.');
        }
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHide();
      else onReturn();
    });
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', () => {
      if (!document.hidden) onReturn();
    });
    window.addEventListener('beforeunload', () => {
      if (this.bc) {
        try {
          this.bc.postMessage({ type: 'peer_leave', from: this.playerId });
        } catch (_) {}
      }
    });
  }

  // ---------- LOCAL STORAGE HELPERS ----------

  _normalizeRoomRow(r) {
    return {
      id: r.id,
      code: sanitizeRoomCode(r.code),
      name: sanitizeRoomName(r.name, 'Toybox Run', 28),
      host_id: r.host_id,
      host_name: sanitizeName(r.host_name, 'Host', 16),
      is_public: Boolean(r.is_public),
      max_players: Number(r.max_players) || 8,
      player_count: Number(r.player_count) || 1,
      map_id: r.map_id || 'random',
      rounds_total: Number(r.rounds_total) || 5,
      status: r.status || 'waiting',
    };
  }

  _readLocalRooms() {
    try {
      const raw = localStorage.getItem(LOCAL_ROOMS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  _writeLocalRooms(arr) {
    try {
      localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(arr));
    } catch (_) {}
  }
}
