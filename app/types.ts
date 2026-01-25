export type Booking = {
  id: number;
  sport: string;
  startTime: number; // hour (0-23)
  endTime: number;
  amount: number;
  court?: 1 | 2;
  date: string; // YYYY-MM-DD
};

export type Turf = {
  id: number;
  name: string;
  sport: string;
  location: string;
  price: number;
  duration: string;
  rating: number;
  image: string;
};

export type Category = {
  name: string;
  image: string;
  trending: boolean;
};
