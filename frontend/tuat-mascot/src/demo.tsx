import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AudioLines, CircleHelp, Maximize2, Minimize2, Pause, Play, Send, Shuffle, X } from 'lucide-react';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import { motions, type Motion, TuatMascot, useTuat } from './index';
import badge from './kma.png';
import './demo.css';

const greetings: Record<Motion, string | null> = {
    idle: 'Chào bạn, mình là Tuất!',
    listening: 'Mình đang nghe nè!',
    thinking: 'Để mình nghĩ chút nhé…',
    nosePicking: null,
    buttScratch: null,
    shyReply: 'Bạn thử tham khảo nhé!',
    confused: 'Bạn nói rõ hơn chút nhé?',
    sleeping: 'Khò… khò…',
    wakeUp: 'Mình dậy rồi đây!',
};

const actions: { name: Motion; icon: string }[] = [
    { name: 'idle', icon: '🐶' },
    { name: 'listening', icon: '👂' },
    { name: 'nosePicking', icon: '👃' },
    { name: 'buttScratch', icon: '🍑' },
    { name: 'thinking', icon: '💭' },
    { name: 'shyReply', icon: '🤔' },
    { name: 'confused', icon: '😵‍💫' },
    { name: 'sleeping', icon: '💤' },
    { name: 'wakeUp', icon: '☀️' },
];

function simulateReply(signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => resolve(), 1600);
        signal.addEventListener(
            'abort',
            () => {
                clearTimeout(timer);
                reject(signal.reason);
            },
            { once: true },
        );
    });
}

function Doodles() {
    return (
        <svg
            className="doodles"
            aria-hidden="true"
            viewBox="0 0 640 540"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <g stroke="#ed9252" strokeWidth="2.6">
                <path d="M76 220 Q78 239 93 242 Q78 244 76 264 Q73 245 58 242 Q74 238 76 220Z" fill="#ffcf70" />
                <path
                    d="M101 212 v15 m-7 -8 h14 M538 332 Q541 351 555 354 Q539 358 538 374 Q535 356 520 354 Q537 351 538 332Z"
                    fill="#ffeaac"
                />
                <path d="M565 321 v16 m-8 -8 h16" />
                <path strokeDasharray="5 7" d="M-9 370 C52 394 120 366 105 343 C76 305 35 411 140 426" />
                <path d="M506 124 L565 102 L546 155 L535 136 L519 143 L522 133Z" fill="#fff5dc" />
                <path d="M565 102 L522 133 M535 136 L565 102 M519 143 L530 130" />
                <path
                    strokeDasharray="4 7"
                    d="M600 221 C547 233 452 178 485 160 C504 151 507 182 485 179 C448 176 488 143 503 136"
                />
            </g>
        </svg>
    );
}

function Guide() {
    const dialog = useRef<HTMLDialogElement>(null);
    return (
        <>
            <button className="guide" onClick={() => dialog.current?.showModal()}>
                <CircleHelp size={19} /> Hướng dẫn
            </button>
            <dialog ref={dialog} aria-labelledby="guide-title">
                <button className="round close" aria-label="Đóng" onClick={() => dialog.current?.close()}>
                    <X />
                </button>
                <h2 id="guide-title">Chơi cùng Tuất</h2>
                <p>Gõ vài chữ để Tuất đưa tay lên tai. Sau 3 giây bạn ngừng gõ, Tuất sẽ hạ tay.</p>
                <p>
                    Nhấn Enter hoặc nút gửi để xem Tuất suy nghĩ rồi xoa đầu khi trả lời. Bản thử này mô phỏng
                    câu trả lời ngay trên máy.
                </p>
                <p>
                    Khi bật chế độ tự động, cứ 45 giây rảnh Tuất sẽ ngẫu nhiên ngoáy mũi hoặc gãi mông. Sau 3 phút rảnh, Tuất ngủ 10 giây rồi tỉnh dậy. Chọn bất
                    kỳ động tác nào để xem ngay.
                </p>
                <p>Nếu thiết bị bật giảm chuyển động, mỗi động tác sẽ hiển thị bằng một tư thế tĩnh.</p>
            </dialog>
        </>
    );
}

function Demo() {
    const tuat = useTuat();
    const [message, setMessage] = useState('');
    const speech = greetings[tuat.motion];
    const [expanded, setExpanded] = useState(false);

    return (
        <>
            <header inert={expanded}>
                <div className="bar">
                    <div className="brand">
                        <img width="46" height="52" src={badge} alt="" />
                        <div>
                            Học viện Kỹ thuật Mật mã<small>Cổng đăng ký tín chỉ</small>
                        </div>
                    </div>
                    <Guide />
                </div>
            </header>

            <main>
                <div className="stage-container">
                    <section
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') setExpanded(false);
                        }}
                        className={expanded ? 'stage expanded' : 'stage'}
                        aria-label="Thử tương tác với Tuất"
                    >
                        <div className="tools">
                            <span className="state">
                                <i />
                                {tuat.paused ? 'Tạm dừng' : motions[tuat.motion]}
                            </span>
                            <button
                                className="round pause"
                                aria-label={tuat.paused ? 'Tiếp tục' : 'Tạm dừng'}
                                onClick={() => tuat.setPaused(!tuat.paused)}
                            >
                                {tuat.paused ? (
                                    <Play size={18} fill="currentColor" />
                                ) : (
                                    <Pause size={17} fill="currentColor" />
                                )}
                            </button>
                            <button
                                className="round"
                                aria-label={expanded ? 'Thu nhỏ' : 'Phóng to'}
                                onClick={() => setExpanded(!expanded)}
                            >
                                {expanded ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
                            </button>
                        </div>
                        <Doodles />
                        {speech && (
                            <div className="speech" aria-live="polite">
                                {speech}
                            </div>
                        )}
                        <TuatMascot motion={tuat.motion} paused={tuat.paused} className="dog" />
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                if (!message.trim() || tuat.pending) return;
                                setMessage('');
                                await tuat.ask(simulateReply);
                            }}
                        >
                            <input
                                value={message}
                                maxLength={2000}
                                aria-label="Nhắn tin thử với Tuất"
                                placeholder="Nhắn tin thử với Tuất…"
                                onChange={(event) => {
                                    const value = event.target.value;
                                    setMessage(value);
                                    tuat.typing(value);
                                }}
                            />
                            <button
                                className="send"
                                type="submit"
                                disabled={!message.trim() || tuat.pending}
                                aria-label="Gửi tin nhắn"
                            >
                                <Send size={21} />
                            </button>
                        </form>
                    </section>
                </div>
                <section className="panel" inert={expanded}>
                    <h1>
                        Tuất
                        <svg
                            viewBox="0 0 40 42"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="5"
                            strokeLinecap="round"
                        >
                            <path d="M6 17 L10 4 M17 23 L31 10 M23 33 L36 31" />
                        </svg>
                    </h1>
                    <p className="intro">Chọn một động tác hoặc nhắn tin để tương tác với Tuất.</p>
                    <div className="buttons" role="group" aria-label="Động tác">
                        {actions.map(({ name, icon }) => (
                            <button
                                key={name}
                                aria-pressed={tuat.motion === name}
                                onClick={() => {
                                    tuat.play(name);
                                }}
                            >
                                <span aria-hidden="true">{icon}</span>
                                {motions[name]}
                                {tuat.motion === name && !tuat.paused && <AudioLines size={17} />}
                            </button>
                        ))}
                    </div>
                    <label className="auto">
                        <Shuffle size={22} />
                        <span>
                            Tự động khi rảnh
                            <small>
                                {tuat.reduced
                                    ? 'Thiết bị đang bật giảm chuyển động'
                                    : 'Động tác ngẫu nhiên mỗi 45 giây'}
                            </small>
                        </span>
                        <input
                            type="checkbox"
                            role="switch"
                            disabled={tuat.reduced}
                            checked={tuat.automatic && !tuat.reduced}
                            onChange={(e) => tuat.setAutomatic(e.target.checked)}
                        />
                    </label>
                </section>
            </main>
        </>
    );
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Demo />
    </StrictMode>,
);
