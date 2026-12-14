import { useEffect, useRef, useState } from 'react';
import { TuatController } from './controller';
import type { Motion } from './motions';

/** Connect to an existing form with typing(), ask() and the controlled mascot. */
export function useTuat(suspended = false) {
    const [motion, setMotion] = useState<Motion>('idle');
    const [controller] = useState(() => new TuatController(setMotion));
    const [paused, setPaused] = useState(false);
    const [automatic, setAutomatic] = useState(true);
    const [reduced, setReduced] = useState(false);
    const [pending, setPending] = useState(false);
    const request = useRef<AbortController | null>(null);

    useEffect(() => {
        const sync = () => controller.pause(suspended || paused || document.hidden);
        sync();
        document.addEventListener('visibilitychange', sync);
        return () => document.removeEventListener('visibilitychange', sync);
    }, [controller, paused, suspended]);

    useEffect(() => {
        const preference = matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => {
            setReduced(preference.matches);
            controller.setAuto(automatic && !preference.matches);
        };
        sync();
        preference.addEventListener('change', sync);
        return () => preference.removeEventListener('change', sync);
    }, [controller, automatic]);

    useEffect(
        () => () => {
            controller.dispose();
            request.current?.abort();
        },
        [controller],
    );

    function cancel() {
        request.current?.abort();
        request.current = null;
        setPending(false);
    }

    function typing(value: string) {
        cancel();
        setPaused(false);
        controller.typing(Boolean(value.trim()));
    }

    function play(next: Motion) {
        cancel();
        setPaused(false);
        controller.play(next);
    }

    async function ask<T>(
        send: (signal: AbortSignal) => Promise<T>,
        fulfilled: (result: T) => boolean = () => true,
    ): Promise<T | undefined> {
        request.current?.abort();
        const current = new AbortController();
        request.current = current;
        setPaused(false);
        setPending(true);
        controller.waiting();
        try {
            const result = await send(current.signal);
            if (current.signal.aborted) return;
            if (fulfilled(result)) controller.reply();
            else controller.play('confused');
            return result;
        } catch (error) {
            if (current.signal.aborted) return;
            controller.play('confused');
            throw error;
        } finally {
            if (request.current === current) {
                request.current = null;
                setPending(false);
            }
        }
    }

    return { motion, paused, setPaused, reduced, automatic, setAutomatic, pending, play, typing, ask };
}
