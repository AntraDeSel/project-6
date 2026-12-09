import { addBooking, removeBooking } from './booking-logic';
import { createLocalStorageRepository } from './storage';
import { createTemporaryMessage } from './temporary-message';
import { AppState, Booking, Room } from './types';

const appEl = document.getElementById('app')!;
const repository = createLocalStorageRepository(300);

let currentRooms: Room[] = [];
let currentBookings: Booking[] = [];
let errorText = '';

const errorBanner = createTemporaryMessage(3500, (msg) => {
    errorText = msg;
    const bannerEl = document.getElementById('error-banner');
    if (bannerEl) {
        bannerEl.textContent = errorText;
        bannerEl.hidden = !errorText;
    }
});

function render(state: AppState) {
    if (state.status === 'loading') {
        appEl.innerHTML = `<p class="status">Загрузка расписания переговорных...</p>`;
        return;
    }

    if (state.status === 'error') {
        appEl.innerHTML = `
            <div class="error-box">
            <p>${state.message}</p>
            <button id="retry-btn">Повторить загрузку</button>
        </div>
    `;
    document.getElementById('retry-btn')?.addEventListener('click', loadData);
    return;
    }

    const roomMap = new Map(state.rooms.map((r) => [r.id, r.name]));

    appEl.innerHTML = `
        <h1>Бронирование переговорных</h1>
        <div id="error-banner" class="alert" ${errorText ? '' : 'hidden'}>${errorText}</div>

    <form id="booking-form" class="card">
        <label>
            Переговорная:
            <select name="roomId" required>
                ${state.rooms.map((r) => `<option value="${r.id}">${r.name}</option>`).join('')}
            </select>
        </label>
        <label>
            Сотрудник:
            <input type="text" name="userName" placeholder="Иван Иванов" required />
        /label>
        <label>
            Начало:
            <input type="time" name="startTime" value="10:00" required />
        </label>
        <label>
            Окончание:
            <input type="time" name="endTime" value="11:00" required />
        </label>
        <button type="submit">Забронировать</button>
    </form>

    <h2>Активные бронирования (${state.bookings.length})</h2>
    ${
        state.bookings.length === 0
            ? '<p>Бронирований пока нет.</p>'
            : `<ul class="booking-list">
            ${state.bookings
                .map(
                    (b) => `
                <li>
                    <span>
                        <strong>${b.startTime}–${b.endTime}</strong> |
                        ${roomMap.get(b.roomId) ?? b.roomId} — ${b.userName}
                    </span>
                    <button data-cancel-id="${b.id}">Отменить</button>
                </li>`
                )
                .join('')}
            </ul>`
        }
    `;

    attachHandlers();
}

function attachHandlers() {
    const form = document.getElementById('booking-form') as HTMLFormElement | null;
    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);

        try {
            const updated = addBooking(
            {
                roomId: String(fd.get('roomId') ?? ''),
                userName: String(fd.get('userName') ?? ''),
                startTime: String(fd.get('startTime') ?? ''),
                endTime: String(fd.get('endTime') ?? ''),
            },
            currentBookings
        );

        await repository.saveBookings(updated);
        currentBookings = updated;
        errorBanner.clear();
        render({ status: 'ready', rooms: currentRooms, bookings: currentBookings });
        } catch (err) {
            errorBanner.show(err);
        }
    });

    document.querySelectorAll<HTMLButtonElement>('[data-cancel-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.cancelId!;
            try {
                const updated = removeBooking(id, currentBookings);
                await repository.saveBookings(updated);
                currentBookings = updated;
                render({ status: 'ready', rooms: currentRooms, bookings: currentBookings });
            } catch (err) {
                errorBanner.show(err);
            }
        });
    });
}

async function loadData() {
    render({ status: 'loading' });
    try {
        const data = await repository.loadAll();
        currentRooms = data.rooms;
        currentBookings = data.bookings;
        render({ status: 'ready', rooms: currentRooms, bookings: currentBookings });
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Сбой загрузки данных';
        render({ status: 'error', message });
    }
}

loadData();
