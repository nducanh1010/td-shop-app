import { IsInt, IsObject } from 'class-validator';

export class PreparePublishDto {
  @IsInt()
  productId: number;

  @IsInt()
  channelAccountId: number;
}

export class UpdateDraftPayloadDto {
  @IsObject()
  draftPayload: Record<string, unknown>;
}
