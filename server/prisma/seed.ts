import { prisma } from "../src/lib/prisma";

const recipes = [
  { name: "Lemony roast chicken with crispy potatoes", cuisine: "International", minutes: 80, photo: "assets/chicken.jpg" },
  { name: "Roasted tomato & butter bean bowls", cuisine: "International", minutes: 35, photo: "assets/beans.jpg" },
  { name: "Brown butter apple crumble", cuisine: "International", minutes: 45, photo: "assets/crumble.jpg" },
  { name: "Lemon garlic shrimp pasta", cuisine: "Italian", minutes: 25, photo: "assets/pasta.jpg" },
  { name: "Roasted vegetable quinoa bowls", cuisine: "International", minutes: 40, photo: "assets/quinoa.jpg" },
  { name: "Creamy tomato soup with crusty bread", cuisine: "International", minutes: 35, photo: "assets/tomato-soup.jpg" },
  { name: "Morning smoothie bowls with granola", cuisine: "International", minutes: 15, photo: "assets/breakfast.jpg" },
  { name: "Spicy lentil soup with lemon", cuisine: "Indian", minutes: 30, photo: "assets/lentil-soup.jpg" },
  { name: "Classic chocolate chip cookies", cuisine: "International", minutes: 25, photo: "assets/cookies.jpg" },
  { name: "Jollof rice with chicken and plantain", cuisine: "Nigerian", minutes: 60, photo: "assets/nigerian.jpg" },
  { name: "Chickpea curry with naan", cuisine: "Indian", minutes: 35, photo: "assets/indian.jpg" },
];

async function main() {
  // Start clean, so the seed can be run more than once.
  await prisma.user.deleteMany();

  const user = await prisma.user.create({
    data: {
      email: "demo@example.com",
      passwordHash: "placeholder-until-login-is-built",
      displayName: "Demo Cook",
    },
  });

  for (const r of recipes) {
    await prisma.recipe.create({
      data: {
        userId: user.id,
        name: r.name,
        cuisine: r.cuisine,
        minutes: r.minutes,
        photos: { create: { url: r.photo, isThumbnail: true } },
      },
    });
  }

  console.log(`Seeded 1 user and ${recipes.length} recipes`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());