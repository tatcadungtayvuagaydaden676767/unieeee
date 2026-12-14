export interface AdvisorRequest {
    termId: string;
    message: string;
    targetCredits?: number;
    preferredCourseCodes?: string[];
    avoidDaysOfWeek?: number[];
    avoidMorningPeriods?: boolean;
    avoidEveningPeriods?: boolean;
}

export interface AdvisorResponse {
    termId: string;
    recommendedCourseCodes: string[];
    filteredOutOptionCount: number;
    fallbackUsed: boolean;
    generatedAt: string;
    summary: string;
    scheduleOptions: {
        optionLabel: string;
        rationale: string;
        candidateCredits: number;
        bitmaskVerified: boolean;
        projectedTotalCredits: number;
        policyCompliant: boolean;
        policyNotes: string[];
        sections: {
            sectionId: number;
            sectionCode: string;
            courseId: string;
            courseCode: string;
            courseName: string;
            credits: number;
            lecturerId: string;
            estimatedAvailableSeats: number;
            maxCapacity: number;
            schedules: {
                id: string;
                dayOfWeek: number;
                startPeriod: number;
                periodCount: number;
                weeksMask: string;
                roomCode: string;
            }[];
        }[];
    }[];
    guardrailWarnings: string[];
    disclaimer: string;
}

/** Supply a fresh Keycloak access token from the host application's session. */
export async function askAdvisor(request: AdvisorRequest, accessToken: string, signal?: AbortSignal) {
    const response = await fetch('/api/v1/ai/advisor/chat', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(request),
        signal,
    });
    if (!response.ok) throw new Error(`Tư vấn tạm gián đoạn (${response.status}).`);
    return (await response.json()) as AdvisorResponse;
}
