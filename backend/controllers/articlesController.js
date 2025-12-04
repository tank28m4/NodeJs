import fs from 'fs/promises';
import path from 'path';
import Article from '../models/Article.js';
import { UPLOADS_DIR } from '../middleware/upload.js';

export const getAllArticles = async (req, res) => {
    try {
        const articles = await Article.findAll();
        res.json(articles);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch articles' });
    }
};

export const getArticleById = async (req, res) => {
    try {
        const article = await Article.findByPk(req.params.id);
        if (!article) {
            return res.status(404).json({ error: 'Article not found' });
        }
        res.json(article);
    } catch (error) {
        res.status(404).json({ error: 'Article not found' });
    }
};

export const createArticle = async (req, res) => {
    const { title, content } = req.body;

    try {
        const article = await Article.create({ title, content, attachments: [] });
        res.status(201).json(article);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create article' });
    }
};

export const updateArticle = async (req, res, broadcast) => {
    const { title, content } = req.body;
    const { id } = req.params;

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
};

export const deleteArticle = async (req, res) => {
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
};

export const addAttachment = async (req, res, broadcast) => {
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
};
