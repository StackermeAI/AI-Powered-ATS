import { Injectable } from "@nestjs/common";
import type { Organization, Prisma } from "@ai-powered-ats/db";

import { PrismaService } from "../prisma/prisma.service";
import { slugify } from "../utils/slugify";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createForRegistration(
    input: {
      name: string;
      slug?: string;
    },
    client: PrismaClientLike = this.prisma,
  ): Promise<Organization> {
    const name = input.name.trim();
    const slugBase = slugify(input.slug ?? name);
    const slug = await this.ensureUniqueSlug(slugBase, client);

    return client.organization.create({
      data: {
        name,
        slug,
      },
    });
  }

  private async ensureUniqueSlug(baseSlug: string, client: PrismaClientLike) {
    let candidate = baseSlug;
    let suffix = 2;

    while (await client.organization.findUnique({ where: { slug: candidate } })) {
      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }
}
