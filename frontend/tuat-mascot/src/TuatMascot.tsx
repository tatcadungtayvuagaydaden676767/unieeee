import { lowerLength } from './arm';
import { useLayoutEffect, useRef } from 'react';
import badge from './kma.png';
import { createRig } from './rig';
import type { Motion } from './motions';

const ink = '#150f17';
const fur = '#f2d39e';
const navy = '#0c103b';
const red = '#9c121d';

// Only the outside silhouette is inked. The navy yoke overlaps the inner shoulder.
function Shoulder({ left = false, outline = false }) {
    return (
        <g transform={left ? 'translate(736 0) scale(-1 1)' : undefined}>
            <path
                data-part={`${left ? 'left' : 'right'}${outline ? 'Outline' : 'Sleeve'}`}
                d="M242 338 L216 410"
                stroke={outline ? ink : navy}
                strokeWidth={outline ? 89 : 77}
            />
        </g>
    );
}

function Arm({ left = false }) {
    return (
        <g transform={left ? 'translate(736 0) scale(-1 1)' : undefined}>
            <g data-part={left ? 'left' : 'right'} transform="translate(216 410)">
                <path fill={navy} stroke="none" d="M-38 0 A38 38 0 0 1 38 0 L32 43 H-32Z" />
                <path fill={red} stroke="none" d="M-41 6 Q-4 -7 41 -16 Q44 6 32 43 H-32 Q-40 21 -41 6Z" />
                <path d="M-41 2 Q-40 21 -32 43" />
                <path data-fold="" d="M40 -14 Q44 6 32 43" strokeWidth="5" />
                <g transform={`translate(0 ${lowerLength})`}>
                    <circle data-paw="" cx="0" cy="25" r="25" fill={fur} />
                    <path fill={red} d="M-34 -13 Q-4 -18 32 -14 Q36 -13 34 9 Q0 4 -34 10 Q-38 -5 -34 -13Z" />
                    <path d="M-12 -5 L6 -5 M16 -5 L19 -5" strokeWidth="4.5" />
                </g>
            </g>
        </g>
    );
}

function Head() {
    return (
        <g data-part="head" fill={fur}>
            <path d="M252 232 Q238 153 283 144 Q310 103 369 110 Q428 100 447 118 L474 147 Q505 151 505 211 L488 278 Q458 329 381 361 Q309 340 252 287Z" />
            <path
                data-part="earR"
                d="M285 144 Q253 147 244 176 Q232 199 225 244 Q224 259 244 253 Q265 242 277 206"
            />
            <path data-part="earL" d="M472 147 Q495 148 516 194 Q524 256 503 264 Q481 249 475 205" />
            <path
                data-part="hair"
                d="M316 115 C312 97 326 84 331 94 Q326 105 308 80 M282 141 Q270 130 255 128"
                fill="none"
                strokeWidth="4"
            />
            <path
                data-part="brows"
                opacity="0"
                d="M325 156 Q339 156 352 162 M432 151 Q446 140 461 148"
                fill="none"
                strokeWidth="5"
            />
            <g data-part="eyes" fill={ink} strokeWidth="3">
                <path d="M308 191 Q316 174 335 180 Q357 190 339 197 Q318 206 308 191Z" />
                <path d="M418 191 Q424 178 442 181 Q463 190 450 200 Q430 205 418 191Z" />
            </g>
            <path
                data-part="closed"
                opacity="0"
                d="M310 191 Q326 205 344 192 M420 192 Q435 204 453 192"
                strokeWidth="6"
                fill="none"
            />
            <path
                d="M300 214 C310 247 360 230 369 205 M369 211 Q384 203 399 211 M398 204 C400 239 453 248 459 214"
                fill="none"
                strokeWidth="3.5"
            />
            <path
                d="M334 266 Q336 243 371 240 Q429 234 430 263 Q430 291 380 292 Q333 293 334 266Z"
                fill="#a39070"
                stroke="none"
            />
            <path d="M370 231 Q382 226 393 231 Q394 244 382 245 Q370 244 370 231Z" fill={ink} strokeWidth="4" />
            <path
                data-part="smile"
                d="M346 264 Q382 277 420 263 M368 287 L396 287"
                fill="none"
                strokeWidth="6"
            />
            <ellipse data-part="mouth" opacity="0" cx="389" cy="268" rx="17" ry="5" fill={ink} stroke="none" />
        </g>
    );
}

function Jacket() {
    return (
        <g data-part="jacket">
            <path fill="#f8f7f2" d="M309 312 L379 353 L448 312 L425 515 L320 514Z" />
            <path d="M341 317 L361 390 L379 353 L398 388 L422 321 L379 353Z" fill="white" strokeWidth="5" />
            <path d="M379 380 h.2 M380 400 h.2" strokeWidth="6" />
            <path
                fill={red}
                d="M217 318 Q281 298 356 348 L359 373 Q344 479 344 545 Q355 554 335 557 Q273 563 217 587 L210 568 L215 564 Q197 424 217 318Z"
            />
            <path
                fill={red}
                d="M404 354 Q474 295 516 325 L536 550 L541 558 L535 565 Q466 545 390 549 L388 535 L400 532 Q391 454 404 354Z"
            />
            <path
                fill={navy}
                stroke="none"
                d="M213 314 L340 322 L357 358 L210 404Z M405 338 L520 314 L525 405 L405 365Z"
            />
            <path
                d="M237 560 Q275 544 321 540 M426 524 l8 1 M454 524 Q493 527 523 538"
                fill="none"
                strokeWidth="5"
            />
            <image href={badge} x="409" y="363" width="53" height="59.12" />
        </g>
    );
}

function Accents() {
    return (
        <g stroke="#db501e" strokeWidth="7" fill="none">
            <path data-part="listen" opacity="0" d="M556 189 l17 -25 M571 211 l33 -8 M570 236 l24 10" />
            <path data-part="scratch" opacity="0" d="M109 494 l-19 14 M124 514 l-11 26 M148 522 l3 17" />
            <g data-part="think" opacity="0" fill="#fff8e7" stroke={ink} strokeWidth="5">
                <circle cx="491" cy="105" r="6" />
                <circle cx="519" cy="89" r="10" />
                <circle cx="552" cy="65" r="16" />
            </g>
            <path
                data-part="sweat"
                opacity="0"
                fill="#96ddff"
                stroke={ink}
                strokeWidth="5"
                d="M537 143 Q567 183 543 185 Q513 185 537 143Z"
            />
            <g data-part="sleep" opacity="0" stroke="#343964" strokeWidth="7">
                <path d="M502 145 h17 l-18 19 h20 M531 100 h26 l-26 28 h29 M571 46 h33 l-35 38 h36" />
            </g>
            <path
                data-part="spark"
                opacity="0"
                stroke="#db501e"
                fill="#ffd041"
                strokeWidth="5"
                d="M174 157 q3 31 26 34 q-24 4 -26 34 q-4 -30 -27 -34 q24 -3 27 -34Z M564 112 q4 21 19 23 q-15 4 -19 23 q-3 -19 -18 -23 q16 -3 18 -23Z"
            />
        </g>
    );
}

export function TuatMascot({
    motion,
    paused = false,
    className,
}: {
    motion: Motion;
    paused?: boolean;
    className?: string;
}) {
    const svg = useRef<SVGSVGElement>(null);
    const rig = useRef<ReturnType<typeof createRig> | null>(null);

    useLayoutEffect(() => {
        const instance = createRig(svg.current!);
        rig.current = instance;
        return () => instance.destroy();
    }, []);
    useLayoutEffect(() => {
        rig.current?.play(motion);
    }, [motion]);
    useLayoutEffect(() => {
        rig.current?.pause(paused);
    }, [paused]);

    return (
        <svg
            ref={svg}
            className={className}
            viewBox="54 10 628 660"
            data-motion={motion}
            role="img"
            aria-label="Tuất, linh vật Học viện Kỹ thuật Mật mã"
            stroke={ink}
            strokeWidth="6.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
        >
            <ellipse
                data-part="shadow"
                fill="#a56432"
                opacity=".16"
                stroke="none"
                cx="371"
                cy="631"
                rx="150"
                ry="15"
            />
            <g data-part="body">
                <path
                    fill={fur}
                    d="M227 494 L516 498 Q520 567 475 596 Q475 637 449 629 Q432 631 435 601 L300 600 Q302 635 280 631 Q259 630 266 597 Q234 579 227 494Z"
                />
                <path d="M292 596 Q359 609 446 597" />
                <Head />
                <Shoulder outline />
                <Shoulder left outline />
                <Jacket />
                <Shoulder />
                <Shoulder left />
                <g data-part="hood" fill={navy}>
                    <path d="M356 359 Q292 332 204 324 Q191 320 213 275 Q227 245 281 272 Q323 292 352 335 L379 353 Q363 351 356 359Z" />
                    <path d="M401 364 Q438 335 522 320 Q535 297 518 272 Q499 252 453 285 Q417 313 401 364Z" />
                    <path d="M519 316 Q568 304 550 315 Q533 315 562 299" strokeWidth="3.5" fill="none" />
                </g>
                <g data-part="front">
                    <Arm />
                    <Arm left />
                </g>
                <g data-part="hem" opacity="0">
                    <path fill={red} stroke="none" d="M206 412 L265 412 L265 539 L212 553 Q206 510 206 412Z" />
                    <path d="M206 413 Q206 514 212 552" />
                </g>
                <Accents />
            </g>
        </svg>
    );
}
