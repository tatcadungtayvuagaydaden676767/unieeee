import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TuatController } from '../src/controller.ts';
import { askAdvisor } from '../src/advisor.ts';

function setup(t) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let now = 0;
    t.mock.method(performance, 'now', () => now);
    const seen = [];
    const controller = new TuatController((motion) => seen.push(motion));
    controller.setAuto(true);
    t.after(() => controller.dispose());
    return {
        controller,
        seen,
        advance(ms) {
            now += ms;
            t.mock.timers.tick(ms);
        },
    };
}

test('typing extends listening, empty input returns to rest', (t) => {
    const { controller, advance, seen } = setup(t);
    controller.typing();
    advance(2700);
    controller.typing();
    advance(2999);
    assert.equal(seen.at(-1), 'listening');
    advance(1);
    assert.equal(seen.at(-1), 'idle');
    controller.typing();
    controller.typing(false);
    assert.equal(seen.at(-1), 'idle');
});

test('both random gestures start at 45s intervals and typing interrupts them', (t) => {
    const { controller, advance, seen } = setup(t);
    let random = 0.1;
    t.mock.method(Math, 'random', () => random);
    advance(44999);
    assert.deepEqual(seen, []);
    advance(1);
    advance(2900);
    random = 0.9;
    advance(42100);
    assert.deepEqual(seen, ['nosePicking', 'idle', 'buttScratch']);
    controller.typing();
    advance(2700);
    assert.equal(seen.at(-1), 'listening');
});

test('idle gestures never interrupt a pending answer', (t) => {
    const { controller, advance, seen } = setup(t);
    controller.waiting();
    advance(240000);
    controller.reply();
    advance(4200);
    assert.deepEqual(seen, ['thinking', 'shyReply', 'idle']);
});

test('pause preserves remaining time and automatic mode can be disabled', (t) => {
    const { controller, advance, seen } = setup(t);
    controller.typing();
    advance(2100);
    controller.pause(true);
    advance(150000);
    controller.pause(false);
    advance(899);
    assert.equal(seen.at(-1), 'listening');
    advance(1);
    controller.setAuto(false);
    advance(60000);
    assert.deepEqual(seen, ['listening', 'idle']);
    controller.setAuto(true);
    controller.dispose();
    advance(45000);
    assert.equal(seen.length, 2);
});

test('advisor sends the selected term, message and cancellation signal', async (t) => {
    const body = { termId: '3ec7a2c3-7a00-4568-b7c5-ac67353f9dde', message: 'Xếp lịch học' };
    const signal = new AbortController().signal;
    const result = { summary: 'Gợi ý', scheduleOptions: [] };
    t.mock.method(globalThis, 'fetch', async (path, options) => {
        assert.equal(path, '/api/v1/ai/advisor/chat');
        assert.equal(options.method, 'POST');
        assert.equal(options.headers.Authorization, 'Bearer test');
        assert.equal(options.signal, signal);
        assert.deepEqual(JSON.parse(options.body), body);
        return Response.json(result);
    });
    assert.deepEqual(await askAdvisor(body, 'test', signal), result);
});

test('non-OK responses reject the request', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
    await assert.rejects(askAdvisor({ termId: '', message: 'Lịch học' }, 'test'), /503/);
});

test('sleep wins at 180s, wakes after 10s, and a new idle cycle starts', (t) => {
    const { advance, seen } = setup(t);
    t.mock.method(Math, 'random', () => 0.9);
    for (let i = 0; i < 3; i++) {
        advance(i === 0 ? 45000 : 42300);
        assert.equal(seen.at(-1), 'buttScratch');
        advance(2700);
    }
    advance(42299);
    assert.equal(seen.at(-1), 'idle');
    advance(1);
    assert.equal(seen.at(-1), 'sleeping');
    advance(9999);
    assert.equal(seen.at(-1), 'sleeping');
    advance(1);
    assert.equal(seen.at(-1), 'wakeUp');
    advance(1300);
    assert.equal(seen.at(-1), 'idle');
    advance(43700);
    assert.equal(seen.at(-1), 'buttScratch');
});

test('typing interrupts a nap and cancels the scheduled wake-up', (t) => {
    const { controller, advance, seen } = setup(t);
    controller.play('sleeping');
    advance(9000);
    controller.typing();
    advance(1000);
    assert.equal(seen.at(-1), 'listening');
});
