/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { AnalyticsService, FullAnalytics } from './analytics.service';

@Injectable()
export class AiReportService {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly configService: ConfigService,
  ) {}

  async generateReport(): Promise<{ report: string; analytics: FullAnalytics }> {
    const analytics = await this.analyticsService.getFullAnalytics();
    const report = await this.callClaude(analytics);
    return { report, analytics };
  }

  private async callClaude(analytics: FullAnalytics): Promise<string> {
    const apiKey = this.configService.get<string>('anthropic.apiKey');
    const model =
      this.configService.get<string>('anthropic.model') ?? 'claude-haiku-4-5';

    if (!apiKey) {
      throw new InternalServerErrorException('ANTHROPIC_API_KEY not configured');
    }

    const anthropic = new Anthropic({ apiKey });
    const prompt = this.buildPrompt(analytics);

    try {
      const response = await anthropic.messages.create({
        model,
        max_tokens: 1024,
        temperature: 0.7,
        messages: [{ role: 'user', content: prompt }],
      });

      const text = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('')
        .trim();

      if (!text) {
        throw new InternalServerErrorException('No response from Anthropic API');
      }

      return text;
    } catch (err) {
      if (err instanceof InternalServerErrorException) throw err;
      throw new InternalServerErrorException(
        `Anthropic API error: ${(err as Error).message}`,
      );
    }
  }

  private buildPrompt(analytics: FullAnalytics): string {
    const { requestStats, documentStats, visitorStats, peakDays, monthlyTrend, userStats } = analytics;

    // getPeakDays() returns { byWeekday, peakDate }; byWeekday is sorted busiest
    // first and lists every weekday, so skip zero counts (no requests yet).
    const busiest = peakDays.byWeekday.find((d) => d.count > 0);
    const peakDay = busiest?.day ?? 'N/A';
    const currentMonth = new Date().toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });

    return `You are an administrative report writer for the Registrar's Office of Sorsogon State University - Bulan Campus.

Based on the following operational data, write a concise, professional narrative report (3-4 paragraphs) suitable for administrative review. Use a formal but readable tone. Do not use bullet points or headers — write in continuous prose paragraphs only.

OPERATIONAL DATA:
- Total service requests: ${requestStats.total}
- Pending requests: ${requestStats.byStatus.pending}
- Processing: ${requestStats.byStatus.processing}
- Ready for pickup: ${requestStats.byStatus.ready}
- Released/completed: ${requestStats.byStatus.released}
- Cancelled: ${requestStats.byStatus.cancelled}
- Rejected: ${requestStats.byStatus.rejected}
- Completion rate: ${requestStats.completionRate}%

DOCUMENT REQUEST BREAKDOWN:
${documentStats.slice(0, 5).map((d) => `- ${d.name}: ${d.count} requests (${d.released} released)`).join('\n')}

VISITOR STATISTICS:
- Total visitors logged: ${visitorStats.total}
- Visitors today: ${visitorStats.today}
- Most common purpose: ${visitorStats.byPurpose.at(0)?.purpose?.replace('_', ' ') ?? 'N/A'}

PEAK TRANSACTION DAY: ${peakDay} (${busiest?.count ?? 0} requests)

MONTHLY TREND (last 6 months):
${monthlyTrend.map((m) => `- ${m.month}: ${m.requests} requests, ${m.released} released`).join('\n')}

USER ACCOUNTS:
- Total registered users: ${userStats.total}
- Active accounts: ${userStats.active}
- Students: ${userStats.students}, Staff: ${userStats.staff}, Admins: ${userStats.admins}

Write the report as of ${currentMonth}. Start directly with the report content — no title, no heading, no preamble.`;
  }
}