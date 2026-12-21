import { cache } from "react";

import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS } from "@/lib/plans";
import { DOMAIN_FIELDS } from "@/lib/storefront-data";

/**
 * The shop fields a storefront's head needs, read once per request: the page's metadata and the
 * root layout's document language both ask for them.
 */
export const storefrontHead = cache((id) =>
  prisma.shop.findUnique({
    where: { id },
    select: { name: true, onboardingCompleted: true, locale: true, ...DOMAIN_FIELDS, owner: { select: { ...PLAN_FIELDS } } },
  }),
);
