export interface Room {
    id: string;
    name: string;
    capacity: number;
    equipment: string;
}

export type RepeatMode = 'continuous' | 'weekdays' | 'custom';

export interface Booking {
    id: string;
    roomId: string;
    userId: string;
    userName: string;
    title: string;
    comment: string;
    startDate: string;   // "YYYY-MM-DD"
    endDate: string;     // "YYYY-MM-DD"
    startTime: string;   // "HH:MM"
    endTime: string;     // "HH:MM"
    repeatMode: RepeatMode;
    weekdays: number[];  // 1=Пн, 2=Вт, 3=Ср, 4=Чт, 5=Пт, 6=Сб, 0=Вс
}

export type CreateBookingInput = Omit<Booking, 'id'>;

export interface UserSession {
    userId: string;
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
