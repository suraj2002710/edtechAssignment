import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server } from 'socket.io';

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('internal server error');
    }
  });

  const io = new Server(server, {
    path: '/api/socket',
    addTrailingSlash: false,
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Join a specific document room
    socket.on('JOIN_DOCUMENT', (documentId) => {
      socket.join(documentId);
      console.log(`Socket ${socket.id} joined document ${documentId}`);
      
      // Notify others in the room
      socket.to(documentId).emit('USER_ONLINE', { socketId: socket.id, timestamp: Date.now() });
    });

    socket.on('LEAVE_DOCUMENT', (documentId) => {
      socket.leave(documentId);
      socket.to(documentId).emit('USER_OFFLINE', { socketId: socket.id });
    });

    // When an operation is sent from a client, broadcast it to others
    socket.on('DOCUMENT_UPDATE', (data) => {
      // data should contain { documentId, operations: [] }
      if (data.documentId && data.operations) {
        socket.to(data.documentId).emit('REMOTE_UPDATE', {
          operations: data.operations,
          socketId: socket.id
        });
      }
    });

    socket.on('USER_TYPING', (data) => {
      // data: { documentId, user: { id, name } }
      if (data.documentId) {
        socket.to(data.documentId).emit('REMOTE_TYPING', {
          user: data.user,
          socketId: socket.id
        });
      }
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
      // We don't have the documentId here directly without storing it,
      // but in a real app you might track which rooms the socket was in
      // and broadcast offline events.
    });
  });

  server
    .once('error', (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`);
    });
});
