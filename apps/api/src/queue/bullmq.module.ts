import { Global, Module } from "@nestjs/common";

import { BullMqProducerService } from "./bullmq-producer.service";
import { QueueAdminService } from "./queue-admin.service";

@Global()
@Module({
  providers: [BullMqProducerService, QueueAdminService],
  exports: [BullMqProducerService, QueueAdminService],
})
export class BullMqModule {}
