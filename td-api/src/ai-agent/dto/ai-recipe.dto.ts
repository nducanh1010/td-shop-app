import {
  IsArray,
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateAiRecipeDto {
  @IsString()
  @MaxLength(160)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsArray()
  @IsObject({ each: true })
  nodes: Array<Record<string, unknown>>;

  @IsArray()
  @IsObject({ each: true })
  edges: Array<Record<string, unknown>>;

  @IsArray()
  @IsString({ each: true })
  selectedSkills: string[];

  @IsOptional()
  @IsBoolean()
  enableVideo?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAiRecipeDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  nodes?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  edges?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedSkills?: string[];

  @IsOptional()
  @IsBoolean()
  enableVideo?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
