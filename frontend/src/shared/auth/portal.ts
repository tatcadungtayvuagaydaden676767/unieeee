import type { UserRole } from './types';

const portals: Partial<Record<UserRole, string>> = {
    ACADEMIC_ADMIN: '/admin/academic',
    LECTURER: '/lecturer',
    STUDENT: '/student',
};

export function portalFor(roles: UserRole[], requested?: string | null) {
    const role = (Object.keys(portals) as UserRole[]).find((value) => roles.includes(value));
    if (
        requested &&
        roles.includes('STUDENT') &&
        /^\/student(?:\/(?:timetable|grades|survey|advisor))?$/.test(requested)
    )
        return requested;
    return role ? portals[role]! : '/';
}

export const RETURN_PATH = 'kma.returnPath';
