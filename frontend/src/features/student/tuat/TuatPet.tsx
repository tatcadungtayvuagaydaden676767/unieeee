import { useEffect, useRef, useState } from 'react';
import { PawPrint } from 'lucide-react';
import { TuatMascot } from '../../../../tuat-mascot/src';
import { AdvisorChat } from './AdvisorChat';
import { useConversationContext } from './conversation';

type Point = { x: number; y: number };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

function storedPoint(key: string): Point {
    try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (Number.isFinite(value?.x) && Number.isFinite(value?.y)) return value;
    } catch {
        /* Ignore missing storage or an invalid preference. */
    }
    return { x: 1, y: 1 };
}

export function TuatToggle() {
    const { registration, enabled, toggle } = useConversationContext();
    if (registration) return null;
    return (
        <button
            className="tuat-toggle"
            type="button"
            aria-pressed={enabled}
            aria-label={enabled ? 'Ẩn Tuất' : 'Hiện Tuất'}
            title={enabled ? 'Ẩn Tuất' : 'Hiện Tuất'}
            onClick={toggle}
        >
            <PawPrint size={17} />
            <span>Trợ lý Tuất</span>
            <i aria-hidden="true" />
        </button>
    );
}

export function TuatPet() {
    const { floating } = useConversationContext();
    return floating ? <DraggablePet /> : null;
}

function DraggablePet() {
    const { tuat, storageKey, open, setOpen, interact, student, guest } = useConversationContext();
    const key = storageKey + '.position';
    const [ratio, setRatio] = useState(() => storedPoint(key));
    const [size, setSize] = useState(viewport);
    const button = useRef<HTMLButtonElement>(null);
    const drag = useRef<{ id: number; pointer: Point; start: Point; moved: boolean } | null>(null);
    const suppressClick = useRef(false);
    const small = size.width < 600;
    const side = small ? 100 : 132;
    const maxX = Math.max(1, size.width - side - 16);
    const maxY = Math.max(1, size.height - side - 72);
    const x = 8 + maxX * clamp(ratio.x, 0, 1);
    const y = 64 + maxY * clamp(ratio.y, 0, 1);
    const width = Math.min(382, size.width - 20);
    const height = Math.min(528, size.height - 84);
    const right = x + side + 8;
    const panelX = right + width + 10 <= size.width ? right : Math.max(10, x - width - 8);
    const panelY = clamp(y + side - height, 64, size.height - height - 10);

    useEffect(() => {
        const resize = () => setSize(viewport());
        window.addEventListener('resize', resize);
        return () => window.removeEventListener('resize', resize);
    }, []);

    useEffect(() => {
        if (!open) return;
        const close = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            button.current?.focus();
        };
        document.addEventListener('keydown', close);
        return () => document.removeEventListener('keydown', close);
    }, [open, setOpen]);

    function move(left: number, top: number, save: boolean) {
        const next = { x: clamp((left - 8) / maxX, 0, 1), y: clamp((top - 64) / maxY, 0, 1) };
        setRatio(next);
        if (save) {
            try {
                localStorage.setItem(key, JSON.stringify(next));
            } catch {
                /* Dragging still works without persistent storage. */
            }
        }
    }

    return (
        <>
            <button
                type="button"
                ref={button}
                className="tuat-pet"
                aria-expanded={open}
                aria-label={open ? 'Thu gọn trò chuyện với Tuất' : 'Trò chuyện với Tuất'}
                title="Chạm để trò chuyện · Kéo hoặc dùng phím mũi tên để di chuyển"
                style={{ left: x, top: y, width: side, height: side }}
                onPointerDown={(event) => {
                    if (event.button !== 0 || !event.isPrimary) return;
                    suppressClick.current = false;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    drag.current = {
                        id: event.pointerId,
                        pointer: { x: event.clientX, y: event.clientY },
                        start: { x, y },
                        moved: false,
                    };
                    interact();
                }}
                onPointerMove={(event) => {
                    const current = drag.current;
                    if (!current || current.id !== event.pointerId) return;
                    const dx = event.clientX - current.pointer.x;
                    const dy = event.clientY - current.pointer.y;
                    if (!current.moved && Math.hypot(dx, dy) < 5) return;
                    current.moved = true;
                    move(current.start.x + dx, current.start.y + dy, false);
                }}
                onPointerUp={(event) => {
                    const current = drag.current;
                    if (current?.id !== event.pointerId) return;
                    if (current.moved) {
                        suppressClick.current = true;
                        move(
                            current.start.x + event.clientX - current.pointer.x,
                            current.start.y + event.clientY - current.pointer.y,
                            true,
                        );
                    }
                    drag.current = null;
                }}
                onLostPointerCapture={() => {
                    drag.current = null;
                }}
                onKeyDown={(event) => {
                    const delta: Record<string, Point> = {
                        ArrowLeft: { x: -16, y: 0 },
                        ArrowRight: { x: 16, y: 0 },
                        ArrowUp: { x: 0, y: -16 },
                        ArrowDown: { x: 0, y: 16 },
                    };
                    const step = delta[event.key];
                    if (!step) return;
                    event.preventDefault();
                    move(x + step.x, y + step.y, true);
                    interact();
                }}
                onClick={(event) => {
                    if (suppressClick.current && event.detail) return;
                    interact();
                    setOpen(!open);
                }}
            >
                <TuatMascot motion={tuat.motion} paused={tuat.paused} />
            </button>
            {open && (
                <div
                    className="tuat-panel"
                    role="dialog"
                    aria-label="Tuất"
                    style={{ left: panelX, top: panelY, width, maxHeight: height }}
                >
                    {guest || student ? (
                        <AdvisorChat compact showPortrait={panelX < x + side && panelX + width > x} />
                    ) : (
                        <div className="ledger-panel">
                            Tư vấn lịch học chỉ dành cho sinh viên.{' '}
                            <button type="button" className="btn" onClick={() => setOpen(false)}>
                                Đóng
                            </button>
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
