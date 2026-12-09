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
    startDate: string; // "YYYY-MM-DD"
    endDate: string;   // "YYYY-MM-DD"
    startTime: string; // "HH:MM"
    endTime: string;   // "HH:MM"
}

export type CreateBookingInput = Omit<Booking, 'id'>;

export type AppState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; rooms: Room[]; bookings: Booking[] };

export interface BookingSource {
    load(): Promise<Booking[]>;
    create(input: CreateBookingInput): Promise<Booking>;
    remove(id: string): Promise<void>;
}
