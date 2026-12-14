import { apiRequest } from '@/shared/api/httpClient';
import type { CourseResponse, CourseSectionSummaryResponse } from '@/shared/lib/types';

export function normalize(value: string) {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replaceAll('đ', 'd')
        .trim();
}

export async function publicCourses(signal: AbortSignal) {
    const list = await apiRequest<CourseResponse[]>('/api/v1/public/courses', { signal });
    return list.filter((item) => item.active);
}

export function openSections(termId: string, signal: AbortSignal) {
    return apiRequest<CourseSectionSummaryResponse[]>(
        '/api/v1/public/sections?termId=' + encodeURIComponent(termId),
        { signal },
    );
}
