import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { elbowAt, shoulder, lowerLength } from '../src/arm.ts';
import { motions } from '../src/motions.ts';

test('both sleeve segments keep their rest lengths as the shoulder turns', () => {
    assert.equal(lowerLength, 54);
    for (let angle = -180; angle <= 180; angle++) {
        const { x, y } = elbowAt(angle);
        assert.ok(Math.abs(Math.hypot(x - shoulder.x, y - shoulder.y) - 77) < 1e-8);
    }
});

test('animated WebP exports correspond exactly to the selectable motions', () => {
    const dir = new URL('../assets/webp/', import.meta.url);
    const expected = Object.keys(motions).map((name) => name + '.webp').sort();
    assert.deepEqual(readdirSync(dir).filter((name) => name.endsWith('.webp')).sort(), expected);
    for (const name of expected) {
        const data = readFileSync(new URL(name, dir));
        assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X', name);
        assert.equal(data.readUInt32LE(4) + 8, data.length, name);
        assert.ok(data[20] & 2, name + ' should be animated');
        assert.ok(data[20] & 16, name + ' should have transparency');
    }
});
