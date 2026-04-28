import { Controller, Get, Header, Res } from "@nestjs/common";
import { metrics } from "@ai-powered-ats/observability";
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

  @Get("ready")
  async getReadiness(
    @Res({ passthrough: true }) response: { status: (code: number) => unknown },
  ) {
    return this.getHealth(response);
  }

  @Get("live")
  getLiveness() {
    return {
      service: "api",
      status: "ok",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  getMetrics() {
    return metrics.render();
  }
}
