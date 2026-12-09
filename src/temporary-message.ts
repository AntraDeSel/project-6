export interface TemporaryMessage {
    show(error: unknown): void;
    clear(): void;
}

export function createTemporaryMessage(
    clearAfterMs: number,
    publish: (message: string) => void
): TemporaryMessage {
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const stopTimer = () => {
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
    };

    return {
        show(error: unknown) {
            stopTimer();
            const text = error instanceof Error ? error.message : 'Неизвестная ошибка';
            publish(text);
            timerId = setTimeout(() => {
                timerId = null;
                publish('');
            }, clearAfterMs);
        },
        clear() {
            stopTimer();
            publish('');
        },
    };
}
