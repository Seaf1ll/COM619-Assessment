
export interface RecipeRow {
  id: number;
  cuisine: string;
  name: string;
  minutes: number;
  photos: { url: string }[];
  _count: { likes: number };
}

export interface RecipeSummary {
  id: number;
  cuisine: string;
  name: string;
  photo: string;
  minutes: number;
  likes: number;
}

export function toRecipeSummary(row: RecipeRow): RecipeSummary {
  return {
    id: row.id,
    cuisine: row.cuisine,
    name: row.name,
    photo: row.photos[0]?.url ?? "",
    minutes: row.minutes,
    likes: row._count.likes,
  };
}