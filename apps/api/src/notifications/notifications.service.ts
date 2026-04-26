import { Injectable, Logger, NotFoundException, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";
import { createRedisClient } from "@ai-powered-ats/queue";
import type { Redis } from "ioredis";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";

const DEFAULT_NOTIFICATION_LIMIT = 12;
const MAX_NOTIFICATION_LIMIT = 50;
const MAX_NOTIFICATIONS_PER_USER = 200;

type NotificationType =
  | "CANDIDATE_ADDED"
  | "APPLICATION_STAGE_CHANGED"
  | "APPLICATION_REVIEW_UPDATED"
  | "NOTE_ADDED";

type NotificationActor = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
} | null;

type NotificationRecord = {
  id: string;
  userId: string;
  organizationId: string;
  type: NotificationType;
  actor: NotificationActor;
  title: string;
  body: string;
  href: string;
  candidateId: string | null;
  applicationId: string | null;
  readAt: string | null;
  createdAt: string;
};

type NotificationFeed = {
  notifications: NotificationRecord[];
  unreadCount: number;
};

type StoredNotificationRecord = Omit<NotificationRecord, "readAt"> & {
  readAt: string | null;
};

type CreateNotificationInput = {
  organizationId: string;
  actor: NotificationRecord["actor"];
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  candidateId?: string | null;
  applicationId?: string | null;
};

@Injectable()
export class NotificationsService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private redis?: ReturnType<typeof createRedisClient>;
  private hasLoggedRedisWarning = false;

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async listNotifications(
    currentUser: AuthenticatedUser,
    limit?: number,
  ): Promise<NotificationFeed> {
    try {
      const redis = this.getRedis();
      const normalizedLimit = this.normalizeLimit(limit);
      const notificationIds = await redis.zrevrange(
        this.getAllNotificationsKey(currentUser.id),
        0,
        normalizedLimit - 1,
      );
      const notifications = await this.loadNotifications(notificationIds);
      const unreadCount = await redis.zcard(this.getUnreadNotificationsKey(currentUser.id));

      return {
        notifications: notifications.filter(
          (notification) => notification.organizationId === currentUser.organizationId,
        ),
        unreadCount,
      };
    } catch (error) {
      this.logRedisWarning(error);

      return {
        notifications: [],
        unreadCount: 0,
      };
    }
  }

  async markAsRead(id: string, currentUser: AuthenticatedUser): Promise<NotificationRecord> {
    try {
      const redis = this.getRedis();
      const notification = await this.getNotificationOrFail(id, currentUser);

      if (notification.readAt) {
        return notification;
      }

      const nextNotification: NotificationRecord = {
        ...notification,
        readAt: new Date().toISOString(),
      };

      await this.saveNotification(nextNotification, redis);
      await redis.zrem(this.getUnreadNotificationsKey(currentUser.id), id);

      return nextNotification;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.logRedisWarning(error);
      this.notificationStoreUnavailable();
    }
  }

  async markAllAsRead(currentUser: AuthenticatedUser): Promise<NotificationFeed> {
    try {
      const redis = this.getRedis();
      const unreadIds = await redis.zrange(this.getUnreadNotificationsKey(currentUser.id), 0, -1);

      if (unreadIds.length === 0) {
        return this.listNotifications(currentUser, DEFAULT_NOTIFICATION_LIMIT);
      }

      const unreadNotifications = await this.loadNotifications(unreadIds);
      const timestamp = new Date().toISOString();
      const pipeline = redis.pipeline();

      unreadNotifications.forEach((notification) => {
        if (notification.organizationId !== currentUser.organizationId || notification.readAt) {
          return;
        }

        void this.saveNotification(
          {
            ...notification,
            readAt: timestamp,
          },
          pipeline,
        );
      });

      pipeline.del(this.getUnreadNotificationsKey(currentUser.id));
      await pipeline.exec();

      return this.listNotifications(currentUser, DEFAULT_NOTIFICATION_LIMIT);
    } catch (error) {
      this.logRedisWarning(error);
      this.notificationStoreUnavailable();
    }
  }

  async createOrganizationNotificationRecords(input: CreateNotificationInput) {
    const redis = this.getRedis();
    const recipients = await this.prisma.user.findMany({
      where: {
        organizationId: input.organizationId,
        role: {
          in: [UserRole.ADMIN, UserRole.RECRUITER, UserRole.HIRING_MANAGER],
        },
      },
      select: {
        id: true,
      },
    });

    if (recipients.length === 0) {
      return;
    }

    const createdAt = new Date().toISOString();
    const score = new Date(createdAt).getTime();
    const pipeline = redis.pipeline();

    recipients.forEach((recipient) => {
      const notification: NotificationRecord = {
        id: crypto.randomUUID(),
        userId: recipient.id,
        organizationId: input.organizationId,
        type: input.type,
        actor: input.actor,
        title: input.title,
        body: input.body,
        href: input.href,
        candidateId: input.candidateId ?? null,
        applicationId: input.applicationId ?? null,
        readAt: null,
        createdAt,
      };

      void this.saveNotification(notification, pipeline);
      pipeline.zadd(this.getAllNotificationsKey(recipient.id), score, notification.id);
      pipeline.zadd(this.getUnreadNotificationsKey(recipient.id), score, notification.id);
    });

    try {
      await pipeline.exec();
    } catch (error) {
      this.logRedisWarning(error);
      return;
    }

    await Promise.all(
      recipients.map((recipient) => this.trimNotificationHistory(recipient.id).catch((error) => {
        this.logRedisWarning(error);
      })),
    );
  }

  async onModuleDestroy() {
    if (!this.redis) {
      return;
    }

    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }

  private async getNotificationOrFail(id: string, currentUser: AuthenticatedUser) {
    const rawNotification = await this.getRedis().get(this.getNotificationKey(id));

    if (!rawNotification) {
      throw new NotFoundException("Notification not found");
    }

    const notification = this.parseNotification(rawNotification);

    if (
      notification.userId !== currentUser.id
      || notification.organizationId !== currentUser.organizationId
    ) {
      throw new NotFoundException("Notification not found");
    }

    return notification;
  }

  private async loadNotifications(ids: string[]) {
    if (ids.length === 0) {
      return [];
    }

    const records = await this.getRedis().mget(ids.map((id) => this.getNotificationKey(id)));

    return records
      .filter((record): record is string => typeof record === "string")
      .map((record) => this.parseNotification(record));
  }

  private parseNotification(rawNotification: string): NotificationRecord {
    const notification = JSON.parse(rawNotification) as Partial<StoredNotificationRecord>;

    if (
      typeof notification.id !== "string"
      || typeof notification.userId !== "string"
      || typeof notification.organizationId !== "string"
      || typeof notification.type !== "string"
      || typeof notification.title !== "string"
      || typeof notification.body !== "string"
      || typeof notification.href !== "string"
      || typeof notification.createdAt !== "string"
    ) {
      throw new Error("Invalid notification payload");
    }

    return {
      id: notification.id,
      userId: notification.userId,
      organizationId: notification.organizationId,
      type: notification.type as NotificationType,
      actor: notification.actor ?? null,
      title: notification.title,
      body: notification.body,
      href: notification.href,
      candidateId: notification.candidateId ?? null,
      applicationId: notification.applicationId ?? null,
      readAt: notification.readAt ?? null,
      createdAt: notification.createdAt,
    };
  }

  private saveNotification(notification: NotificationRecord, client: Redis | ReturnType<Redis["pipeline"]>) {
    return client.set(
      this.getNotificationKey(notification.id),
      JSON.stringify({
        ...notification,
        readAt: notification.readAt,
      } satisfies StoredNotificationRecord),
    );
  }

  private async trimNotificationHistory(userId: string) {
    const redis = this.getRedis();
    const ids = await redis.zrange(this.getAllNotificationsKey(userId), 0, -MAX_NOTIFICATIONS_PER_USER - 1);

    if (ids.length === 0) {
      return;
    }

    const pipeline = redis.pipeline();

    ids.forEach((id) => {
      pipeline.zrem(this.getAllNotificationsKey(userId), id);
      pipeline.zrem(this.getUnreadNotificationsKey(userId), id);
      pipeline.del(this.getNotificationKey(id));
    });

    await pipeline.exec();
  }

  private normalizeLimit(value: number | undefined) {
    if (value === undefined || Number.isNaN(value)) {
      return DEFAULT_NOTIFICATION_LIMIT;
    }

    return Math.min(Math.max(Math.trunc(value), 1), MAX_NOTIFICATION_LIMIT);
  }

  private getNotificationKey(notificationId: string) {
    return `notifications:record:${notificationId}`;
  }

  private getAllNotificationsKey(userId: string) {
    return `notifications:user:${userId}:all`;
  }

  private getUnreadNotificationsKey(userId: string) {
    return `notifications:user:${userId}:unread`;
  }

  private getRedis() {
    this.redis ??= createRedisClient({
      connectTimeout: 1_000,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    return this.redis;
  }

  private logRedisWarning(error: unknown) {
    if (this.hasLoggedRedisWarning) {
      return;
    }

    this.hasLoggedRedisWarning = true;
    const message = error instanceof Error ? error.message : String(error);

    this.logger.warn(
      `Notifications cache unavailable; returning an empty notification feed. ${message}`,
    );
  }

  private notificationStoreUnavailable(): never {
    throw new ServiceUnavailableException("Notifications are temporarily unavailable");
  }
}
