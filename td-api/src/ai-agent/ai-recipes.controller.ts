import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipCheckPermission } from 'src/decorator/customize';
import { AiRecipesService } from './ai-recipes.service';
import { CreateAiRecipeDto, UpdateAiRecipeDto } from './dto/ai-recipe.dto';

@ApiTags('AI Agent Recipes')
@ApiBearerAuth()
@Controller('ai-agent/recipes')
export class AiRecipesController {
  constructor(private readonly recipesService: AiRecipesService) {}

  @Get()
  @SkipCheckPermission()
  list() {
    return this.recipesService.listRecipes();
  }

  @Post()
  @SkipCheckPermission()
  create(@Body() dto: CreateAiRecipeDto) {
    return this.recipesService.createRecipe(dto);
  }

  @Patch(':id')
  @SkipCheckPermission()
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAiRecipeDto,
  ) {
    return this.recipesService.updateRecipe(id, dto);
  }

  @Delete(':id')
  @SkipCheckPermission()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.recipesService.deleteRecipe(id);
  }
}
