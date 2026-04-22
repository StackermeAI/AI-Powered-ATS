import { Controller, Get, Res } from "@nestjs/common";

import { Public } from "../common/decorators/public.decorator";
import { HealthService } from "./health.service";

@Public()
@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async getHealth(
    @Res({ passthrough: true }) response: { status: (code: number) => unknown },
  ) {
    const health = await this.healthService.getHealth();

    response.status(health.status === "error" ? 503 : 200);

    return health;
  }
}
