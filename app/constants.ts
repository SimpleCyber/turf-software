import { Turf, Category } from "./types";

export const CATEGORIES: Category[] = [
  { name: "Football", image: "/football_header.png", trending: false },
  { name: "Cricket", image: "/cricket_header.png", trending: false },
  { name: "Badminton", image: "/badminton_header.png", trending: true },
];

export const TURFS: Turf[] = [
  {
    id: 1,
    name: "Football Arena",
    sport: "Football",
    location: "Plot 12, Road 5, Dhanmondi",
    price: 400,
    duration: "hour",
    rating: 4.8,
    image: "/football_turf.png",
  },
  {
    id: 2,
    name: "Badminton Court",
    sport: "Badminton",
    location: "Plot 12, Road 5, Dhanmondi",
    price: 300,
    duration: "hour",
    rating: 4.5,
    image: "/badminton_turf.png",
  },
  {
    id: 3,
    name: "Cricket Ground",
    sport: "Cricket",
    location: "Plot 12, Road 5, Dhanmondi",
    price: 400,
    duration: "hour",
    rating: 4.9,
    image: "/cricket_header.png",
  },
];
