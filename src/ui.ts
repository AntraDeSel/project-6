import { AppState, Booking, CreateBookingInput, Room } from './types';

const viewLoading = document.getElementById('view-loading')!;
const viewError = document.getElementById('view-error')!;
const viewReady = document.getElementById('view-ready')!;

const loadErrorText = document.getElementById('load-error-text')!;
const toastEl = document.getElementById('toast-error')!;
const sourceBadge = document.getElementById('source-badge')!;

const roomSelect = document.getElementById('roomId') as HTMLSelectElement;
const filterSelect = document.getElementById('room-filter') as HTMLSelectElement;
const startDateInput = document.getElementById('startDate') as HTMLInputElement;
const endDateInput = document.getElementById('endDate') as HTMLInputElement;
const startTimeSelect = document.getElementById('startTime') as HTMLSelectElement;
const endTimeSelect = document.getElementById('endTime') as HTMLSelectElement;

const countEl = document.getElementById('bookings-count')!;
const emptyEl = document.getElementById('empty-state')!;
const listEl = document.getElementById('booking-list')!;

/** Генерирует конечный список слотов с 08:00 до 21:00 с шагом 30 минут (без бесконечной прокрутки) */
function populateTimeSlots(select: HTMLSelectElement, defaultValue: string): void {
    select.replaceChildren();
    for (let totalMinutes = 8 * 60; totalMinutes <= 21 * 60; totalMinutes += 30) {
        const hour = Math.floor(totalMinutes / 60);
        const min = totalMinutes % 60;
        const label = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        select.add(new Option(label, label, false, label === defaultValue));
    }
}



export function initStaticControls(rooms: Room[], isRemoteApi: boolean): void {
    sourceBadge.textContent = isRemoteApi ? 'REST API (MockAPI)' : 'LocalStorage БД';

    const today = new Date().toISOString().slice(0, 10);
    startDateInput.value = today;
    endDateInput.value = today;

    // Если дата начала сдвинулась вперёд дальше даты окончания — подтягиваем дату окончания
    startDateInput.addEventListener('change', () => {
        if (endDateInput.value < startDateInput.value) {
        endDateInput.value = startDateInput.value;
        }
    });

    populateTimeSlots(startTimeSelect, '10:00');
    populateTimeSlots(endTimeSelect, '11:00');

    roomSelect.replaceChildren();
    filterSelect.length = 1;

    for (const room of rooms) {
        roomSelect.add(new Option(`${room.name} (до ${room.capacity} чел. • ${room.equipment})`, room.id));
        filterSelect.add(new Option(room.name, room.id));
    }
}

export function showErrorToast(message: string): void {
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
        startTime: String(fd.get('startTime') ?? ''),
        endTime: String(fd.get('endTime') ?? ''),
    };
}

export function renderScreen(state: AppState, selectedRoomId: string): void {
    viewLoading.hidden = state.status !== 'loading';
    viewError.hidden = state.status !== 'error';
    viewReady.hidden = state.status !== 'ready';

    if (state.status === 'error') {
        loadErrorText.textContent = state.message;
        return;
    }

    if (state.status !== 'ready') return;

    const roomById = new Map(state.rooms.map((r) => [r.id, r.name]));
    const visible =
        selectedRoomId === 'all'
        ? state.bookings
        : state.bookings.filter((b) => b.roomId === selectedRoomId);

    countEl.textContent = String(visible.length);
    emptyEl.hidden = visible.length > 0;
    listEl.replaceChildren(...visible.map((b) => createBookingItem(b, roomById.get(b.roomId))));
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
