import type { Listing } from "../market/catalog";
const stalls = [
  "Mango Lane",
  "Kaveri Greens",
  "The Red Cart",
  "Nandi Harvest",
  "Thota Fresh",
  "Banana Bell",
  "Banyan Basket",
  "Garden Gate",
  "Coconut Corner",
  "Little Mandi",
];
const streets = [
  "Pattanagere",
  "RV College Road",
  "Mailasandra",
  "Kengeri",
  "RR Nagar",
];
const names =
  "Tomatoes,Red onions,Potatoes,Carrots,Cucumbers,Bananas,Apples,Mangoes,Oranges,Green grapes,Spinach,Coriander,Mint,Curry leaves,Fenugreek,Green capsicum,Brinjal,Okra,Green beans,Cauliflower,Watermelon,Papaya,Guava,Lemons,Coconut".split(
    ",",
  );
export const sample: Listing[] = names.map((name, i) => {
  const v = [
    2, 3, 4, 7, 9, 5, 6, 0, 8, 5, 1, 4, 7, 9, 1, 2, 3, 4, 7, 9, 0, 5, 6, 8, 8,
  ][i];
  return {
    id: -i - 1,
    name,
    unit:
      i >= 10 && i < 15
        ? "bunch"
        : i === 23
          ? "4 pcs"
          : i === 24 || i === 19
            ? "piece"
            : "kg",
    price: [
      40, 48, 36, 60, 38, 56, 180, 140, 96, 120, 24, 16, 20, 10, 28, 88, 48, 68,
      84, 42, 30, 45, 80, 20, 36,
    ][i],
    discount: i % 3 === 0 ? 20 : 0,
    stock: 3 + ((i * 7) % 17),
    stall: stalls[v],
    area: streets[v % 5],
    category:
      i >= 10 && i < 15
        ? "Greens"
        : i < 5 || (i >= 15 && i < 20)
          ? "Vegetables"
          : "Fruit",
    lat: 12.923 - (v > 4 ? 0.006 : 0) + 0.001 * (v % 2),
    lng: 77.49 + (v % 5) * 0.006,
    state: v === 8 ? "Last known" : v % 3 === 0 ? "Moving" : "At stop",
    picture: "/produce/" + i + ".webp",
  };
});
