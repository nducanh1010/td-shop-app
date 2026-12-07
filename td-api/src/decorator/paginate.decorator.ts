import { SelectQueryBuilder } from 'typeorm';

export function PaginateAndSort(
  defaultSortField = 'createdAt',
  defaultSortOrder: 'ASC' | 'DESC' = 'DESC',
) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;
    descriptor.value = async function (...args: any[]) {
      const query = args[0] || {};
      const page = Number(query.page) || 1;
      const limit = Number(query.limit) || 10;
      const sortField = query.sortBy || defaultSortField;
      const sortOrder = query.sortOrder || defaultSortOrder;

      const qb: SelectQueryBuilder<any> = await originalMethod.apply(
        this,
        args,
      );

      qb.limit(limit)
        .offset((page - 1) * limit)
        .orderBy(`${qb.alias}.${sortField}`, sortOrder);

      return await qb.getMany();
    };

    return descriptor;
  };
}
