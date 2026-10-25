import { PrismaClient } from "@prisma/client";
import { REAL_PRODUCTS } from "../src/data/real-catalog.ts";

const prisma = new PrismaClient();

async function main() {
  for (const j of REAL_PRODUCTS) {
    const data = {
      slug: j.slug,
      title: j.title,
      team: j.team,
      description: j.description,
      category: j.category,
      kit: j.kit,
      season: j.season,
      priceEur: j.priceEur,
      stock: j.stock,
      isNew: j.isNew,
      sizes: j.sizes,
      colorway: j.colorway,
    };
    await prisma.product.upsert({
      where: { slug: j.slug },
      update: data,
      create: data,
    });
  }
  const count = await prisma.product.count();
  console.log(`Seeded products. Total in DB: ${count}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
