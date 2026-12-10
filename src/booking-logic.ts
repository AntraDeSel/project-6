import { ROOMS } from './api';
import { buildUserId } from './session';
import { Booking, CreateBookingInput, RepeatMode, UserSession } from './types';

const ADMIN_USER_NAME = 'тыры-пыры';

export function isAdminUser(user: UserSession | null): boolean {
    if (!user) return false;
    return user.name.trim().toLowerCase() === ADMIN_USER_NAME;
}

export function canManageBooking(booking: Booking, user: UserSession | null): boolean {
    if (!user) return false;
    if (isAdminUser(user)) return true;

    const bookingOwnerId = booking.userId?.trim() || buildUserId(booking.userName);
    return bookingOwnerId === user.userId;
}

export function getLocalDateString(yearsOffset = 0): string {
    const d = new Date();
    d.setFullYear(d.getFullYear() + yearsOffset);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function toTimestamp(dateStr: string, timeStr: string): number {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!dateMatch || !timeMatch) return NaN;

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]) - 1;
    const day = Number(dateMatch[3]);
    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);

    const date = new Date(year, month, day, hours, minutes, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
        return NaN;
    }
    return date.getTime();
}

export function timeToMinutes(timeStr: string): number {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!match) return NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

export function isOverlapping(startA: number, endA: number, startB: number, endB: number): boolean {
    return startA < endB && endA > startB;
}

function parseYmdToDate(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
}

function formatDateToYmd(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function expandBookingIntervals(
    b: Pick<Booking, 'startDate' | 'endDate' | 'startTime' | 'endTime' | 'repeatMode' | 'weekdays'>
): Array<{ date: string; startTs: number; endTs: number }> {
    if (b.repeatMode === 'continuous' || b.startDate === b.endDate) {
        const startTs = toTimestamp(b.startDate, b.startTime);
        const endTs = toTimestamp(b.endDate, b.endTime);
        return Number.isNaN(startTs) || Number.isNaN(endTs) ? [] : [{ date: b.startDate, startTs, endTs }];
    }

    const allowedDays = b.repeatMode === 'weekdays' ? [1, 2, 3, 4, 5] : b.weekdays;
    const result: Array<{ date: string; startTs: number; endTs: number }> = [];

    const cur = parseYmdToDate(b.startDate);
    const end = parseYmdToDate(b.endDate);

    while (cur <= end) {
        if (allowedDays.includes(cur.getDay())) {
            const dateStr = formatDateToYmd(cur);
            const startTs = toTimestamp(dateStr, b.startTime);
            const endTs = toTimestamp(dateStr, b.endTime);
            if (!Number.isNaN(startTs) && !Number.isNaN(endTs) && startTs < endTs) {
                result.push({ date: dateStr, startTs, endTs });
            }
        }
        cur.setDate(cur.getDate() + 1);
    }

    return result;
}

export function occursOnDate(booking: Booking, dateStr: string): boolean {
    if (dateStr < booking.startDate || dateStr > booking.endDate) return false;
    if (booking.repeatMode === 'continuous' || booking.startDate === booking.endDate) return true;

    const dayOfWeek = parseYmdToDate(dateStr).getDay();
    if (booking.repeatMode === 'weekdays') {
        return dayOfWeek >= 1 && dayOfWeek <= 5;
    }
    return booking.weekdays.includes(dayOfWeek);
}

export function isRoomAvailable(
    roomId: string,
    candidate: Omit<CreateBookingInput, 'roomId' | 'userId' | 'userName' | 'title' | 'comment'>,
    existing: Booking[],
    ignoreBookingId?: string
): boolean {
    const newIntervals = expandBookingIntervals(candidate);
    if (newIntervals.length === 0) return true;

    const sameRoom = existing.filter((b) => b.roomId === roomId && b.id !== ignoreBookingId);
    for (const item of sameRoom) {
        const existingIntervals = expandBookingIntervals(item);
        for (const a of newIntervals) {
            for (const b of existingIntervals) {
                if (isOverlapping(a.startTs, a.endTs, b.startTs, b.endTs)) {
                    return false;
                }
            }
        }
    }
    return true;
}

export function validateBooking(
    input: CreateBookingInput,
    existing: Booking[],
    ignoreBookingId?: string
): void {
    if (!input.roomId || !ROOMS.some((r) => r.id === input.roomId)) {
        throw new Error('Выбрана несуществующая переговорная комната.');
    }
    if (!input.userId.trim()) throw new Error('Не определён идентификатор пользователя.');
    if (!input.userName.trim()) throw new Error('Укажите ваше имя.');
    if (!input.title.trim()) throw new Error('Укажите тему встречи.');
    if (!input.startDate || !input.endDate) throw new Error('Укажите даты начала и окончания.');

    const startTs = toTimestamp(input.startDate, input.startTime);
    const endTs = toTimestamp(input.endDate, input.endTime);

    if (Number.isNaN(startTs) || Number.isNaN(endTs)) {
        throw new Error('Введите корректное время в формате ЧЧ:ММ (от 00:00 до 23:59).');
    }

    const todayStr = getLocalDateString(0);
    const maxDateStr = getLocalDateString(5);

    if (input.startDate < todayStr || startTs < Date.now()) {
        throw new Error('Нельзя забронировать переговорную в прошлом.');
    }

    if (input.startDate > maxDateStr || input.endDate > maxDateStr) {
        throw new Error(`Бронирование доступно только на ближайшие 5 лет (до ${maxDateStr}).`);
    }

    if (input.endDate < input.startDate) {
        throw new Error('Дата окончания не может быть раньше даты начала.');
    }

    if (input.repeatMode !== 'continuous' && input.startDate !== input.endDate) {
        if (timeToMinutes(input.startTime) >= timeToMinutes(input.endTime)) {
            throw new Error('Для повторяющихся встреч время окончания должно быть позже времени начала.');
        }
        if (input.repeatMode === 'custom' && input.weekdays.length === 0) {
            throw new Error('Выберите хотя бы один день недели для повторения.');
        }
        if (expandBookingIntervals(input).length === 0) {
            throw new Error('В выбранном диапазоне дат нет ни одного подходящего дня недели.');
        }
    } else if (startTs >= endTs) {
        throw new Error('Момент окончания должен быть позже момента начала.');
    }

    const newIntervals = expandBookingIntervals(input);
    const sameRoom = existing.filter((b) => b.roomId === input.roomId && b.id !== ignoreBookingId);

    for (const b of sameRoom) {
        const existingIntervals = expandBookingIntervals(b);
        for (const a of newIntervals) {
            for (const slot of existingIntervals) {
                if (isOverlapping(a.startTs, a.endTs, slot.startTs, slot.endTs)) {
                    throw new Error(
                        `Конфликт ${a.date} (${input.startTime}–${input.endTime}) с бронью «${b.title}» (${b.userName}).`
                    );
                }
            }
        }
    }
}

export function sortBookings(bookings: Booking[]): Booking[] {
    return [...bookings].sort(
        (a, b) => toTimestamp(a.startDate, a.startTime) - toTimestamp(b.startDate, b.startTime)
    );
}

const DAY_NAMES: Record<number, string> = {
    1: 'Пн',
    2: 'Вт',
    3: 'Ср',
    4: 'Чт',
    5: 'Пт',
    6: 'Сб',
    0: 'Вс',
};

export function formatRepeatBadge(mode: RepeatMode, weekdays: number[]): string {
    if (mode === 'weekdays') return 'Пн–Пт';
    if (mode === 'custom' && weekdays.length > 0) {
        const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => weekdays.includes(d));
        return `По: ${ordered.map((d) => DAY_NAMES[d]).join(', ')}`;
    }
    return '';
}
