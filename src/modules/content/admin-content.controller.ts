import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminKeyGuard } from '../admin-inbox/admin-key.guard.js';
import { isKind, KINDS, type Kind } from './content.kinds.js';
import {
  CONTENT_REPOSITORY,
  UniqueTakenError,
  type ContentRepository,
} from './content.repository.js';

/** Where a post may go next. Publishing is only reachable from an approved post. */
const POST_FLOW: Record<string, readonly string[]> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'draft'],
  approved: ['published', 'draft'],
  published: ['archived', 'draft'],
  archived: ['draft'],
};

/** Kinds that may be deleted for good. Users are disabled instead, and the audit log is kept. */
const DELETABLE: readonly Kind[] = [
  'event',
  'partner',
  'redirect',
  'campaign',
  'post',
  'application',
];

const createSchema = z.object({ data: z.record(z.string(), z.unknown()) }).strict();
const updateSchema = z
  .object({
    data: z.record(z.string(), z.unknown()).optional(),
    status: z.string().max(30).optional(),
  })
  .strict()
  .refine((b) => b.data !== undefined || b.status !== undefined, 'Nothing to change');

const limitSchema = z.coerce.number().int().min(1).max(500).default(300);

/** Admin-only read and write of content records, validated per kind. */
@ApiExcludeController()
@UseGuards(AdminKeyGuard)
@Controller('admin/content/:kind')
export class AdminContentController {
  constructor(@Inject(CONTENT_REPOSITORY) private readonly repository: ContentRepository) {}

  private kind(raw: string): Kind {
    if (!isKind(raw)) throw new NotFoundException();
    return raw;
  }

  private problems(error: z.ZodError): string[] {
    return error.issues.map((i) => `${i.path.join('.') || 'data'}: ${i.message}`);
  }

  private async unique<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      if (e instanceof UniqueTakenError)
        throw new ConflictException('This value is already in use');
      throw e;
    }
  }

  @Get()
  async list(@Param('kind') raw: string, @Query('limit') limit?: string) {
    const kind = this.kind(raw);
    const parsed = limitSchema.safeParse(limit);
    if (!parsed.success) throw new BadRequestException('limit must be between 1 and 500');
    return { items: await this.repository.list(kind, parsed.data) };
  }

  @Post()
  async create(@Param('kind') raw: string, @Body() body: unknown) {
    const kind = this.kind(raw);
    const wrapper = createSchema.safeParse(body);
    if (!wrapper.success) throw new BadRequestException('Send { data: { … } }');
    const def = KINDS[kind];
    const data = def.schema.safeParse(wrapper.data.data);
    if (!data.success) throw new BadRequestException(this.problems(data.error));
    return this.unique(() =>
      this.repository.create(
        kind,
        def.initial,
        data.data,
        'unique' in def ? def.unique : undefined,
      ),
    );
  }

  @Patch(':id')
  async update(
    @Param('kind') raw: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ) {
    const kind = this.kind(raw);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(this.problems(parsed.error));
    const def = KINDS[kind];
    const current = await this.repository.get(kind, id);
    if (!current) throw new NotFoundException();

    const { status } = parsed.data;
    if (status !== undefined) {
      if (!(def.statuses as readonly string[]).includes(status)) {
        throw new BadRequestException('status is not valid for this kind');
      }
      if (
        kind === 'post' &&
        status !== current.status &&
        !POST_FLOW[current.status]?.includes(status)
      ) {
        throw new BadRequestException(`A post cannot go from ${current.status} to ${status}`);
      }
    }

    let data: Record<string, unknown> | undefined;
    if (parsed.data.data) {
      // Fields sent as null are removed, so an optional field can be cleared.
      const merged = { ...current.data, ...parsed.data.data };
      for (const key of Object.keys(merged)) if (merged[key] === null) delete merged[key];
      const checked = def.schema.safeParse(merged);
      if (!checked.success) throw new BadRequestException(this.problems(checked.error));
      data = checked.data;
    }

    const updated = await this.unique(() =>
      this.repository.update(kind, id, { status, data }, 'unique' in def ? def.unique : undefined),
    );
    if (!updated) throw new NotFoundException();
    return updated;
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('kind') raw: string, @Param('id', new ParseUUIDPipe()) id: string) {
    const kind = this.kind(raw);
    if (!DELETABLE.includes(kind)) throw new BadRequestException('This cannot be deleted');
    const current = await this.repository.get(kind, id);
    if (!current) throw new NotFoundException();
    if (kind === 'post' && current.status !== 'draft' && current.status !== 'archived') {
      throw new BadRequestException('Only drafts and archived posts can be deleted');
    }
    await this.repository.remove(kind, id);
  }
}
