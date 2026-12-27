import express from 'express';
import {
  createPost,
  createPostComment,
  deletePost,
  deletePostComment,
  getMyPosts,
  getPostBySlug,
  getPostComments,
  getPosts,
  togglePostLike,
  updatePost,
} from '../controllers/postController.js';
import { optionalProtect, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalProtect, getPosts);
router.get('/mine', protect, getMyPosts);
router.get('/:id/comments', getPostComments);
router.get('/:slug', optionalProtect, getPostBySlug);
router.post('/', protect, createPost);
router.post('/:id/like', optionalProtect, togglePostLike);
router.post('/:id/comments', protect, createPostComment);
router.delete('/:id/comments/:commentId', protect, deletePostComment);
router.put('/:id', protect, updatePost);
router.delete('/:id', protect, deletePost);

export default router;
