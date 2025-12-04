import { Router } from 'express';
import validateArticle from '../middleware/validation.js';
import { upload } from '../middleware/upload.js';
import {
    getAllArticles,
    getArticleById,
    createArticle,
    updateArticle,
    deleteArticle,
    addAttachment
} from '../controllers/articlesController.js';

const createArticlesRouter = (broadcast) => {
    const router = Router();

    router.get('/', getAllArticles);

    router.get('/:id', getArticleById);

    router.post('/', (req, res, next) => {
        const { title, content } = req.body;
        const validationError = validateArticle(title, content);
        if (validationError) {
            return res.status(400).json({ error: validationError });
        }
        next();
    }, createArticle);

    router.put('/:id', (req, res, next) => {
        const { title, content } = req.body;
        const validationError = validateArticle(title, content);
        if (validationError) {
            return res.status(400).json({ error: validationError });
        }
        next();
    }, (req, res) => updateArticle(req, res, broadcast));

    router.post('/:id/attachments', (req, res, next) => {
        upload.single('file')(req, res, (err) => {
            if (err) {
                return res.status(400).json({ error: err.message });
            }
            next();
        });
    }, (req, res) => addAttachment(req, res, broadcast));

    router.delete('/:id', deleteArticle);

    return router;
};

export default createArticlesRouter;
