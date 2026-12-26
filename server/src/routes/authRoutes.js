import { Router } from 'express';
import {
  loginController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from '../controllers/authController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { changePasswordController } from '../controllers/profileController.js';

export const authRoutes = Router();

authRoutes.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});

authRoutes.post('/register', rateLimit({ scope: 'register', max: 30 }), registerController);
authRoutes.post('/login', rateLimit({ scope: 'login', max: 30 }), loginController);
authRoutes.post('/refresh', rateLimit({ scope: 'refresh', max: 60 }), refreshController);
authRoutes.post('/logout', rateLimit({ scope: 'logout', max: 60 }), logoutController);
authRoutes.post('/logout-all', requireAuth, rateLimit({ scope: 'logout-all', max: 10 }), logoutAllController);
authRoutes.get('/me', requireAuth, meController);
authRoutes.post('/change-password', requireAuth, rateLimit({ scope: 'change-password', max: 10 }), changePasswordController);
