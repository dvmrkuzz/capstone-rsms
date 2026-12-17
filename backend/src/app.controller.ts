/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /**
   * Uptime check for monitors such as UptimeRobot. Deliberately does not
   * touch the database, so pinging it keeps the Render instance awake
   * without keeping the Neon compute awake (Free plan compute hours).
   */
  @Get('health')
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}
