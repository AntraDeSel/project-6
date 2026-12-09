export interface Room {
    id: string;
    name: string;
    capacity: number;
    equipment: string;
}

export interface Booking {
    id: string;
    roomId: string;
    userName: string;
    title: string;
    comment: string;   // необязательный комментарий
    startDate: string; // "YYYY-MM-DD"
    endDate: string;   // "YYYY-MM-DD"
    startTime: string; // "HH:MM"
    endTime: string;   // "HH:MM"
}

export type CreateBookingInput = Omit<Booking, 'id'>;

export interface UserSession {
    name: string;
    password: string;
}

export type ThemeMode = 'light' | 'dark';

export type AppState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; rooms: Room[]; bookings: Booking[] };

export interface BookingSource {
    load(): Promise<Booking[]>;
    create(input: CreateBookingInput): Promise<Booking>;
    update(id: string, input: CreateBookingInput): Promise<Booking>;
    remove(id: string): Promise<void>;
}
