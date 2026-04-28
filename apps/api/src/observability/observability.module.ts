import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { RequestObservabilityMiddleware } from "./request-observability.middleware";

@Module({
  providers: [RequestObservabilityMiddleware],
})
export class ObservabilityModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestObservabilityMiddleware).forRoutes("*");
  }
}
