const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Servidor de Tanques Online!\n');
});

const wss = new WebSocket.Server({ server });

let proximoId = 1;
const salas = {};

wss.on('connection', (ws) => {
  ws.id = proximoId++;
  ws.sala = null;

  // Envia: bem_vindo|ID
  ws.send(`bem_vindo|${ws.id}`);

  ws.on('message', (mensagemRaw) => {
    const texto = mensagemRaw.toString();
    const partes = texto.split('|');

    // Comando para entrar na sala: entrar|nome_da_sala
    if (partes[0] === 'entrar') {
      ws.sala = partes[1] || 'arena1';
      if (!salas[ws.sala]) salas[ws.sala] = new Set();
      salas[ws.sala].add(ws);

      // Avisa os outros: entrou|ID
      broadcastSala(ws.sala, `entrou|${ws.id}`, ws);
      return;
    }

    // Repassa qualquer outra mensagem adicionando o ID no início: ID|tipo|dados...
    if (ws.sala && salas[ws.sala]) {
      broadcastSala(ws.sala, `${ws.id}|${texto}`, ws);
    }
  });

  ws.on('close', () => {
    if (ws.sala && salas[ws.sala]) {
      salas[ws.sala].delete(ws);
      broadcastSala(ws.sala, `saiu|${ws.id}`, ws);
      if (salas[ws.sala].size === 0) delete salas[ws.sala];
    }
  });
});

function broadcastSala(nomeSala, mensagem, remetente) {
  salas[nomeSala].forEach((cliente) => {
    if (cliente !== remetente && cliente.readyState === WebSocket.OPEN) {
      cliente.send(mensagem);
    }
  });
}

server.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
