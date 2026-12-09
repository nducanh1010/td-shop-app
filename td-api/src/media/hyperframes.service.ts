import { Injectable, MessageEvent, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Observable, ReplaySubject } from 'rxjs';
import { Product } from 'src/products/entities/product.entity';

export interface RenderProgressPayload {
  jobId: string;
  productId: number;
  stage: 'queued' | 'scripting' | 'rendering' | 'encoding' | 'completed' | 'failed';
  progress: number;
  message: string;
  mediaAssetId?: number;
  externalPreviewUrl?: string;
}

export interface RenderJobState {
  jobId: string;
  productId: number;
  status: RenderProgressPayload['stage'];
  progress: number;
  mediaAssetId?: number;
  subject: ReplaySubject<MessageEvent>;
}

@Injectable()
export class HyperframesService {
  private readonly jobs = new Map<string, RenderJobState>();

  constructor(private readonly configService: ConfigService) {}

  buildPromptContext(params: {
    product: Product;
    customPrompt?: string;
    aspectRatio?: string;
  }): Record<string, unknown> {
    const ctx = (params.product.productContext ?? {}) as Record<string, unknown>;
    const valueProp = String(
      ctx.valueProposition ?? params.product.description ?? params.product.name,
    );
    const targetBuyer = String(ctx.targetBuyer ?? 'Gia đình Việt hiện đại');
    const hook = String(
      ctx.hook ?? `Khám phá ${params.product.name} — giải pháp tiện lợi mỗi ngày`,
    );

    return {
      engine: 'heygen-com/hyperframes',
      aspectRatio: params.aspectRatio || '9:16',
      productName: params.product.name,
      brandName: params.product.brandName || 'TD Shop',
      hook,
      valueProposition: valueProp,
      targetBuyer,
      customPrompt: params.customPrompt || null,
      scenes: [
        { index: 1, type: 'hook', durationSec: 3, text: hook },
        { index: 2, type: 'benefit', durationSec: 6, text: valueProp },
        {
          index: 3,
          type: 'cta',
          durationSec: 3,
          text: `Đặt mua ${params.product.name} ngay hôm nay!`,
        },
      ],
      images: params.product.images ?? [],
    };
  }

  startRender(params: {
    product: Product;
    customPrompt?: string;
    aspectRatio?: string;
    onCompleted: (result: {
      title: string;
      externalPreviewUrl: string;
      expiresAt: Date;
      promptContext: Record<string, unknown>;
    }) => Promise<{ id: number }>;
  }): { jobId: string; promptContext: Record<string, unknown> } {
    const jobId = `hf-${randomUUID().slice(0, 8)}`;
    const subject = new ReplaySubject<MessageEvent>(20);
    const promptContext = this.buildPromptContext(params);

    const state: RenderJobState = {
      jobId,
      productId: params.product.id,
      status: 'queued',
      progress: 0,
      subject,
    };
    this.jobs.set(jobId, state);

    const emit = (payload: RenderProgressPayload) => {
      state.status = payload.stage;
      state.progress = payload.progress;
      if (payload.mediaAssetId) {
        state.mediaAssetId = payload.mediaAssetId;
      }
      subject.next({
        type: 'progress',
        data: payload,
      });
    };

    const delayMs =
      this.configService.get<string>('NODE_ENV') === 'test' ? 10 : 250;

    void (async () => {
      try {
        emit({
          jobId,
          productId: params.product.id,
          stage: 'queued',
          progress: 5,
          message: 'Đang khởi tạo Hyperframes job...',
        });

        await this.sleep(delayMs);
        emit({
          jobId,
          productId: params.product.id,
          stage: 'scripting',
          progress: 30,
          message: 'Đang tạo kịch bản Shorts từ ProductContext...',
        });

        await this.sleep(delayMs);
        emit({
          jobId,
          productId: params.product.id,
          stage: 'rendering',
          progress: 70,
          message: 'Đang render video khung hình 9:16...',
        });

        await this.sleep(delayMs);
        emit({
          jobId,
          productId: params.product.id,
          stage: 'encoding',
          progress: 92,
          message: 'Đang đóng gói MP4 preview...',
        });

        const previewBase =
          this.configService.get<string>('HYPERFRAMES_PREVIEW_BASE_URL') ||
          'https://cdn-preview.hyperframes.local/renders';
        const externalPreviewUrl = `${previewBase.replace(/\/+$/, '')}/${jobId}.mp4`;
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

        const saved = await params.onCompleted({
          title: `${params.product.name} - Shorts`,
          externalPreviewUrl,
          expiresAt,
          promptContext,
        });

        emit({
          jobId,
          productId: params.product.id,
          stage: 'completed',
          progress: 100,
          message: 'Render hoàn tất, đã lưu bản nháp MediaAsset',
          mediaAssetId: saved.id,
          externalPreviewUrl,
        });
        subject.complete();
      } catch (err) {
        emit({
          jobId,
          productId: params.product.id,
          stage: 'failed',
          progress: state.progress,
          message: err instanceof Error ? err.message : 'Render failed',
        });
        subject.complete();
      }
    })();

    return { jobId, promptContext };
  }

  getStream(jobId: string): Observable<MessageEvent> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new NotFoundException(`Render job ${jobId} not found`);
    }
    return job.subject.asObservable();
  }

  getJobStatus(jobId: string) {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new NotFoundException(`Render job ${jobId} not found`);
    }
    return {
      jobId: job.jobId,
      productId: job.productId,
      status: job.status,
      progress: job.progress,
      mediaAssetId: job.mediaAssetId ?? null,
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
