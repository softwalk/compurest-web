import WebSocket from 'ws';

const ws = new WebSocket('ws://localhost:3001/ws');

ws.on('open', () => {
    console.log('✅ Connected to WS');
});

ws.on('message', (data) => {
    const msg = JSON.parse(data);
    console.log('📩 Received:', msg);
    if (msg.type === 'kds:new') {
        console.log('✨ SUCCESS: kds:new event received!');
        process.exit(0);
    }
});

// Keep alive for a bit
setTimeout(() => {
    console.log('⏰ Timeout waiting for event');
    process.exit(1);
}, 10000);
