import { Comment, Article } from '../models/index.js';

export const getCommentsByArticle = async (req, res) => {
    try {
        const comments = await Comment.findAll({
            where: { articleId: req.params.articleId },
            order: [['createdAt', 'DESC']]
        });
        res.json(comments);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch comments' });
    }
};

export const createComment = async (req, res) => {
    const { content } = req.body;
    const { articleId } = req.params;

    if (!content || content.trim() === '') {
        return res.status(400).json({ error: 'Comment content is required' });
    }

    try {
        const article = await Article.findByPk(articleId);
        if (!article) {
            return res.status(404).json({ error: 'Article not found' });
        }

        const comment = await Comment.create({ articleId, content });
        res.status(201).json(comment);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create comment' });
    }
};

export const updateComment = async (req, res) => {
    const { content } = req.body;
    const { id } = req.params;

    if (!content || content.trim() === '') {
        return res.status(400).json({ error: 'Comment content is required' });
    }

    try {
        const comment = await Comment.findByPk(id);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }

        await comment.update({ content });
        res.json(comment);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update comment' });
    }
};

export const deleteComment = async (req, res) => {
    try {
        const comment = await Comment.findByPk(req.params.id);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }

        await comment.destroy();
        res.json({ message: 'Comment deleted' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete comment' });
    }
};
