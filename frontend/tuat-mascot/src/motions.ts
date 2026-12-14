export const motions = {
    idle: 'Đứng yên',
    listening: 'Nghe ngóng',
    nosePicking: 'Ngoáy mũi',
    buttScratch: 'Gãi mông',
    thinking: 'Suy nghĩ',
    shyReply: 'Xoa đầu',
    confused: 'Bối rối',
    sleeping: 'Ngủ gật',
    wakeUp: 'Thức dậy',
} as const;

export type Motion = keyof typeof motions;

export const durationMs: Partial<Record<Motion, number>> = {
    listening: 3000,
    nosePicking: 2900,
    buttScratch: 2700,
    thinking: 3500,
    shyReply: 4200,
    confused: 2500,
    sleeping: 10_000,
    wakeUp: 1300,
};
