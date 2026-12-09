import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { SkipCheckPermission } from 'src/decorator/customize';
import { AiAgentService } from './ai-agent.service';
import {
  AgentChatDto,
  GenerateDraftDto,
  IngestLinkDto,
} from './dto/ai-agent.dto';

@ApiTags('AI Agent')
@Controller('ai-agent')
export class AiAgentController {
  constructor(private readonly aiAgentService: AiAgentService) {}

  @Get('skills')
  @SkipCheckPermission()
  listSkills() {
    return this.aiAgentService.listSkills();
  }

  @Post('ingest-link')
  @SkipCheckPermission()
  ingestLink(@Body() dto: IngestLinkDto) {
    return this.aiAgentService.ingestLink(dto.url);
  }

  @Post('generate-draft')
  @SkipCheckPermission()
  generateDraft(@Body() dto: GenerateDraftDto) {
    return this.aiAgentService.generateDraft(dto);
  }

  @Post('chat')
  @SkipCheckPermission()
  async chat(@Body() dto: AgentChatDto, @Res() res: Response): Promise<void> {
    const stream = await this.aiAgentService.streamChat(dto);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const reader = stream.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(`data: ${JSON.stringify(Buffer.from(value).toString('utf8'))}\n\n`);
        }
      }
      res.write('data: [DONE]\n\n');
    } finally {
      reader.releaseLock();
      res.end();
    }
  }
}
