import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import * as controller from './notifications.controller.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', controller.listNotifications);
notificationsRouter.patch('/read-all', controller.markAllRead);
notificationsRouter.patch('/:id/read', controller.markRead);
notificationsRouter.patch('/:id/unread', controller.markUnread);
notificationsRouter.delete('/:id', controller.removeNotification);
