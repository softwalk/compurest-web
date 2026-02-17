import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

const WebSocketContext = createContext(null);

export function WebSocketProvider({ children }) {
    const [isConnected, setIsConnected] = useState(false);
    const [lastMessage, setLastMessage] = useState(null);
    const ws = useRef(null);
    const reconnectTimeout = useRef(null);

    const connect = () => {
        // Determine WS URL based on current origin or env
        // In dev: localhost:3001. In prod: window.location.host
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        // If using Vite proxy, we might want to connect to the proxy or direct.
        // Let's try direct to backend port if locally known, or relative /ws if proxied.
        // For simplicity in this dev environment where API is at :3001:
        const host = window.location.hostname;
        const port = '3001';
        const url = `${protocol}//${host}:${port}/ws`;

        // Use VITE_API_URL if available (needs parsing http -> ws)
        // const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';
        // const wsUrl = apiUrl.replace(/^http/, 'ws') + '/ws';

        const wsUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/^http/, 'ws') + '/ws';

        ws.current = new WebSocket(wsUrl);

        ws.current.onopen = () => {
            console.log('✅ WS Connected');
            setIsConnected(true);
            // Send auth or init if needed
        };

        ws.current.onclose = () => {
            console.log('❌ WS Disconnected. Reconnecting...');
            setIsConnected(false);
            reconnectTimeout.current = setTimeout(connect, 3000);
        };

        ws.current.onerror = (err) => {
            console.error('WS Error:', err);
            ws.current.close();
        };

        ws.current.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                setLastMessage(data);
                // Dispatch custom event for easier listening elsewhere if preferred
                window.dispatchEvent(new CustomEvent('ws-message', { detail: data }));
            } catch (e) {
                console.error('WS Parse Error', e);
            }
        };
    };

    useEffect(() => {
        connect();
        return () => {
            if (ws.current) ws.current.close();
            if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
        };
    }, []);

    const sendMessage = (type, payload) => {
        if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ type, ...payload }));
        }
    };

    return (
        <WebSocketContext.Provider value={{ isConnected, lastMessage, sendMessage }}>
            {children}
        </WebSocketContext.Provider>
    );
}

export const useWebSocket = () => {
    return useContext(WebSocketContext);
};
