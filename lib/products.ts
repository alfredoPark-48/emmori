import type { Product } from "./types";

export const PRODUCTS: Product[] = [
  {
    id: "classic",
    name: "Classic Matcha Latte",
    category: "Matcha",
    desc: "Matcha suave con leche cremosa y hielo.",
    price: 75,
    tag: "BEST SELLER",
    tone: "matcha",
  },
  {
    id: "strawberry",
    name: "Strawberry Matcha",
    category: "Especiales",
    desc: "Matcha con un toque dulce de fresa.",
    price: 89,
    tag: "A LITTLE SWEET",
    tone: "strawberry",
  },
  {
    id: "vanilla",
    name: "Vanilla Matcha",
    category: "Matcha",
    desc: "Matcha frío con notas delicadas de vainilla.",
    price: 85,
    tag: "SOFT & SMOOTH",
    tone: "vanilla",
  },
  {
    id: "coco",
    name: "Coco Matcha",
    category: "Especiales",
    desc: "Matcha con un toque tropical de coco.",
    price: 89,
    tag: "TROPICAL MOOD",
    tone: "coco",
  },
];

export const productById = (id: string): Product | undefined =>
  PRODUCTS.find((p) => p.id === id);
