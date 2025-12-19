import fs from 'fs/promises';
import path from 'path';
import { Article, Comment, ArticleVersion } from '../models/index.js';
import { UPLOADS_DIR } from '../middleware/upload.js';

export const getAllArticles = async (req, res) => {
    try {
        const { workspaceId } = req.query;
        const where = workspaceId ? { workspaceId: parseInt(workspaceId, 10) } : {};
        const articles = await Article.findAll({ where });
        const result = [];

        for (const article of articles) {
            const latestVersion = await ArticleVersion.findOne({
                where: { articleId: article.id },
                order: [['version', 'DESC']]
            });

            if (latestVersion) {
                result.push({
                    id: article.id,
                    workspaceId: article.workspaceId,
                    title: latestVersion.title,
                    content: latestVersion.content,
                    attachments: latestVersion.attachments,
                    version: latestVersion.version
                });
            }
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch articles' });
    }
};

export const getArticleById = async (req, res) => {
    try {
        const { version } = req.query;
        const article = await Article.findByPk(req.params.id, {
            include: [{ model: Comment, as: 'comments', order: [['createdAt', 'DESC']] }]
        });

        if (!article) {
            return res.status(404).json({ error: 'Article not found' });
        }

        const versionWhere = { articleId: article.id };

        if (version) {
            versionWhere.version = parseInt(version, 10);
        }

        const articleVersion = await ArticleVersion.findOne({
            where: versionWhere,
            order: [['version', 'DESC']]
        });

        if (!articleVersion) {
            return res.status(404).json({ error: 'Article version not found' });
        }

        const versions = await ArticleVersion.findAll({
            where: { articleId: article.id },
            order: [['version', 'DESC']],
            attributes: ['id', 'version', 'createdAt']
        });

        res.json({
            id: article.id,
            workspaceId: article.workspaceId,
            title: articleVersion.title,
            content: articleVersion.content,
            attachments: articleVersion.attachments,
            version: articleVersion.version,
            versions,
            comments: article.comments || []
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch article' });
    }
};

export const createArticle = async (req, res) => {
    const { title, content, workspaceId } = req.body;

    try {
        const article = await Article.create({
            workspaceId: workspaceId || 1
        });

        const articleVersion = await ArticleVersion.create({
            articleId: article.id,
            version: 1,
            title,
            content,
            attachments: []
        });

        res.status(201).json({
            id: article.id,
            workspaceId: article.workspaceId,
            title: articleVersion.title,
            content: articleVersion.content,
            attachments: articleVersion.attachments,
            version: articleVersion.version
        });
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

        const latestVersion = await ArticleVersion.findOne({
            where: { articleId: article.id },
            order: [['version', 'DESC']]
        });

        const nextVersionNumber = latestVersion ? latestVersion.version + 1 : 1;
        const attachments = latestVersion ? latestVersion.attachments : [];

        const articleVersion = await ArticleVersion.create({
            articleId: article.id,
            version: nextVersionNumber,
            title,
            content,
            attachments
        });

        if (broadcast) {
            broadcast({ type: 'update', message: `Article "${title}" has been updated` });
        }

        res.json({
            id: article.id,
            workspaceId: article.workspaceId,
            title: articleVersion.title,
            content: articleVersion.content,
            attachments: articleVersion.attachments,
            version: articleVersion.version
        });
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

        const versions = await ArticleVersion.findAll({
            where: { articleId: article.id }
        });

        for (const version of versions) {
            if (version.attachments && version.attachments.length > 0) {
                for (const attachment of version.attachments) {
                    try {
                        await fs.unlink(path.join(UPLOADS_DIR, attachment.filename));
                    } catch (err) {
                    }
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

        const latestVersion = await ArticleVersion.findOne({
            where: { articleId: article.id },
            order: [['version', 'DESC']]
        });

        if (!latestVersion) {
            return res.status(404).json({ error: 'Article version not found' });
        }

        const attachment = {
            filename: req.file.filename,
            originalName: req.file.originalname,
            path: `/uploads/${req.file.filename}`,
            type: req.file.mimetype
        };

        const attachments = [...(latestVersion.attachments || []), attachment];
        await latestVersion.update({ attachments });

        if (broadcast) {
            broadcast({ type: 'update', message: `New file attached to "${latestVersion.title}"` });
        }

        res.json(attachment);
    } catch (error) {
        res.status(500).json({ error: 'Failed to upload attachment' });
    }
};
