import './style.css';
import { API_BASE_URL, createBookingApi, ROOMS } from './api';
import { sortBookings, validateBooking } from './booking-logic';
import { initApp } from './loading';
import { applyTheme, getSavedTheme, getSavedUser, loginUser, logoutUser } from './session';
import { createTemporaryMessage } from './temporary-message';
import { AppState, Booking, ThemeMode, UserSession } from './types';
import {
    fillFormForEdit,
    initStaticControls,
    readBookingForm,
    renderAuth,
    renderScreen,
    resetFormMode,
    showErrorToast,
    updateThemeButton,
} from './ui';

const api = createBookingApi();
const errorNotice = createTemporaryMessage(3500, showErrorToast);

let currentTheme: ThemeMode = getSavedTheme();
let currentUser: UserSession | null = getSavedUser();
let state: AppState = { status: 'loading' };
let selectedFilter = 'all';
let editingBookingId: string | null = null;

function publish(next: AppState): void {
    state =
        next.status === 'ready' ? { ...next, bookings: sortBookings(next.bookings) } : next;
    if (currentUser) {
        renderScreen(state, selectedFilter, editingBookingId);
    }
}

function updateBookings(bookings: Booking[]): void {
    publish({ status: 'ready', rooms: ROOMS, bookings });
}

const reload = () => initApp(api, publish);

applyTheme(currentTheme);
updateThemeButton(currentTheme);
initStaticControls(ROOMS, Boolean(API_BASE_URL));

document.getElementById('theme-toggle')?.addEventListener('click', () => {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(currentTheme);
    updateThemeButton(currentTheme);
});

const authForm = document.getElementById('auth-form') as HTMLFormElement;
authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(authForm);
    try {
        currentUser = loginUser(
        String(fd.get('authName') ?? ''),
        String(fd.get('authPassword') ?? '')
        );
        renderAuth(currentUser);
        resetFormMode(currentUser.name);
        void reload();
    } catch (err) {
        renderAuth(null, err instanceof Error ? err.message : 'Ошибка входа');
    }
});

document.getElementById('logout-btn')?.addEventListener('click', () => {
    logoutUser();
    currentUser = null;
    editingBookingId = null;
    renderAuth(null);
});

document.getElementById('reload-btn')?.addEventListener('click', reload);

const filterSelect = document.getElementById('room-filter') as HTMLSelectElement;
filterSelect.addEventListener('change', () => {
    selectedFilter = filterSelect.value;
    renderScreen(state, selectedFilter, editingBookingId);
});

document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
    editingBookingId = null;
    resetFormMode(currentUser?.name ?? '');
    renderScreen(state, selectedFilter, editingBookingId);
});

const form = document.getElementById('booking-form') as HTMLFormElement;
const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement;

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.status !== 'ready') return;

    try {
        const input = readBookingForm(form);
        validateBooking(input, state.bookings, editingBookingId ?? undefined);

        submitBtn.disabled = true;

        if (editingBookingId) {
        const updated = await api.update(editingBookingId, input);
        updateBookings(state.bookings.map((b) => (b.id === updated.id ? updated : b)));
        editingBookingId = null;
        } else {
        const created = await api.create(input);
        updateBookings([...state.bookings, created]);
        }

        resetFormMode(currentUser?.name ?? '');
        errorNotice.clear();
    } catch (err) {
        errorNotice.show(err);
    } finally {
        submitBtn.disabled = false;
    }
});

document.getElementById('booking-list')?.addEventListener('click', async (e) => {
    if (state.status !== 'ready') return;
    const target = e.target as HTMLElement;

    const editBtn = target.closest<HTMLButtonElement>('[data-edit-id]');
    if (editBtn) {
        const booking = state.bookings.find((b) => b.id === editBtn.dataset.editId);
        if (!booking) return;
        editingBookingId = booking.id;
        fillFormForEdit(booking);
        renderScreen(state, selectedFilter, editingBookingId);
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
    }

    const delBtn = target.closest<HTMLButtonElement>('[data-delete-id]');
    if (delBtn) {
        const id = delBtn.dataset.deleteId!;
        delBtn.disabled = true;
        try {
        await api.remove(id);
        if (editingBookingId === id) {
            editingBookingId = null;
            resetFormMode(currentUser?.name ?? '');
        }
        updateBookings(state.bookings.filter((b) => b.id !== id));
        } catch (err) {
        delBtn.disabled = false;
        errorNotice.show(err);
        }
    }
});

renderAuth(currentUser);
if (currentUser) {
    resetFormMode(currentUser.name);
    void reload();
}
