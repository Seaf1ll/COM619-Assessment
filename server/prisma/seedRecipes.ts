import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { recipes } from "./recipeData";

// Reads server/.env, so the Pixabay key is available.
try {
  process.loadEnvFile();
} catch {
  // no .env file, the check below will say so
}

const KEY = process.env.PIXABAY_API_KEY;
// Photos are saved in the project, in assets/recipes (one folder up from server).
const photoFolder = path.join(process.cwd(), "..", "assets", "recipes");

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Asks Pixabay for a photo link. Returns null if nothing was found.
async function findPhoto(search: string): Promise<string | null> {
  const url =
    `https://pixabay.com/api/?key=${KEY}&q=${encodeURIComponent(search)}` +
    `&image_type=photo&orientation=horizontal&per_page=3&safesearch=true`;
  const res = await fetch(url);
  if (!res.ok) {
    console.log(`  Pixabay search failed (${res.status}) for "${search}"`);
    return null;
  }
  const data = (await res.json()) as { hits: { webformatURL: string }[] };
  return data.hits[0]?.webformatURL ?? null;
}

// Downloads the photo into assets/recipes and returns the path we store.
async function savePhoto(
  name: string,
  searches: string[],
): Promise<string | null> {
  const fileName = `${slug(name)}.jpg`;
  const filePath = path.join(photoFolder, fileName);
  const stored = `assets/recipes/${fileName}`;
  if (fs.existsSync(filePath)) return stored; // already downloaded

  for (const search of searches) {
    const imageUrl = await findPhoto(search);
    await wait(700); // stay well inside Pixabay's rate limit
    if (!imageUrl) continue;
    const image = await fetch(imageUrl);
    if (!image.ok) continue;
    fs.writeFileSync(filePath, Buffer.from(await image.arrayBuffer()));
    return stored;
  }
  return null;
}

async function main() {
  if (!KEY) {
    console.error("Add PIXABAY_API_KEY=... to server/.env first.");
    process.exit(1);
  }
  fs.mkdirSync(photoFolder, { recursive: true });

  // Same demo cook as Badr's seed. upsert = create it only if it is missing.
  const user = await prisma.user.upsert({
    where: { email: "demo@example.com" },
    create: {
      email: "demo@example.com",
      passwordHash: "placeholder-until-login-is-built",
      displayName: "Demo Cook",
    },
    update: {},
  });

  const categories = await prisma.category.findMany();
  const findCategory = (type: string, name: string) =>
    categories.find((c) => c.type === type && c.name === name);

  for (const r of recipes) {
    const exists = await prisma.recipe.findFirst({
      where: { userId: user.id, name: r.name },
    });
    if (exists) {
      console.log(`Skipped (already there): ${r.name}`);
      continue;
    }

    const photo = await savePhoto(r.name, [r.search]);
    if (!photo) console.log(`NO PHOTO FOUND: ${r.name}`);

    const wanted: [string, string][] = [
      ["cuisine", r.cuisine],
      ...(r.meal ? [["meal", r.meal] as [string, string]] : []),
      ...(r.types ?? []).map((n): [string, string] => ["foodType", n]),
      ...(r.prefs ?? []).map((n): [string, string] => ["preference", n]),
    ];
    const categoryIds: number[] = [];
    for (const [type, name] of wanted) {
      const found = findCategory(type, name);
      if (found) categoryIds.push(found.id);
      else console.log(`  Missing category: ${type} / ${name}`);
    }

    await prisma.recipe.create({
      data: {
        userId: user.id,
        name: r.name,
        description: r.description,
        cuisine: r.cuisine,
        minutes: r.minutes,
        ingredients: {
          create: r.ingredients.map(([quantity, unit, name], i) => ({
            name,
            quantity,
            unit,
            position: i + 1,
          })),
        },
        steps: {
          create: r.steps.map((instruction, i) => ({
            stepNumber: i + 1,
            instruction,
          })),
        },
        photos: photo
          ? { create: { url: photo, isThumbnail: true } }
          : undefined,
        categories: {
          create: categoryIds.map((categoryId) => ({ categoryId })),
        },
      },
    });
    console.log(`Added: ${r.name}`);
  }

  // Badr's sample recipes still point at files that do not exist (assets/chicken.jpg).
  // Give each one a real photo too, searching by its name.
  const oldPhotos = await prisma.photo.findMany({
    where: {
      url: { startsWith: "assets/" },
      NOT: { url: { startsWith: "assets/recipes/" } },
    },
    include: { recipe: true },
  });
  for (const p of oldPhotos) {
    const short = p.recipe.name.split(" ").slice(0, 2).join(" ");
    const photo = await savePhoto(p.recipe.name, [p.recipe.name, short]);
    if (photo) {
      await prisma.photo.update({ where: { id: p.id }, data: { url: photo } });
      console.log(`Fixed photo: ${p.recipe.name}`);
    } else {
      console.log(`NO PHOTO FOUND: ${p.recipe.name}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
