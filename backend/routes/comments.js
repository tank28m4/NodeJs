import { Router } from 'express';
import {
    getCommentsByArticle,
    createComment,
    updateComment,
    deleteComment
} from '../controllers/commentsController.js';

const router = Router();

router.get('/articles/:articleId/comments', getCommentsByArticle);
router.post('/articles/:articleId/comments', createComment);
router.put('/comments/:id', updateComment);
router.delete('/comments/:id', deleteComment);

export default router;
