import { Global, Module } from "@nestjs/common";

import { BullMqProducerService } from "./bullmq-producer.service";

@Global()
@Module({
  providers: [BullMqProducerService],
  exports: [BullMqProducerService],
})
export class BullMqModule {}
