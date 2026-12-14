import { durationMs, type Motion } from './motions.ts';

const idleInterval = 45_000;
const sleepAfter = 180_000;

export class TuatController {
    private motion: Motion = 'idle';
    private automatic = true;
    private paused = false;
    private readonly notify: (motion: Motion) => void;
    private idleTime = 0;
    private nextAction = idleInterval;
    private remaining = Infinity;
    private timer?: ReturnType<typeof setTimeout>;
    private started = 0;

    constructor(notify: (motion: Motion) => void) {
        this.notify = notify;
    }

    private resetIdle() {
        this.idleTime = 0;
        this.nextAction = idleInterval;
    }

    play(motion: Motion, duration = durationMs[motion] ?? Infinity) {
        this.resetIdle();
        this.setMotion(motion, duration);
    }

    typing(hasText = true) {
        this.play(hasText ? 'listening' : 'idle');
    }

    waiting() {
        this.play('thinking', Infinity);
    }

    reply() {
        this.play('shyReply');
    }

    setAuto(value: boolean) {
        this.advance();
        this.automatic = value;
        this.resetIdle();
        this.schedule();
    }

    pause(value: boolean) {
        if (this.paused === value) return;
        this.advance();
        this.paused = value;
        this.schedule();
    }

    dispose() {
        clearTimeout(this.timer);
    }

    private setMotion(motion: Motion, duration: number) {
        this.motion = motion;
        this.remaining = duration;
        this.notify(motion);
        this.schedule();
    }

    private advance() {
        if (this.paused) return;
        const elapsed = performance.now() - this.started;
        this.remaining -= elapsed;
        this.idleTime += elapsed;
    }

    private schedule() {
        clearTimeout(this.timer);
        if (this.paused) return;
        this.started = performance.now();
        const waiting = this.motion === 'idle' && this.automatic;
        const delay = waiting ? this.nextAction - this.idleTime : this.remaining;
        if (!Number.isFinite(delay)) return;
        this.timer = setTimeout(() => {
            this.advance();
            if (this.motion === 'sleeping') {
                this.play('wakeUp');
            } else if (!waiting) {
                this.setMotion('idle', Infinity);
            } else if (this.nextAction >= sleepAfter || this.idleTime >= sleepAfter) {
                this.play('sleeping');
            } else {
                // Scratching is not user activity. Keep the 45/90/135/180 second cadence.
                this.nextAction += idleInterval;
                const action = Math.random() < 0.5 ? 'nosePicking' : 'buttScratch';
                this.setMotion(action, durationMs[action]!);
            }
        }, Math.max(0, Math.ceil(delay)));
    }
}
