import { io } from 'socket.io-client';
import { API_BASE_URL } from './api';

const SOCKET_BASE_URL = API_BASE_URL;

class SocketManager {
    constructor() {
        this.socket = null;
    }

    connect() {
        if (!this.socket) {
            this.socket = io(SOCKET_BASE_URL, {
                transports: ['websocket'],
                reconnection: true,
                reconnectionAttempts: Infinity,
                reconnectionDelay: 1000,
            });

            this.socket.on('connect', () => {
                console.log('[SOCKET] Connected to:', SOCKET_BASE_URL);
            });

            this.socket.on('disconnect', (reason) => {
                console.log('[SOCKET] Disconnected:', reason);
            });

            this.socket.on('connect_error', (error) => {
                console.error('[SOCKET] Connection Error:', error.message);
            });
        }
        return this.socket;
    }

    getSocket() {
        if (!this.socket) {
            return this.connect();
        }
        return this.socket;
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }
}

const socketManager = new SocketManager();
export default socketManager;
