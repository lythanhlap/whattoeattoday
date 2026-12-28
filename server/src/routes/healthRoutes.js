import { Router } from 'express';
import { getHealth, getReadiness, getRedisHealth } from '../controllers/healthController.js';

export const healthRoutes = Router();

healthRoutes.get('/health', getHealth);
healthRoutes.get('/health/ready', getReadiness);
healthRoutes.get('/health/redis', getRedisHealth);
