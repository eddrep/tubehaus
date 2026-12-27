// Samsung Tizen Sockets Extension. Its blocking socket calls run in a worker.
'use strict';
var sockets;
var encoder = new TextEncoder();
function sendAll(client, bytes) {
  var offset = 0;
  while (offset < bytes.length) {
    var count = sockets.send(client, bytes.subarray(offset), 0);
    if (count <= 0) throw new Error('Socket closed');
    offset += count;
  }
}
function serve(client, port, page) {
  var timeout = new tizentvwasm.SockOptTimeVal(3, 0);
  sockets.setSockOpt(client, 'sol_socket', 'so_rcvtimeo', timeout);
  sockets.setSockOpt(client, 'sol_socket', 'so_sndtimeo', timeout);
  var request = new Uint8Array(8192);
  var size = 0;
  var headers = '';
  while (size < request.length && headers.indexOf('\r\n\r\n') < 0) {
    var count = sockets.recv(client, request.subarray(size), 0);
    if (count <= 0) return;
    size += count;
    headers = new TextDecoder().decode(request.subarray(0, size));
  }
  var lines = headers.split('\r\n');
  var valid = headers.indexOf('\r\n\r\n') >= 0 && lines.some(function (line) {
    return line.toLowerCase() === 'host: 127.0.0.1:' + port;
  }) && lines[0] === 'GET /player HTTP/1.1';
  var status = valid ? '200 OK' : '404 Not Found';
  var length = valid ? page.length : 0;
  sendAll(client, encoder.encode('HTTP/1.1 ' + status + '\r\nContent-Type: text/html; charset=utf-8\r\n' +
    'Referrer-Policy: strict-origin-when-cross-origin\r\nCache-Control: no-store\r\nContent-Length: ' + length + '\r\nConnection: close\r\n\r\n'));
  if (valid) sendAll(client, page);
}
onmessage = function (event) {
  var listener;
  try {
    sockets = tizentvwasm.SocketsManager;
    listener = sockets.create('af_inet', 'sock_stream', 0);
    sockets.bind(listener, new tizentvwasm.NetAddress('af_inet', new Uint8Array([127, 0, 0, 1]), 0));
    sockets.listen(listener, 4);
    var port = sockets.getSockName(listener).port;
    var page = encoder.encode(event.data);
    postMessage({ port: port });
    while (true) {
      var client = sockets.accept4(listener, 0);
      try { serve(client, port, page); }
      catch (error) { console.warn('Local player request:', error.message); }
      finally { sockets.close(client); }
    }
  } catch (error) {
    postMessage({ error: error.message || 'Socket unavailable' });
  } finally { if (listener !== undefined) sockets.close(listener); }
};
