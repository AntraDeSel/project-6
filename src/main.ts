import './style.css';
import { API_BASE_URL, createBookingApi, ROOMS } from './api';
import { sortBookings, validateBooking } from './booking-logic';
import { initApp } from './loading';
import { createTemporaryMessage } from './temporary-message';
import { AppState, Booking } from './types';
import { initStaticControls, readBookingForm, renderScreen, showErrorToast } from './ui';

const api = createBookingApi();
const errorNotice = createTemporaryMessage(3500, showErrorToast);

let state: AppState = { status: 'loading' };
let selectedFilter = 'all';

function publish(next: AppState): void {
    state = next.status === 'ready'
        ? { ...next, bookings: sortBookings(next.bookings) }
        : next;
    renderScreen(state, selectedFilter);
}

function updateBookings(bookings: Booking[]): void {
    publish({ status: 'ready', rooms: ROOMS, bookings });
}

const reload = () => initApp(api, publish);

// Инициализация контролов и обработчиков один раз при старте
initStaticControls(ROOMS, Boolean(API_BASE_URL));

document.getElementById('reload-btn')?.addEventListener('click', reload);

const filterSelect = document.getElementById('room-filter') as HTMLSelectElement;
filterSelect.addEventListener('change', () => {
    selectedFilter = filterSelect.value;
    renderScreen(state, selectedFilter);
});

const form = document.getElementById('booking-form') as HTMLFormElement;
const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement;

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.status !== 'ready') return;

    try {
        const input = readBookingForm(form);
        validateBooking(input, state.bookings);

        submitBtn.disabled = true;
        const created = await api.create(input);
        updateBookings([...state.bookings, created]);
        errorNotice.clear();
    } catch (err) {
        errorNotice.show(err);
    } finally {
        submitBtn.disabled = false;
    }
});

// Делегирование клика по кнопке "Отменить" в списке
document.getElementById('booking-list')?.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-delete-id]');
    if (!btn || state.status !== 'ready') return;

    const id = btn.dataset.deleteId!;
    btn.disabled = true;

    try {
        await api.remove(id);
        updateBookings(state.bookings.filter((b) => b.id !== id));
    } catch (err) {
        btn.disabled = false;
        errorNotice.show(err);
    }
});

void reload();
