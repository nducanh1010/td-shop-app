import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public, SkipCheckPermission } from 'src/decorator/customize';
import { CreateProductDto, PresignUploadDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post('upload-url')
  @SkipCheckPermission()
  createUploadUrl(@Body() dto: PresignUploadDto) {
    return this.productsService.createPresignedUploadUrl(dto);
  }

  @Post()
  create(@Body() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @Get('public')
  @Public()
  @SkipCheckPermission()
  findPublic() {
    return this.productsService.findPublic();
  }

  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('publishToWeb') publishToWeb?: string,
  ) {
    const parsedPublish =
      publishToWeb === 'true'
        ? true
        : publishToWeb === 'false'
          ? false
          : undefined;
    return this.productsService.findAll({
      search,
      publishToWeb: parsedPublish,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.remove(id);
  }
}
