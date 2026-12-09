import { getLocalDateString } from './booking-logic';
import { AppState, Booking, CreateBookingInput, Room } from './types';

const viewLoading = document.getElementById('view-loading');
const viewError = document.getElementById('view-error');
const viewReady = document.getElementById('view-ready');

const loadErrorText = document.getElementById('load-error-text');
const toastEl = document.getElementById('toast-error');
const sourceBadge = document.getElementById('source-badge');

const roomSelect = document.getElementById('roomId') as HTMLSelectElement | null;
const filterSelect = document.getElementById('room-filter') as HTMLSelectElement | null;
const startDateInput = document.getElementById('startDate') as HTMLInputElement | null;
const endDateInput = document.getElementById('endDate') as HTMLInputElement | null;
const startTimeInput = document.getElementById('startTime') as HTMLInputElement | null;
const endTimeInput = document.getElementById('endTime') as HTMLInputElement | null;
const timeDatalist = document.getElementById('time-options') as HTMLDataListElement | null;

const countEl = document.getElementById('bookings-count');
const emptyEl = document.getElementById('empty-state');
const listEl = document.getElementById('booking-list');

/** Заполняет подсказки времени с 00:00 до 23:30 (шаг 30 мин) + 23:59 */
function populateTimeDatalist(): void {
    if (!timeDatalist) return;
    timeDatalist.replaceChildren();
    for (let totalMinutes = 0; totalMinutes < 24 * 60; totalMinutes += 30) {
        const hour = Math.floor(totalMinutes / 60);
        const min = totalMinutes % 60;
        const label = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        timeDatalist.append(new Option(label, label));
    }
    timeDatalist.append(new Option('23:59', '23:59'));
}

/** Приводит ручной ввод вроде "9:5" или "0930" к аккуратному "09:05" / "09:30" при потере фокуса */
function attachTimeMask(input: HTMLInputElement | null): void {
    if (!input) return;
    input.addEventListener('blur', () => {
        const raw = input.value.trim();
        const digitsOnly = /^(\d{1,2})(\d{2})$/.exec(raw);
        if (digitsOnly) {
        input.value = `${digitsOnly[1].padStart(2, '0')}:${digitsOnly[2]}`;
        return;
        }
        const colonFormat = /^(\d{1,2}):(\d{1,2})$/.exec(raw);
        if (colonFormat) {
        input.value = `${colonFormat[1].padStart(2, '0')}:${colonFormat[2].padStart(2, '0')}`;
        }
    });
}

export function initStaticControls(rooms: Room[], isRemoteApi: boolean): void {
    if (sourceBadge) {
        sourceBadge.textContent = isRemoteApi ? 'REST API (MockAPI)' : 'LocalStorage БД';
    }

    const today = getLocalDateString(0);
    const maxDate = getLocalDateString(5);

    if (startDateInput && endDateInput) {
        startDateInput.min = today;
        startDateInput.max = maxDate;
        startDateInput.value = today;

        endDateInput.min = today;
        endDateInput.max = maxDate;
        endDateInput.value = today;

        startDateInput.addEventListener('change', () => {
        endDateInput.min = startDateInput.value || today;
        if (endDateInput.value < startDateInput.value) {
            endDateInput.value = startDateInput.value;
        }
        });
    }

    populateTimeDatalist();
    attachTimeMask(startTimeInput);
    attachTimeMask(endTimeInput);

    if (roomSelect) {
        roomSelect.replaceChildren();
        for (const room of rooms) {
        roomSelect.add(new Option(`${room.name} (до ${room.capacity} чел. • ${room.equipment})`, room.id));
        }
    }

    if (filterSelect) {
        filterSelect.length = 1;
        for (const room of rooms) {
        filterSelect.add(new Option(room.name, room.id));
        }
    }
}

export function showErrorToast(message: string): void {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle('visible', Boolean(message));
}

export function readBookingForm(form: HTMLFormElement): CreateBookingInput {
    const fd = new FormData(form);
    return {
        roomId: String(fd.get('roomId') ?? ''),
        title: String(fd.get('title') ?? '').trim(),
        userName: String(fd.get('userName') ?? '').trim(),
        startDate: String(fd.get('startDate') ?? ''),
        endDate: String(fd.get('endDate') ?? ''),
        startTime: String(fd.get('startTime') ?? '').trim(),
        endTime: String(fd.get('endTime') ?? '').trim(),
    };
}

export function renderScreen(state: AppState, selectedRoomId: string): void {
    if (viewLoading) viewLoading.hidden = state.status !== 'loading';
    if (viewError) viewError.hidden = state.status !== 'error';
    if (viewReady) viewReady.hidden = state.status !== 'ready';

    if (state.status === 'error') {
        if (loadErrorText) loadErrorText.textContent = state.message;
        return;
    }

    if (state.status !== 'ready') return;

    const roomById = new Map(state.rooms.map((r) => [r.id, r.name]));
    const visible =
        selectedRoomId === 'all'
        ? state.bookings
        : state.bookings.filter((b) => b.roomId === selectedRoomId);

    if (countEl) countEl.textContent = String(visible.length);
    if (emptyEl) emptyEl.hidden = visible.length > 0;
    if (listEl) {
        listEl.replaceChildren(...visible.map((b) => createBookingItem(b, roomById.get(b.roomId))));
    }
}

function createBookingItem(booking: Booking, roomName?: string): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'booking-item';

    const info = document.createElement('div');
    info.className = 'booking-info';

    const top = document.createElement('div');
    top.className = 'booking-top';

    const roomTag = document.createElement('span');
    roomTag.className = 'room-tag';
    roomTag.textContent = roomName ?? booking.roomId;

    const timeTag = document.createElement('span');
    timeTag.className = 'time-tag';
    timeTag.textContent =
        booking.startDate === booking.endDate
        ? `${booking.startDate} · ${booking.startTime}–${booking.endTime}`
        : `${booking.startDate} ${booking.startTime} → ${booking.endDate} ${booking.endTime}`;

    top.append(roomTag, timeTag);

    const title = document.createElement('div');
    title.className = 'booking-title';
    title.textContent = booking.title;

    const author = document.createElement('div');
    author.className = 'booking-author';
    author.textContent = `Организатор: ${booking.userName}`;

    info.append(top, title, author);

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-danger';
    cancelBtn.dataset.deleteId = booking.id;
    cancelBtn.textContent = 'Отменить';

    li.append(info, cancelBtn);
    return li;
}
