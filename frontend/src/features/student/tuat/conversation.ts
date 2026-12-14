import { guestGuide } from '@/features/home/guestGuide';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useMatch } from 'react-router-dom';
import { useApiClient } from '@/shared/api/useApiClient';
import { formatProblemMessage } from '@/shared/api/problemDetail';
import type { AcademicTermResponse } from '@/shared/lib/types';
import { createStudentApi } from '../studentApi';
import { pickDefaultTermId } from '../studentHelpers';
import type { AiAdvisorChatRequest, AiAdvisorScheduleSuggestionResponse as Answer } from '../types';
import { useTuat } from '../../../../tuat-mascot/src';

type Turn = {
    question: string;
    guide?: Awaited<ReturnType<typeof guestGuide>>;
    answer?: Answer;
    error?: string;
};
const blocked = new Map([
    ['PROMPT_INJECTION_ATTEMPT_DETECTED', 'Hãy hỏi Tuất về môn học hoặc lịch học của bạn.'],
    [
        'WRITE_ACTION_NOT_PERMITTED',
        'Tuất chỉ tư vấn. Bạn cần tự đăng ký, giữ chỗ hoặc hủy lớp trên cổng học vụ.',
    ],
    ['IDENTITY_ISOLATION_ENFORCED', 'Tuất chỉ có thể tư vấn cho tài khoản đang đăng nhập.'],
]);
const filtered = new Map([
    ['FILTERED_EMPTY_SCHEDULE_OPTION', 'Đã bỏ phương án không có lớp học.'],
    ['FILTERED_INVALID_OR_CLOSED_SECTION', 'Đã bỏ phương án có lớp không mở đăng ký.'],
    ['FILTERED_CONFLICTING_SCHEDULE_OPTION', 'Đã bỏ phương án trùng lịch hoặc trùng học phần.'],
]);

export function warningText(warning: string) {
    const code = warning.split(':', 1)[0];
    return (
        blocked.get(code) ?? filtered.get(code) ?? warning.replace(/^(LLM_\w+|AI_ADVISOR_DISABLED):\s*/, '')
    );
}

function fulfilled(answer: Answer) {
    return (
        !answer.fallbackUsed &&
        answer.scheduleOptions.length > 0 &&
        !answer.guardrailWarnings.some((warning) => blocked.has(warning.split(':', 1)[0]))
    );
}

export function useConversation(account: string, student: boolean) {
    const client = useApiClient();
    const api = useMemo(() => createStudentApi(client), [client]);
    const registration = Boolean(useMatch('/student'));
    const advisor = Boolean(useMatch('/student/advisor'));
    const storageKey = 'kma.tuat.' + account;
    const [enabled, setEnabled] = useState(() => {
        try {
            return localStorage.getItem(storageKey + '.enabled') !== 'off';
        } catch {
            return true;
        }
    });
    const [open, setOpen] = useState(false);
    const home = Boolean(useMatch('/'));
    const visible = (home || Boolean(account)) && !registration && enabled;
    const floating = visible && !advisor;
    const chatVisible = student && (advisor || (open && floating));
    const tuat = useTuat(!visible);
    const [terms, setTerms] = useState<AcademicTermResponse[]>();
    const [termId, setTermId] = useState('');
    const [termError, setTermError] = useState('');
    const [turns, setTurns] = useState<Turn[]>([]);
    const [draft, setDraft] = useState('');
    const [validation, setValidation] = useState('');

    useEffect(() => {
        if (!floating) setOpen(false);
    }, [floating]);

    useEffect(() => {
        if (!chatVisible || terms || termError) return;
        let active = true;
        api.getAcademicTerms()
            .then((list) => {
                if (!active) return;
                if (!list.length) {
                    setTermError('Chưa có học kỳ để tư vấn.');
                    return;
                }
                setTerms(list);
                setTermId(pickDefaultTermId(list, ['REGISTRATION_OPEN', 'SECTION_FINALIZED', 'SURVEY_OPEN']));
            })
            .catch((error) => {
                if (active) setTermError(formatProblemMessage(error).message);
            });
        return () => {
            active = false;
        };
    }, [api, chatVisible, terms, termError]);

    function toggle() {
        try {
            localStorage.setItem(storageKey + '.enabled', enabled ? 'off' : 'on');
        } catch {
            /* Private browsing may disallow persistent preferences. */
        }
        setEnabled(!enabled);
        if (!tuat.pending) tuat.play('idle');
    }

    function interact() {
        if (!tuat.pending && ['idle', 'sleeping', 'nosePicking', 'buttScratch'].includes(tuat.motion)) {
            tuat.play(tuat.motion === 'sleeping' ? 'wakeUp' : 'idle');
        }
    }

    function type(value: string) {
        if (tuat.pending) return;
        setDraft(value);
        setValidation('');
        tuat.typing(value);
    }

    function changeTerm(value: string) {
        if (tuat.pending) return;
        setTermId(value);
        setValidation('');
        setTurns([]);
        tuat.play('idle');
    }

    async function submit(filters: Omit<AiAdvisorChatRequest, 'termId' | 'message'> = {}) {
        const guestChat = !account && home && open && floating;
        if (tuat.pending || (!guestChat && (!student || !chatVisible))) return;
        const message = draft.trim();
        const credits = filters.targetCredits;
        if (
            (!guestChat && !termId) ||
            !message ||
            message.length > 2000 ||
            (credits != null && (!Number.isInteger(credits) || credits < 1 || credits > 40))
        ) {
            setValidation(
                !guestChat && !termId
                    ? 'Hãy chọn học kỳ.'
                    : !message || message.length > 2000
                      ? 'Hãy nhập câu hỏi từ 1 đến 2.000 ký tự.'
                      : 'Số tín chỉ cần là số nguyên từ 1 đến 40.',
            );
            tuat.play('confused');
            return;
        }
        setValidation('');
        setDraft('');
        const turn = { question: message };
        setTurns((previous) => [...previous, turn]);
        const finish = (reply: Partial<Turn>) => {
            setTurns((previous) => previous.map((item) => (item === turn ? { ...item, ...reply } : item)));
        };
        try {
            if (guestChat) {
                const guide = await tuat.ask(
                    (signal) => guestGuide(message, signal),
                    (result) => result.ok,
                );
                if (guide) finish({ guide });
                return;
            }
            const answer = await tuat.ask(async (signal) => {
                const result = await api.askAiAdvisor({ ...filters, termId, message }, signal);
                if (
                    !result ||
                    result.termId !== termId ||
                    !result.summary?.trim() ||
                    !Array.isArray(result.scheduleOptions) ||
                    !Array.isArray(result.guardrailWarnings) ||
                    !Array.isArray(result.recommendedCourseCodes) ||
                    !result.scheduleOptions.every(
                        (option) => Array.isArray(option?.sections) && Array.isArray(option.policyNotes),
                    )
                ) {
                    throw new Error('Tuất chưa nhận được câu trả lời đầy đủ. Bạn thử lại nhé.');
                }
                return result;
            }, fulfilled);
            if (answer) finish({ answer });
        } catch (error) {
            finish({
                error: guestChat
                    ? 'Chưa kết nối được danh mục môn học. Bạn thử lại sau nhé.'
                    : formatProblemMessage(error).message,
            });
        }
    }

    return {
        tuat,
        student,
        guest: !account,
        enabled,
        toggle,
        floating,
        registration,
        open,
        setOpen,
        storageKey,
        terms,
        termId,
        changeTerm,
        termError,
        retry: () => setTermError(''),
        turns,
        draft,
        type,
        submit,
        validation,
        interact,
    };
}

export const Context = createContext<ReturnType<typeof useConversation> | null>(null);

export function useConversationContext() {
    const value = useContext(Context);
    if (!value) throw new Error('TuatProvider is required');
    return value;
}
