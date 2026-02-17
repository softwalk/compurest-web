import { WebSocketServer } from 'ws';
import logger from './logger.js';

let wss = null;

/**
 * Initialize WebSocket server on an existing HTTP server
 */
export function initWebSocket(server) {
    wss = new WebSocketServer({ server, path: '/ws' });

    wss.on('connection', (ws) => {
        ws.channels = new Set();
        ws.isAlive = true;

        ws.on('pong', () => { ws.isAlive = true; });

        ws.on('message', (data) => {
            try {
                const msg = JSON.parse(data);
                if (msg.type === 'subscribe' && msg.channel) {
                    ws.channels.add(msg.channel);
                }
                if (msg.type === 'unsubscribe' && msg.channel) {
                    ws.channels.delete(msg.channel);
                }
            } catch (e) { /* ignore invalid messages */ }
        });

        ws.send(JSON.stringify({ type: 'connected', msg: 'Compurest WS conectado' }));
    });

    // Heartbeat every 30s
    const interval = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (!ws.isAlive) return ws.terminate();
            ws.isAlive = false;
            ws.ping();
        });
    }, 30000);

    wss.on('close', () => clearInterval(interval));

    logger.info('🔌 WebSocket server activo en /ws');
    return wss;
}

/**
 * Broadcast an event to all connected clients (or only to those subscribed to a channel)
 * @param {string} event - Event name (e.g. 'kds:update', 'notificacion', 'orden:nueva')
 * @param {Object} data - Event data
 * @param {string} [channel] - Optional channel filter
 */
export function broadcast(event, data, channel) {
    if (!wss) return;
    const payload = JSON.stringify({ type: event, data, ts: Date.now() });
    wss.clients.forEach((client) => {
        if (client.readyState === 1) { // OPEN
            if (!channel || client.channels.has(channel)) {
                client.send(payload);
            }
        }
    });
}

export default { initWebSocket, broadcast };
