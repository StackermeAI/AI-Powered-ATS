import { Injectable, OnModuleInit } from "@nestjs/common";

@Injectable()
export class PrismaService implements OnModuleInit {
  async onModuleInit() {
    return Promise.resolve();
  }
}
