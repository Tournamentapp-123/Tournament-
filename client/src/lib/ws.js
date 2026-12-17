export class ArenaSocketClient {
  constructor() {
    this.ws = null;
    this.token = '';
    this.channels = new Set();
    this.listeners = new Map();
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.shouldReconnect = false;
    this.status = 'disconnected';
  }

  connect(token) {
    if (!token) return;
    if (this.ws && this.token === token && this.ws.readyState <= 1) {
      return;
    }
    this.token = token;
    this.shouldReconnect = true;
    this._openSocket();
  }

  disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this._setStatus('disconnected');
  }

  _setStatus(status) {
    this.status = status;
    this._emit('ws_status', { status });
  }

  _openSocket() {
    if (!this.token) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(this.token)}`;
    this._setStatus('connecting');

    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      this._setStatus('connected');
      for (const ch of this.channels) {
        socket.send(JSON.stringify({ type: 'subscribe', channel: ch }));
      }
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: 'ping' }));
        }
      }, 15000);
    };

    socket.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.event) {
          this._emit(msg.event, msg.data);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this._setStatus('reconnecting');
      if (this.shouldReconnect) {
        this.reconnectTimer = setTimeout(() => {
          this._openSocket();
        }, 1500);
      } else {
        this._setStatus('disconnected');
      }
    };
  }

  subscribe(channel) {
    this.channels.add(channel);
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'subscribe', channel }));
    }
    return () => this.unsubscribe(channel);
  }

  unsubscribe(channel) {
    this.channels.delete(channel);
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'unsubscribe', channel }));
    }
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    return () => {
      this.listeners.get(event)?.delete(handler);
    };
  }

  _emit(event, data) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(data);
    }
  }
}

export const arenaSocket = new ArenaSocketClient();
