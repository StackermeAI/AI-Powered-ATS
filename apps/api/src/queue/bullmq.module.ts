import { Global, Module } from "@nestjs/common";

import { BullMqProducerService } from "./bullmq-producer.service";
import { QueueAdminService } from "./queue-admin.service";
import { QueueAnalyticsService } from "./queue-analytics.service";

@Global()
@Module({
  providers: [BullMqProducerService, QueueAdminService, QueueAnalyticsService],
  exports: [BullMqProducerService, QueueAdminService, QueueAnalyticsService],
})
export class BullMqModule {}
