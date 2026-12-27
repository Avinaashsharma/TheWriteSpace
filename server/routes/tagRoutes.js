import express from 'express';
import { getPostsByTagSlug, getTags } from '../controllers/tagController.js';
import { optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getTags);
router.get('/:slug/posts', optionalProtect, getPostsByTagSlug);

export default router;
