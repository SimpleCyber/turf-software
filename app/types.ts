export type SportType = "FOOTBALL" | "CRICKET" | "BADMINTON";

export type Booking = {
  id: string | number;
  userId?: string;
  userName?: string;
  userPhone?: string;
  sport: string;
  startTime: number; // hour (0-23)
  endTime: number;
  startTimestamp?: number;
  endTimestamp?: number;
  amount?: number;
  courtId?: string;
  court?: 1 | 2;
  date: string; // YYYY-MM-DD
  status?: string;
  totalAmount?: number;
  reservationFee?: number;
  remainingAmount?: number;
  isRemainingPaid?: boolean;
  userPhotoURL?: string;
  isAdminBooking?: boolean;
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
