import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_INTERCEPTOR } from '@nestjs/core';
import appConfig from './config/app.config';
import { User } from './database/entities/user.entity';
import { DocumentType } from './database/entities/document-type.entity';
import { ServiceRequest } from './database/entities/service-request.entity';
import { VisitorLog } from './database/entities/visitor-log.entity';
import { AuditLog } from './database/entities/audit-log.entity';
import { Inquiry } from './database/entities/inquiry.entity';
import { Announcement } from './database/entities/announcement.entity';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { AuditModule } from './modules/audit/audit.module';
import { ServicesModule } from './modules/services/services.module';
import { VisitorsModule } from './modules/visitors/visitors.module';
import { InquiryModule } from './modules/inquiry/inquiry.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { FAQ } from './database/entities/faq.entity';
import { FaqModule } from './modules/faq/faq.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { Booking } from './database/entities/booking.entity';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): TypeOrmModuleOptions => {
        const databaseUrl = process.env.DATABASE_URL;
        const isDev = config.get('nodeEnv') === 'development';

        const shared = {
          type: 'postgres' as const,
          entities: [
            User, DocumentType, ServiceRequest,
            VisitorLog, AuditLog, Inquiry, Announcement, FAQ, Booking,
          ],
          migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
          synchronize: false,
          logging: isDev,
        };

        if (databaseUrl) {
          // Neon / production: single connection string over TLS, with the
          // server certificate verified (Neon uses publicly trusted certs).
          return {
            ...shared,
            url: databaseUrl,
            ssl: true,
          };
        }

        // Local development: separate variables, no SSL
        return {
          ...shared,
          host: config.get('database.host'),
          port: config.get<number>('database.port'),
          username: config.get('database.username'),
          password: config.get('database.password'),
          database: config.get<string>('database.name'),
          ssl: false,
        };
      },
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 20 }]),
    AuditModule,
    AuthModule,
    UsersModule,
    ServicesModule,
    VisitorsModule,
    InquiryModule,
    AnnouncementsModule,
    FaqModule,
    AnalyticsModule,
    AssistantModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class -- NestJS modules are configured by the @Module decorator, so the class body is empty by design
export class AppModule {}