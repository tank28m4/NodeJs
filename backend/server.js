import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import sequelize from './config/database.js';
import Article from './models/Article.js';

dotenv.config();

const UPLOADS_DIR = fileURLToPath(new URL('./uploads', import.meta.url));

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });
const PORT = 3000;

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images and PDFs are allowed.'));
  }
};

const upload = multer({ storage, fileFilter });

const validateArticle = (title, content) => {
  if (!title || !content) {
    return 'Title and content are required';
  }
  if (typeof title !== 'string' || typeof content !== 'string') {
    return 'Title and content must be strings';
  }
  if (title.trim() === '' || content.trim() === '') {
    return 'Title and content cannot be empty';
  }
  return null;
};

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

app.get('/articles', async (req, res) => {
  try {
    const articles = await Article.findAll();
    res.json(articles);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch articles' });
  }
});

app.get('/articles/:id', async (req, res) => {
  try {
    const article = await Article.findByPk(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }
    res.json(article);
  } catch (error) {
    res.status(404).json({ error: 'Article not found' });
  }
});

app.post('/articles', async (req, res) => {
  const { title, content } = req.body;

  const validationError = validateArticle(title, content);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  try {
    const article = await Article.create({ title, content, attachments: [] });
    res.status(201).json(article);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create article' });
  }
});

app.put('/articles/:id', async (req, res) => {
  const { title, content } = req.body;
  const { id } = req.params;

  const validationError = validateArticle(title, content);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  try {
    const article = await Article.findByPk(id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    await article.update({ title, content });

    broadcast({ type: 'update', message: `Article "${title}" has been updated` });

    res.json(article);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update article' });
  }
});

app.post('/articles/:id/attachments', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
}, async (req, res) => {
  const { id } = req.params;

  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const article = await Article.findByPk(id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const attachment = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: `/uploads/${req.file.filename}`,
      type: req.file.mimetype
    };

    const attachments = [...(article.attachments || []), attachment];
    await article.update({ attachments });

    broadcast({ type: 'update', message: `New file attached to "${article.title}"` });

    res.json(attachment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload attachment' });
  }
});

app.delete('/articles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const article = await Article.findByPk(id);

    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    if (article.attachments && article.attachments.length > 0) {
      for (const attachment of article.attachments) {
        try {
          await fs.unlink(path.join(UPLOADS_DIR, attachment.filename));
        } catch (err) {
          console.error(`Failed to delete file: ${attachment.filename}`);
        }
      }
    }

    await article.destroy();
    res.json({ message: 'Article deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete article' });
  }
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
