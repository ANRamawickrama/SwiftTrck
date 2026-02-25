import net from 'net';

export function startWmsMockServer() {
  const server = net.createServer((socket) => {
    socket.on('data', (data) => {
      const message = data.toString().trim();
      const [command, orderId] = message.split('|');

      if (command !== 'REGISTER') {
        socket.write('ERR|UNSUPPORTED_COMMAND\n');
        return;
      }

      const trackingCode = `WMS-${orderId.slice(0, 8)}`;
      socket.write(`OK|${trackingCode}\n`);
    });
  });

  server.listen(4103, '127.0.0.1', () => {
    console.log('WMS TCP mock listening on :4103');
  });

  return server;
}
