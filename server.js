const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;

// Servidor HTTP simples (necessário para o Render verificar que o servidor está online)
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Servidor de Tanques Online!\n');
});

// Servidor WebSocket acoplado ao servidor HTTP
const wss = new WebSocket.Server({ server });

let proximoId = 1;
const salas = {};

wss.on('connection', (ws) => {
  ws.id = proximoId++;
  ws.sala = null;

  // Envia o ID único do jogador ao conectar
  ws.send(JSON.stringify({ t: 'bem_vindo', id: ws.id }));

  ws.on('message', (mensagemRaw) => {
    try {
      const dados = JSON.parse(mensagemRaw);

      // Entrar em uma sala
      if (dados.t === 'entrar') {
        ws.sala = dados.sala || 'arena1';
        if (!salas[ws.sala]) salas[ws.sala] = new Set();
        salas[ws.sala].add(ws);

        // Avisa os outros jogadores da sala que alguém entrou
        broadcastSala(ws.sala, { t: 'entrou', id: ws.id }, ws);
        return;
      }

      // Repassa movimento, rotação, tiros ou dano para todos na mesma sala
      if (ws.sala && salas[ws.sala]) {
        dados.id = ws.id;
        broadcastSala(ws.sala, dados, ws);
      }
    } catch (e) {
      // Ignora mensagens mal formatadas
    }
  });

  ws.on('close', () => {
    if (ws.sala && salas[ws.sala]) {
      salas[ws.sala].delete(ws);
      broadcastSala(ws.sala, { t: 'saiu', id: ws.id }, ws);
      if (salas[ws.sala].size === 0) delete salas[ws.sala];
    }
  });
});

function broadcastSala(nomeSala, objeto, remetente) {
  const texto = JSON.stringify(objeto);
  salas[nomeSala].forEach((cliente) => {
    if (cliente !== remetente && cliente.readyState === WebSocket.OPEN) {
      cliente.send(texto);
    }
  });
}

server.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});