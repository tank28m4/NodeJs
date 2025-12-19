import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import { sequelize } from './models/index.js';
import createArticlesRouter from './routes/articles.js';
import commentsRouter from './routes/comments.js';
import workspaces from './config/workspaces.js';
import { UPLOADS_DIR } from './middleware/upload.js';

dotenv.config();

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });
const PORT = process.env.PORT || 3000;

const broadcast = (data) => {
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(data));
    }
  });
};

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

await fs.mkdir(UPLOADS_DIR, { recursive: true });

try {
  await sequelize.authenticate();
  console.log('Database connection established.');
} catch (error) {
  console.error('Unable to connect to the database:', error.message);
}

app.get('/workspaces', (req, res) => {
  res.json(workspaces);
});

app.use('/articles', createArticlesRouter(broadcast));
app.use('/', commentsRouter);

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
