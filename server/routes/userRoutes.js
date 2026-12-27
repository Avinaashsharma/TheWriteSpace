import express from 'express';
import { getUserProfile, updateMyProfile } from '../controllers/userController.js';
import { optionalProtect, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.put('/me', protect, updateMyProfile);
router.get('/:id', optionalProtect, getUserProfile);

export default router;
