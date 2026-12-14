import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowUpRight, SendHorizontal, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TuatMascot } from '../../../../tuat-mascot/src';
import { useConversationContext, warningText } from './conversation';
import type { AiAdvisorChatRequest } from '../types';

const starters = ['Gợi ý lịch học 15 tín chỉ', 'Ưu tiên các lớp buổi sáng', 'Tránh học cuối tuần'];
const labels = {
    idle: 'Mình là Tuất!',
    listening: 'Mình đang nghe',
    thinking: 'Đang suy nghĩ…',
    shyReply: 'Bạn thử tham khảo nhé!',
    confused: 'Mình gặp chút khó khăn',
    sleeping: 'Đang ngủ',
    wakeUp: 'Mình dậy rồi!',
    nosePicking: '',
    buttScratch: '',
};

type Props = {
    compact?: boolean;
    showPortrait?: boolean;
    filters?: Omit<AiAdvisorChatRequest, 'termId' | 'message'>;
    children?: ReactNode;
};

export function AdvisorChat({ compact = false, showPortrait, filters, children }: Props) {
    const {
        tuat,
        guest,
        enabled,
        terms,
        termId,
        changeTerm,
        termError,
        retry,
        turns,
        draft,
        type,
        validation,
        submit,
        setOpen,
        interact,
    } = useConversationContext();
    const list = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        const log = list.current;
        if (!log) return;
        const reply = log.querySelector<HTMLElement>('.tuat-turn:last-child .tuat-reply');
        // Keep the start of a long response in view, even on a small phone.
        log.scrollTop = reply ? Math.min(reply.offsetTop, log.scrollHeight) : log.scrollHeight;
    }, [turns, tuat.pending, validation]);
    useEffect(() => {
        if (compact) input.current?.focus({ preventScroll: true });
    }, [compact]);

    return (
        <section className={'tuat-chat' + (compact ? ' tuat-compact' : '')} aria-label="Trò chuyện với Tuất">
            <header className="tuat-chat-head">
                {showPortrait && (
                    <TuatMascot motion={tuat.motion} paused={tuat.paused} className="tuat-mini" />
                )}
                <div>
                    <strong>Tuất</strong>
                    <span>{guest ? 'Hướng dẫn học vụ' : 'Trợ lý xếp lịch học'}</span>
                </div>
                {compact && (
                    <>
                        {!guest && (
                            <Link
                                to="/student/advisor"
                                aria-label="Mở trang tư vấn đầy đủ"
                                title="Mở trang tư vấn đầy đủ"
                            >
                                <ArrowUpRight size={19} />
                            </Link>
                        )}
                        <button type="button" onClick={() => setOpen(false)} aria-label="Đóng trò chuyện">
                            <X size={18} />
                        </button>
                    </>
                )}
            </header>
            <div className="tuat-content">
                {!compact && enabled && (
                    <aside className="tuat-scene">
                        <span>{labels[tuat.motion]}</span>
                        <button
                            type="button"
                            className="tuat-interact"
                            onClick={interact}
                            aria-label="Gọi Tuất"
                        >
                            <TuatMascot motion={tuat.motion} paused={tuat.paused} className="tuat-portrait" />
                        </button>
                    </aside>
                )}
                <form
                    onPointerDown={interact}
                    className="tuat-form"
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submit(filters);
                    }}
                >
                    {!guest && (
                        <div className="tuat-term">
                            {termError ? (
                                <div role="alert">
                                    {termError}{' '}
                                    <button type="button" onClick={retry}>
                                        Thử lại
                                    </button>
                                </div>
                            ) : (
                                <select
                                    aria-label="Chọn học kỳ tư vấn AI"
                                    value={termId}
                                    disabled={tuat.pending || (!guest && !terms?.length)}
                                    onChange={(event) => changeTerm(event.target.value)}
                                >
                                    {!terms?.length && (
                                        <option value="">
                                            {terms ? 'Chưa có học kỳ' : 'Đang tải học kỳ…'}
                                        </option>
                                    )}
                                    {terms?.map((term) => (
                                        <option key={term.id} value={term.id}>
                                            {term.code} · {term.name}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                    )}
                    <div ref={list} className="tuat-log" role="log" aria-label="Tin nhắn" aria-live="polite">
                        {!turns.length && (
                            <>
                                <div className="tuat-reply">
                                    <strong>Chào bạn!</strong>
                                    {guest
                                        ? ' Mình là Tuất. Bạn có thể hỏi cách đăng ký hoặc nhập mã môn, tên môn để mình tra cứu.'
                                        : ' Bạn muốn học bao nhiêu tín chỉ? Mình có thể tìm các lớp phù hợp với thời gian bạn rảnh.'}
                                </div>
                                <div className="tuat-prompts">
                                    {(guest
                                        ? ['Cách đăng ký tín chỉ', 'Xem thời khóa biểu', 'Tư vấn xếp lịch']
                                        : starters
                                    ).map((text) => (
                                        <button
                                            type="button"
                                            key={text}
                                            onClick={() => {
                                                type(text);
                                                input.current?.focus();
                                            }}
                                        >
                                            {text}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                        {turns.map(({ question, answer, error, guide }, index) => (
                            <div key={index} className="tuat-turn">
                                <p className="tuat-question">{question}</p>
                                {error && (
                                    <p className="tuat-error" role="alert">
                                        {error}
                                    </p>
                                )}
                                {guide && (
                                    <div className="tuat-reply">
                                        {guide.text}
                                        {'path' in guide && (
                                            <a href={guide.path} onClick={() => setOpen(false)}>
                                                {guide.label} <ArrowUpRight size={14} />
                                            </a>
                                        )}
                                    </div>
                                )}
                                {answer && (
                                    <div className="tuat-reply">
                                        {answer.fallbackUsed && (
                                            <strong className="tuat-fallback">Gợi ý dự phòng</strong>
                                        )}
                                        <div>{answer.summary}</div>
                                        {compact && (
                                            <>
                                                {answer.scheduleOptions.map((option, i) => (
                                                    <details key={i}>
                                                        <summary>
                                                            {option.optionLabel} ·{' '}
                                                            {option.projectedTotalCredits} tín chỉ
                                                        </summary>
                                                        {option.sections.map((s) => (
                                                            <div key={s.sectionId}>
                                                                {s.sectionCode} · {s.courseName}
                                                            </div>
                                                        ))}
                                                        <div>{option.rationale}</div>
                                                        {option.policyNotes.map((note, n) => (
                                                            <div key={n}>{note}</div>
                                                        ))}
                                                    </details>
                                                ))}
                                                {!answer.scheduleOptions.length && (
                                                    <div>Chưa tìm thấy tổ hợp lớp phù hợp.</div>
                                                )}
                                                {answer.guardrailWarnings.map((warning, i) => (
                                                    <div key={i}>{warningText(warning)}</div>
                                                ))}
                                                {index === turns.length - 1 && (
                                                    <Link to="/student/advisor">
                                                        Xem chi tiết lịch học <ArrowUpRight size={14} />
                                                    </Link>
                                                )}
                                                <small>{answer.disclaimer}</small>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                        {tuat.pending && (
                            <div className="tuat-reply" role="status">
                                {guest ? 'Tuất đang tra cứu…' : 'Tuất đang phân tích lịch học…'}
                            </div>
                        )}
                    </div>
                    {compact && tuat.motion === 'shyReply' && (
                        <small className="tuat-hint" role="status">
                            {labels.shyReply}
                        </small>
                    )}
                    {children}
                    {validation && (
                        <div className="tuat-error" role="alert">
                            {validation}
                        </div>
                    )}
                    <div className="tuat-input">
                        <textarea
                            aria-label="Nhắn tin với Tuất"
                            rows={compact ? 1 : 2}
                            placeholder="Nhắn tin với Tuất…"
                            ref={input}
                            value={draft}
                            readOnly={tuat.pending}
                            maxLength={2000}
                            onFocus={interact}
                            onChange={(event) => type(event.target.value)}
                            onKeyDown={(event) => {
                                if (
                                    event.key === 'Enter' &&
                                    !event.shiftKey &&
                                    !event.nativeEvent.isComposing
                                ) {
                                    event.preventDefault();
                                    event.currentTarget.form?.requestSubmit();
                                }
                            }}
                        />
                        <button
                            type="submit"
                            disabled={tuat.pending || (!guest && !terms?.length)}
                            aria-label={compact ? 'Gửi tin nhắn' : 'Nhờ Trợ lý AI gợi ý lịch'}
                        >
                            <SendHorizontal size={19} />
                        </button>
                    </div>
                    <small className="tuat-note">
                        {guest ? (
                            <Link to="/student/advisor">Đăng nhập để nhận gợi ý lịch học cá nhân →</Link>
                        ) : (
                            'Tuất chỉ tư vấn, không giữ chỗ hay đăng ký hộ.'
                        )}
                    </small>
                </form>
            </div>
        </section>
    );
}
