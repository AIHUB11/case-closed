// Local MQTT-over-WebSocket relay used only for tests.
const http = require('http'), { WebSocketServer, createWebSocketStream } = require('ws');
module.exports = (port) => new Promise((res) => {
  const aedes = require('aedes')(); const srv = http.createServer();
  const wss = new WebSocketServer({ server: srv, handleProtocols: () => 'mqtt' });
  wss.on('connection', (ws) => { const st = createWebSocketStream(ws); st.on('error', () => {}); aedes.handle(st); });
  srv.listen(port, () => res({ url: `ws://localhost:${srv.address().port}`, kill() { wss.clients.forEach((c) => c.terminate()); wss.close(); srv.close(); aedes.close(); } }));
});
