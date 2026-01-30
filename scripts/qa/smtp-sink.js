const net = require('net');

const port = Number(process.env.SMTP_PORT || 1025);

const server = net.createServer((socket) => {
  socket.setEncoding('utf8');
  socket.write('220 secureguard-sink ESMTP\r\n');

  let dataMode = false;
  let buffer = '';
  let mailFrom = '';
  const rcptTo = [];
  const dataLines = [];

  const flushMessage = () => {
    const body = dataLines.join('\n');
    console.log('[smtp-sink] message received');
    console.log(`[smtp-sink] from=${mailFrom || '-'} to=${rcptTo.join(',') || '-'}`);
    console.log(`[smtp-sink] size=${Buffer.byteLength(body, 'utf8')} bytes`);
    dataLines.length = 0;
  };

  socket.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.replace(/\r$/, '');
      if (dataMode) {
        if (line === '.') {
          dataMode = false;
          flushMessage();
          socket.write('250 Ok\r\n');
        } else {
          dataLines.push(line);
        }
        continue;
      }

      const upper = line.trim().toUpperCase();
      if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
        socket.write('250-localhost\r\n250 HELP\r\n');
      } else if (upper.startsWith('MAIL FROM:')) {
        mailFrom = line.slice(10).trim();
        socket.write('250 Ok\r\n');
      } else if (upper.startsWith('RCPT TO:')) {
        rcptTo.push(line.slice(8).trim());
        socket.write('250 Ok\r\n');
      } else if (upper === 'DATA') {
        dataMode = true;
        socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
      } else if (upper === 'RSET') {
        mailFrom = '';
        rcptTo.length = 0;
        dataLines.length = 0;
        socket.write('250 Ok\r\n');
      } else if (upper === 'QUIT') {
        socket.write('221 Bye\r\n');
        socket.end();
      } else {
        socket.write('250 Ok\r\n');
      }
    }
  });

  socket.on('error', (err) => {
    console.warn('[smtp-sink] socket error', err.message);
  });
});

server.on('error', (err) => {
  console.warn('[smtp-sink] server error', err.message);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`[smtp-sink] listening on 127.0.0.1:${port}`);
});
