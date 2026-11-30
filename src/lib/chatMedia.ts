export type FamilySticker = {
  id: string;
  emoji: string;
  label: string;
  sublabel: string;
  bg: string;
  text: string;
};

export type FamilyGif = {
  id: string;
  label: string;
  category: "love" | "food" | "greet" | "cheer";
  url: string;
};

export const FAMILY_STICKERS: readonly FamilySticker[] = [
  {
    id: "ingat",
    emoji: "🙏",
    label: "Ingat palagi!",
    sublabel: "Take care",
    bg: "linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)",
    text: "#0369a1",
  },
  {
    id: "kumain",
    emoji: "🍽️",
    label: "Kumain ka na?",
    sublabel: "Have you eaten?",
    bg: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
    text: "#b45309",
  },
  {
    id: "mahal",
    emoji: "❤️",
    label: "Mahal kita!",
    sublabel: "Love you",
    bg: "linear-gradient(135deg, #ffe4e6 0%, #fecdd3 100%)",
    text: "#be123c",
  },
  {
    id: "miss",
    emoji: "🤗",
    label: "Miss you!",
    sublabel: "Big hug",
    bg: "linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)",
    text: "#6d28d9",
  },
  {
    id: "morning",
    emoji: "☀️",
    label: "Good morning!",
    sublabel: "Magandang umaga",
    bg: "linear-gradient(135deg, #ffedd5 0%, #fed7aa 100%)",
    text: "#c2410c",
  },
  {
    id: "night",
    emoji: "🌙",
    label: "Good night!",
    sublabel: "Sleep well",
    bg: "linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)",
    text: "#3730a3",
  },
  {
    id: "pahinga",
    emoji: "🛋️",
    label: "Pahinga muna",
    sublabel: "Get some rest",
    bg: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)",
    text: "#15803d",
  },
  {
    id: "proud",
    emoji: "🌟",
    label: "Proud of you!",
    sublabel: "Kaya mo yan!",
    bg: "linear-gradient(135deg, #fef9c3 0%, #fde047 100%)",
    text: "#854d0e",
  },
];

export const FAMILY_GIFS: readonly FamilyGif[] = [
  {
    id: "hug",
    label: "Warm Hug",
    category: "love",
    url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2x0aXl0M2k5ZGN6Z3Q5bGN6eXJtZzM5Y2d6aWRqOHQ1NnZ4c2VqNyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3oEdv4hwWTzBhWvaU0/giphy.gif",
  },
  {
    id: "wave",
    label: "Hello!",
    category: "greet",
    url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcnF3Z2E5cG44eGN2eTdrdTN1MHFwZm50cndpMWl3NmY0MGl5bnE3bCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/ASd0Ukj0y3qMM/giphy.gif",
  },
  {
    id: "heart",
    label: "Sending Love",
    category: "love",
    url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaXh6a2d0M2ZreThsc2F3OW41NW9lcnJ1OHV3cWN6YXM5Nm4xZzJ2MyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/26BRv0ThflsHCqDrG/giphy.gif",
  },
  {
    id: "coffee",
    label: "Kape Time",
    category: "food",
    url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExY3h2emZ4OHF3MG1zMHR5cHR0bnF1Y2N2b29nY2M3dTVlN3Q0cXhzMyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3oriO04qxVReM5rJGM/giphy.gif",
  },
  {
    id: "cheer",
    label: "Proud!",
    category: "cheer",
    url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExbGZqZ3l1bGR3YzI3N3Y4MnF4M3lxbXh3Y3l1NWZqNW80ZDFwN2J2MSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/111ebonMs90YLu/giphy.gif",
  },
  {
    id: "eating",
    label: "Kain na!",
    category: "food",
    url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExbW55bmZqbm00am1nNWk4cWJ1dnU4a2F4dzM2OXJ4Z3p1emI5Zm9yNyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3o7TKMt1VVNkHV2PaE/giphy.gif",
  },
];

export const CHAT_QUICK_REPLIES = [
  "Kumusta?",
  "Kumain ka na?",
  "Ingat palagi!",
  "Tawag ako later",
] as const;

export function getStickerById(id?: string): FamilySticker | undefined {
  if (!id) return undefined;
  return FAMILY_STICKERS.find((s) => s.id === id);
}
