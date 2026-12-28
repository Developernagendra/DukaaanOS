import { Request, Response } from 'express';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';
import * as notificationsService from './notifications.service.js';

export async function listNotifications(req: Request, res: Response) {
  try {
    const data = await notificationsService.listNotificationsForUser(req.user!, {
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 25,
      unreadOnly: req.query.unreadOnly === 'true',
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
    });
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load notifications.', err.statusCode || 500);
  }
}

export async function markRead(req: Request, res: Response) {
  try {
    const data = await notificationsService.setNotificationReadState(req.user!, req.params.id as string, true);
    return sendSuccess(res, data, 'Notification marked as read.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update notification.', err.statusCode || 400);
  }
}

export async function markUnread(req: Request, res: Response) {
  try {
    const data = await notificationsService.setNotificationReadState(req.user!, req.params.id as string, false);
    return sendSuccess(res, data, 'Notification marked as unread.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update notification.', err.statusCode || 400);
  }
}

export async function markAllRead(req: Request, res: Response) {
  try {
    const data = await notificationsService.markAllNotificationsReadForUser(req.user!);
    return sendSuccess(res, data, 'All notifications marked as read.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update notifications.', err.statusCode || 500);
  }
}

export async function removeNotification(req: Request, res: Response) {
  try {
    const data = await notificationsService.deleteNotificationForUser(req.user!, req.params.id as string);
    return sendSuccess(res, data, 'Notification deleted.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to delete notification.', err.statusCode || 400);
  }
}
