import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateAiRecipeDto, UpdateAiRecipeDto } from './dto/ai-recipe.dto';
import { AiRecipe } from './entities/ai-recipe.entity';

@Injectable()
export class AiRecipesService {
  constructor(
    @InjectRepository(AiRecipe)
    private readonly recipeRepo: Repository<AiRecipe>,
  ) {}

  listRecipes() {
    return this.recipeRepo.find({
      order: { isDefault: 'DESC', id: 'DESC' },
    });
  }

  async createRecipe(dto: CreateAiRecipeDto) {
    if (dto.isDefault) {
      await this.clearDefaultFlag();
    }
    const recipe = this.recipeRepo.create({
      name: dto.name,
      description: dto.description ?? null,
      nodes: dto.nodes,
      edges: dto.edges,
      selectedSkills: dto.selectedSkills,
      enableVideo: Boolean(dto.enableVideo),
      isDefault: Boolean(dto.isDefault),
    });
    return this.recipeRepo.save(recipe);
  }

  async updateRecipe(id: number, dto: UpdateAiRecipeDto) {
    const recipe = await this.recipeRepo.findOne({ where: { id } });
    if (!recipe) {
      throw new NotFoundException(`AiRecipe #${id} not found`);
    }
    if (dto.isDefault) {
      await this.clearDefaultFlag();
    }

    Object.assign(recipe, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.description !== undefined
        ? { description: dto.description }
        : {}),
      ...(dto.nodes !== undefined ? { nodes: dto.nodes } : {}),
      ...(dto.edges !== undefined ? { edges: dto.edges } : {}),
      ...(dto.selectedSkills !== undefined
        ? { selectedSkills: dto.selectedSkills }
        : {}),
      ...(dto.enableVideo !== undefined
        ? { enableVideo: dto.enableVideo }
        : {}),
      ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
    });

    return this.recipeRepo.save(recipe);
  }

  async deleteRecipe(id: number) {
    const recipe = await this.recipeRepo.findOne({ where: { id } });
    if (!recipe) {
      throw new NotFoundException(`AiRecipe #${id} not found`);
    }
    await this.recipeRepo.remove(recipe);
    return { deleted: true, id };
  }

  private async clearDefaultFlag() {
    const currentDefaults = await this.recipeRepo.find({
      where: { isDefault: true },
    });
    for (const item of currentDefaults) {
      item.isDefault = false;
      await this.recipeRepo.save(item);
    }
  }
}
