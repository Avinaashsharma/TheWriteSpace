import express from 'express';
import {
  createPost,
  deletePost,
  getMyPosts,
  getPostBySlug,
  getPosts,
  updatePost,
} from '../controllers/postController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getPosts);
router.get('/mine', protect, getMyPosts);
router.get('/:slug', getPostBySlug);
router.post('/', protect, createPost);
router.put('/:id', protect, updatePost);
router.delete('/:id', protect, deletePost);

export default router;
