import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class StartRenderDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customPrompt?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1'])
  aspectRatio?: string;
}

export class UpdateYoutubeMetadataDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsIn(['private', 'unlisted', 'public'])
  privacyStatus?: 'private' | 'unlisted' | 'public';
}

export class PublishYoutubeDto extends UpdateYoutubeMetadataDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  accountId: number;
}

export class PublishInstagramDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  accountId: number;

  @IsOptional()
  @IsString()
  @MaxLength(2200)
  caption?: string;
}
