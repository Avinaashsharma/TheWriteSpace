import express from 'express';
import { getPostsByTagSlug, getTags } from '../controllers/tagController.js';

const router = express.Router();

router.get('/', getTags);
router.get('/:slug/posts', getPostsByTagSlug);

export default router;
