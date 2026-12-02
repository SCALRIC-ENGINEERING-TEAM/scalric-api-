import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/**
 * Query parameters for every list endpoint.
 * Keyset ("cursor") pagination keeps pages fast on large tables and stable while data changes.
 * The page size is always bounded.
 */
export class PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Opaque cursor returned by the previous page' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit: number = DEFAULT_PAGE_SIZE;
}

/** Shape of every paginated response. */
export interface Page<T> {
  items: T[];
  /** Pass as `cursor` to get the next page. `null` means there are no more pages. */
  nextCursor: string | null;
}
