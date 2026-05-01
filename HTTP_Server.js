const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3000;
const VISITORS_LOG = path.join(__dirname, 'visitors.log');
const BACKUP_LOG = path.join(__dirname, 'backup.log');

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(data, null, 2));
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(text);
}

function ensureLogFile(callback) {
  fs.access(VISITORS_LOG, fs.constants.F_OK, (error) => {
    if (!error) {
      callback(null);
      return;
    }

    fs.writeFile(VISITORS_LOG, '', (writeError) => {
      callback(writeError || null);
    });
  });
}

const server = http.createServer((request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost:3000'}`);
  const route = requestUrl.pathname;

  if (request.method === 'GET' && route === '/updateUser') {
    ensureLogFile((ensureError) => {
      if (ensureError) {
        sendJson(response, 500, { error: 'Failed to prepare visitors.log' });
        return;
      }

      const entry = `Visitor at ${new Date().toISOString()}\n`;
      fs.appendFile(VISITORS_LOG, entry, (appendError) => {
        if (appendError) {
          sendJson(response, 500, { error: 'Failed to update visitors.log' });
          return;
        }

        sendJson(response, 200, { message: 'Visitor entry added', entry: entry.trim() });
      });
    });
    return;
  }

  if (request.method === 'GET' && route === '/saveLog') {
    ensureLogFile((ensureError) => {
      if (ensureError) {
        sendJson(response, 500, { error: 'Failed to prepare visitors.log' });
        return;
      }

      fs.readFile(VISITORS_LOG, 'utf8', (readError, data) => {
        if (readError) {
          sendJson(response, 500, { error: 'Failed to read visitors.log' });
          return;
        }

        sendText(response, 200, data);
      });
    });
    return;
  }

  if (request.method === 'POST' && route === '/backup') {
    ensureLogFile((ensureError) => {
      if (ensureError) {
        sendJson(response, 500, { error: 'Failed to prepare visitors.log' });
        return;
      }

      fs.readFile(VISITORS_LOG, 'utf8', (readError, data) => {
        if (readError) {
          sendJson(response, 500, { error: 'Failed to read visitors.log for backup' });
          return;
        }

        fs.writeFile(BACKUP_LOG, data, (writeError) => {
          if (writeError) {
            sendJson(response, 500, { error: 'Failed to create backup.log' });
            return;
          }

          sendJson(response, 200, { message: 'Backup created', file: 'backup.log' });
        });
      });
    });
    return;
  }

  if (request.method === 'GET' && route === '/clearLog') {
    fs.writeFile(VISITORS_LOG, '', (writeError) => {
      if (writeError) {
        sendJson(response, 500, { error: 'Failed to clear visitors.log' });
        return;
      }

      sendJson(response, 200, { message: 'visitors.log cleared' });
    });
    return;
  }

  if (
    request.method === 'GET' &&
    (route === '/serverinfo' || route === '/severinfo')
  ) {
    sendJson(response, 200, {
      hostname: os.hostname(),
      platform: os.platform(),
      architecture: os.arch(),
      uptimeSeconds: os.uptime(),
      totalMemory: os.totalmem(),
      freeMemory: os.freemem(),
      cpuCount: os.cpus().length,
      nodeVersion: process.version
    });
    return;
  }

  sendJson(response, 404, { error: 'Route not found' });
});

server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
