import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';

import { AlreadyExistsDomainException } from '@/package/shared/lib/exception/already-exists-domain.exception.js';
import { NotFoundDomainException } from '@/package/shared/lib/exception/not-found-domain.exception.js';
import { ZodValidationPipe } from '@/package/shared/lib/http/zod-validation.pipe.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';
import { WorkOrderPolicy } from '@/package/work-order/work-order.policy.js';

import { CreateInspectionTemplateUseCase } from './create-inspection-template.use-case.js';
import { DeleteInspectionTemplateUseCase } from './delete-inspection-template.use-case.js';
import { EditInspectionTemplateUseCase } from './edit-inspection-template.use-case.js';
import { FetchInspectionTemplatesUseCase } from './fetch-inspection-templates.use-case.js';
import { GetInspectionTemplateByIdUseCase } from './get-inspection-template-by-id.use-case.js';
import {
  InspectionTemplate,
  QUESTION_TYPES,
} from './inspection-template.entity.js';

const inspectionTemplateBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  items: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(200),
        type: z.enum(QUESTION_TYPES),
      }),
    )
    .min(1)
    .max(100),
});

type InspectionTemplateBodySchema = z.infer<
  typeof inspectionTemplateBodySchema
>;

const integer = (max?: number) =>
  z
    .string()
    .optional()
    .transform((value) => (value === undefined ? undefined : Number(value)))
    .pipe(
      (max
        ? z.number().int().min(1).max(max)
        : z.number().int().min(1)
      ).optional(),
    );

// No `page` and no `per_page` answers every template; either one pages (1 and 10 by default).
const pageQuerySchema = z.object({
  page: integer(),
  per_page: integer(100),
});

type PageQuerySchema = z.infer<typeof pageQuerySchema>;

const present = ({ id, name, createdAt, items }: InspectionTemplate) => ({
  id,
  name,
  createdAt,
  items: items.map(({ id, label, position, type }) => ({
    id,
    label,
    position,
    type,
  })),
});

@Controller('/inspection-templates')
export class InspectionTemplateController {
  constructor(
    private createInspectionTemplate: CreateInspectionTemplateUseCase,
    private deleteInspectionTemplate: DeleteInspectionTemplateUseCase,
    private editInspectionTemplate: EditInspectionTemplateUseCase,
    private fetchInspectionTemplates: FetchInspectionTemplatesUseCase,
    private getInspectionTemplateById: GetInspectionTemplateByIdUseCase,
  ) {}

  @Can.Anyone()
  @Get()
  async get(
    @CurrentUser() user: UserPayload,
    @Query(new ZodValidationPipe(pageQuerySchema))
    { page, per_page: perPage }: PageQuerySchema,
  ) {
    const paging =
      page === undefined && perPage === undefined
        ? {}
        : { page: page ?? 1, perPage: perPage ?? 10 };

    const { inspectionTemplates, total } =
      await this.fetchInspectionTemplates.handle({
        organizationId: user.organizationId,
        ...paging,
      });

    return {
      inspectionTemplates: inspectionTemplates.map(
        ({ id, name, createdAt, items }) => ({
          id,
          name,
          itemCount: items.length,
          createdAt,
        }),
      ),
      total,
    };
  }

  @Can.Anyone()
  @Get(':id')
  async getById(@CurrentUser() user: UserPayload, @Param('id') id: string) {
    try {
      const { inspectionTemplate } =
        await this.getInspectionTemplateById.handle({
          organizationId: user.organizationId,
          id,
        });

      return { inspectionTemplate: present(inspectionTemplate) };
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      throw error;
    }
  }

  @Can(WorkOrderPolicy, 'manageInspections')
  @Post()
  async create(
    @CurrentUser() user: UserPayload,
    @Body(new ZodValidationPipe(inspectionTemplateBodySchema))
    body: InspectionTemplateBodySchema,
  ) {
    try {
      const { inspectionTemplate } = await this.createInspectionTemplate.handle(
        {
          organizationId: user.organizationId,
          name: body.name,
          questions: body.items,
        },
      );

      return { inspectionTemplate: present(inspectionTemplate) };
    } catch (error) {
      if (error instanceof AlreadyExistsDomainException) {
        throw new ConflictException(error.message);
      }

      throw error;
    }
  }

  @Can(WorkOrderPolicy, 'manageInspections')
  @Put(':id')
  async edit(
    @CurrentUser() user: UserPayload,
    @Body(new ZodValidationPipe(inspectionTemplateBodySchema))
    body: InspectionTemplateBodySchema,
    @Param('id') id: string,
  ) {
    try {
      const { inspectionTemplate } = await this.editInspectionTemplate.handle({
        organizationId: user.organizationId,
        id,
        name: body.name,
        questions: body.items,
      });

      return { inspectionTemplate: present(inspectionTemplate) };
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      if (error instanceof AlreadyExistsDomainException) {
        throw new ConflictException(error.message);
      }

      throw error;
    }
  }

  @Can(WorkOrderPolicy, 'manageInspections')
  @Delete(':id')
  @HttpCode(204)
  async delete(@CurrentUser() user: UserPayload, @Param('id') id: string) {
    try {
      await this.deleteInspectionTemplate.handle({
        organizationId: user.organizationId,
        id,
      });
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      throw error;
    }
  }
}
