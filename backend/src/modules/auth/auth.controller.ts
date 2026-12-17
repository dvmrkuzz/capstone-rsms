/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import {
    Controller, Post, Get, Body,
    UseGuards, HttpCode, HttpStatus, Res,
  } from '@nestjs/common';
  import { ConfigService } from '@nestjs/config';
  import { AuthGuard } from '@nestjs/passport';
  import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
  import type { Response } from 'express';
  import { AuthService } from './auth.service';
  import { LoginDto, RegisterDto } from './dto';
  import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
  import { CurrentUser } from '../../common/decorators/current-user.decorator';
  import { User } from '../../database/entities/user.entity';

  @Controller('auth')
  export class AuthController {
    constructor(
      private readonly authService: AuthService,
      private readonly configService: ConfigService,
    ) {}

    // Rate limits (per client IP, per minute) slow down password guessing.
    // Login: 5 attempts per minute; the 6th is refused with HTTP 429 and the
    // client stays blocked for one minute.
    @Post('login')
    @UseGuards(ThrottlerGuard)
    @Throttle({ default: { limit: 5, ttl: 60000, blockDuration: 60000 } })
    @HttpCode(HttpStatus.OK)
    login(@Body() dto: LoginDto) {
      return this.authService.login(dto);
    }

    @Post('register')
    @UseGuards(ThrottlerGuard)
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    @HttpCode(HttpStatus.CREATED)
    register(@Body() dto: RegisterDto) {
      return this.authService.register(dto);
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    getMe(@CurrentUser() user: User) {
      return this.authService.getMe(user.id);
    }

    @Get('has-pin')
    @UseGuards(JwtAuthGuard)
    hasPin(@CurrentUser() user: User) {
      return this.authService.hasPin(user.id);
    }

    @Post('set-pin')
    @UseGuards(JwtAuthGuard, ThrottlerGuard)
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    @HttpCode(HttpStatus.OK)
    setPin(@CurrentUser() user: User, @Body('pin') pin: string) {
      return this.authService.setPin(user.id, pin);
    }

    // A 6-digit PIN has only a million values, so guesses must be limited.
    @Post('verify-pin')
    @UseGuards(JwtAuthGuard, ThrottlerGuard)
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    @HttpCode(HttpStatus.OK)
    verifyPin(@CurrentUser() user: User, @Body('pin') pin: string) {
      return this.authService.verifyPin(user.id, pin);
    }

    @Get('google')
    @UseGuards(AuthGuard('google'))
    googleAuth() {
      // Passport redirects to Google's consent screen — this body never runs.
    }

    @Get('google/callback')
    @UseGuards(AuthGuard('google'))
    googleAuthCallback(@CurrentUser() user: User, @Res() res: Response) {
      const { accessToken } = this.authService.issueTokenFor(user);
      const frontendUrl = this.configService.get<string>('asksorsuUrl');
      // eslint-disable-next-line -- security-node/detect-non-literal-redirect: target is the AskSorSU URL from server config, not user input
      res.redirect(`${frontendUrl}/auth/callback?token=${accessToken}`);
    }
  }