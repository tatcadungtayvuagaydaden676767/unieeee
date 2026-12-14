import { elbowAt, shoulder } from './arm';
import { gsap } from 'gsap';
import type { Motion } from './motions';

const rest = {
    listening: 0,
    nosePicking: 0,
    buttScratch: 0,
    thinking: 0,
    shyReply: 0,
    confused: 0,
    sleeping: 0,
    wakeUp: 0,
};

function move(node: SVGElement, transform: string) {
    node.setAttribute('transform', transform);
}

function fade(node: SVGElement, amount: number) {
    node.setAttribute('opacity', String(Math.min(1, Math.max(0, amount))));
}

function arm(nodes: Record<string, SVGElement>, side: 'left' | 'right') {
    const forearm = nodes[side];
    const fold = forearm.querySelector<SVGPathElement>('[data-fold]')!;
    return (upper: number, lower: number, lifted: number) => {
        const elbow = elbowAt(upper);
        const seam = `M${shoulder.x} ${shoulder.y} L${elbow.x} ${elbow.y}`;
        nodes[side + 'Outline'].setAttribute('d', seam);
        nodes[side + 'Sleeve'].setAttribute('d', seam);
        move(forearm, `translate(${elbow.x} ${elbow.y}) rotate(${lower})`);
        fade(fold, 0.22 + 0.78 * lifted);
    };
}

export function createRig(svg: SVGSVGElement) {
    const nodes = Object.fromEntries(
        Array.from(svg.querySelectorAll<SVGElement>('[data-part]'), (element) => [
            element.dataset.part!,
            element,
        ]),
    );
    const rightArm = arm(nodes, 'right');
    const leftArm = arm(nodes, 'left');
    const pose = { ...rest };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let motion: Motion = 'idle';
    let elapsed = 0;
    let clock = 0;
    let nextBlink = 3 + Math.random() * 3;
    let paused = false;
    let transition: gsap.core.Tween | undefined;

    function draw() {
        const { listening, thinking, nosePicking, buttScratch, shyReply, confused, sleeping, wakeUp } = pose;
        const t = reduced.matches ? 0 : elapsed;
        const breathe = reduced.matches ? 0 : Math.sin(clock * 2.4);
        const scratch = Math.sin(clock * 13);
        const rub = Math.sin(clock * 11);
        const pat = Math.sin(clock * 6.5);
        const sway = Math.sin(clock * 3);
        const lift = wakeUp * Math.max(0, Math.sin((t - 0.18) * 5)) * 12;
        const lean = buttScratch * (5 + scratch * 0.9) + confused * 2;
        const nod =
            sleeping * 17 +
            shyReply * (21 + pat * 2) +
            nosePicking * (15 + rub * 2) -
            wakeUp * 7 -
            thinking * 8;
        const tilt =
            listening * (10 + sway) -
            confused * (13 + 3 * sway) +
            thinking * (7 + 4 * sway) -
            sleeping * 9 +
            shyReply * (-22 + pat * 1.5) -
            nosePicking * 12 -
            buttScratch * 6;
        const blink = reduced.matches ? 0 : Math.max(0, 1 - Math.abs(clock - nextBlink) / 0.095);
        if (clock > nextBlink + 0.1) nextBlink = clock + 3 + Math.random() * 3;
        const scratching = motion === 'nosePicking' || motion === 'buttScratch';
        const closed = scratching ? 0 : Math.max(blink, sleeping);
        const eyeHeight = Math.max(0.04, 1 - closed + wakeUp * 0.32);
        const breath = breathe * (0.006 + 0.004 * sleeping);

        move(
            nodes.body,
            `translate(370 ${630 - lift}) rotate(${lean}) scale(1 ${1 + breath}) translate(-370 -630)`,
        );
        move(nodes.shadow, `translate(370 631) scale(${1 - lift / 125} 1) translate(-370 -631)`);
        move(nodes.head, `translate(0 ${nod}) rotate(${tilt} 378 324)`);
        move(nodes.earL, `rotate(${-listening * (9 + 2 * sway)} 475 151)`);
        move(nodes.earR, `rotate(${shyReply * (6 + pat * 3) + confused * 9 + breathe * 2} 281 151)`);
        move(nodes.hair, `rotate(${3 * breathe - tilt * 0.6} 314 116)`);
        const thoughtful = thinking + shyReply;
        const gazeX = thinking * 5 * sway + shyReply * (10 + 2 * sway) - nosePicking * 5;
        move(nodes.eyes, `translate(${gazeX} ${191 - thoughtful * 8}) scale(1 ${eyeHeight}) translate(0 -191)`);
        fade(nodes.eyes, 1 - closed);
        fade(nodes.closed, closed);
        fade(nodes.brows, shyReply);
        fade(nodes.smile, 1 - shyReply);
        fade(nodes.mouth, shyReply);
        nodes.mouth.setAttribute('ry', String(5 + 2.5 * Math.sin(t * 10)));

        // Turn the joints, bringing the head down to meet the fixed-length arm.
        // Bend the elbow first so the paw travels close to the face.
        rightArm(
            20 -
                nosePicking ** 2 * (111 + rub * 3) +
                shyReply ** 2 * (130 + pat * 6) +
                buttScratch * (23 + scratch * 6),
            1 -
                nosePicking * (2 - nosePicking) * (152 + rub * 3) +
                shyReply * (2 - shyReply) * (195 + pat * 4) -
                buttScratch * (7 + scratch * 5),
            nosePicking + shyReply + buttScratch,
        );
        leftArm(
            20 + listening ** 2 * (107 + sway * 2),
            1 + listening * (2 - listening) * (203 + sway * 2),
            listening,
        );
        fade(nodes.hem, (buttScratch - 0.5) * 2);
        fade(nodes.listen, listening ** 5 * (0.85 + sway * 0.15));
        fade(nodes.scratch, buttScratch * (0.75 + scratch * 0.25));
        fade(nodes.think, thoughtful);
        move(nodes.think, `translate(0 ${sway * 6})`);
        fade(nodes.sweat, confused);
        move(nodes.sweat, `translate(0 ${(1 - sway) * 7})`);
        fade(nodes.sleep, sleeping);
        move(nodes.sleep, `translate(0 ${breathe * 8})`);
        fade(nodes.spark, wakeUp);
    }

    function tick(_time: number, deltaMs: number) {
        const dt = Math.min(deltaMs, 64) / 1000;
        elapsed += dt;
        clock += dt;
        transition?.time(elapsed);
        draw();
    }

    function play(next: Motion) {
        motion = next;
        elapsed = 0;
        transition?.kill();
        const target = next === 'idle' ? rest : { ...rest, [next]: 1 };
        if (reduced.matches) {
            Object.assign(pose, target);
            draw();
        } else {
            transition = gsap.to(pose, {
                ...target,
                duration: next === 'wakeUp' ? 0.24 : 0.64,
                ease: 'sine.inOut',
                paused: true,
            });
        }
    }

    function sync() {
        gsap.ticker.remove(tick);
        if (!paused && !document.hidden && !reduced.matches) gsap.ticker.add(tick);
    }
    function onPreference() {
        play(motion);
        sync();
    }
    reduced.addEventListener('change', onPreference);
    document.addEventListener('visibilitychange', sync);
    draw();
    sync();
    return {
        play,
        pause(value: boolean) {
            paused = value;
            sync();
        },
        destroy() {
            transition?.kill();
            gsap.ticker.remove(tick);
            reduced.removeEventListener('change', onPreference);
            document.removeEventListener('visibilitychange', sync);
        },
    };
}
