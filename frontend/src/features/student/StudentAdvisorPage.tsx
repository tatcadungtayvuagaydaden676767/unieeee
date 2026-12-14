import { useEffect, useMemo, useState } from 'react';
import { useApiClient } from '@/shared/api/useApiClient';
import { formatDateTimeVi } from '@/shared/lib/formatters';
import { formatScheduleSlotsVi, getDayLabelVi } from '@/shared/lib/scheduleBitmask';
import type { CourseResponse } from '@/shared/lib/types';
import { ProblemAlert } from '@/shared/ui/ProblemAlert';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { WeeklyTimetableGrid, type TimetableEntry } from '@/shared/ui/WeeklyTimetableGrid';
import { createStudentApi } from './studentApi';
import { AdvisorChat } from './tuat/AdvisorChat';
import { useConversationContext, warningText } from './tuat/conversation';
import './student.css';

const DAYS_OF_WEEK = [1, 2, 3, 4, 5, 6, 7] as const;

export default function StudentAdvisorPage() {
  const apiClient = useApiClient();
  const studentApi = useMemo(() => createStudentApi(apiClient), [apiClient]);
  const { turns, tuat } = useConversationContext();
  const suggestion = turns.at(-1)?.answer;
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [previewOptionIndex, setPreviewOptionIndex] = useState<number | null>(null);
  const [targetCredits, setTargetCredits] = useState('');
  const [preferredCourseCodes, setPreferredCourseCodes] = useState<string[]>([]);
  const [avoidDaysOfWeek, setAvoidDaysOfWeek] = useState<number[]>([]);
  const [avoidMorningPeriods, setAvoidMorningPeriods] = useState(false);
  const [avoidEveningPeriods, setAvoidEveningPeriods] = useState(false);

  useEffect(() => {
    let active = true;
    studentApi
      .getCourses()
      .then((list) => {
        if (active) setCourses(list.filter((course) => course.active));
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [studentApi]);

  useEffect(() => {
    setPreviewOptionIndex(null);
  }, [suggestion]);

  const togglePreferredCourse = (code: string) => {
    setPreferredCourseCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const toggleAvoidDay = (day: number) => {
    setAvoidDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  };

  return (
    <div className="student-stack">
      <h1>Trợ lý AI xếp lịch học phần</h1>
      <ProblemAlert error={error} onDismiss={() => setError(null)} />
      <AdvisorChat
        filters={{
          targetCredits: targetCredits.trim() ? Number(targetCredits) : undefined,
          preferredCourseCodes: preferredCourseCodes.length ? preferredCourseCodes : undefined,
          avoidDaysOfWeek: avoidDaysOfWeek.length ? avoidDaysOfWeek : undefined,
          avoidMorningPeriods,
          avoidEveningPeriods,
        }}
      >
        <details className="tuat-filters">
          <summary>Tiêu chí xếp lịch{targetCredits ? ' · ' + targetCredits + ' tín chỉ' : ''}</summary>
          <fieldset disabled={tuat.pending}>
            <div className="advisor-form-grid">
              <label className="field-group">
                <span className="field-label">Số tín chỉ mục tiêu (1–40)</span>
                <input
                  type="number"
                  className="input tabular-nums"
                  min={1}
                  max={40}
                  value={targetCredits}
                  onChange={(e) => setTargetCredits(e.target.value)}
                />
              </label>

              <div className="field-group">
                <span className="field-label">Khung giờ muốn tránh</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', paddingTop: '0.35rem' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={avoidMorningPeriods}
                      onChange={(e) => setAvoidMorningPeriods(e.target.checked)}
                    />
                    Tránh tiết sáng sớm
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={avoidEveningPeriods}
                      onChange={(e) => setAvoidEveningPeriods(e.target.checked)}
                    />
                    Tránh buổi tối
                  </label>
                </div>
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Tránh ngày học trong tuần</span>
              <div className="chip-group">
                {DAYS_OF_WEEK.map((day) => {
                  const active = avoidDaysOfWeek.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`filter-chip ${active ? 'active' : ''}`}
                      aria-pressed={active}
                      onClick={() => toggleAvoidDay(day)}
                    >
                      {getDayLabelVi(day)}
                    </button>
                  );
                })}
              </div>
            </div>

            {courses.length > 0 ? (
              <div className="field-group">
                <span className="field-label">Ưu tiên học phần (tùy chọn)</span>
                <div className="chip-group">
                  {courses.map((course) => {
                    const active = preferredCourseCodes.includes(course.code);
                    return (
                      <button
                        key={course.id}
                        type="button"
                        className={`filter-chip ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => togglePreferredCourse(course.code)}
                      >
                        <span className="mono">{course.code}</span> — {course.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </fieldset>
        </details>
      </AdvisorChat>

      {suggestion ? (
        <div className="student-stack">
          <section className="ledger-panel" aria-label="Tóm tắt tư vấn từ Trợ lý AI">
            <div className="ledger-panel-header">
              <div>
                <h2 style={{ margin: 0 }}>Kết quả gợi ý từ Trợ lý AI</h2>
                <p className="page-subtitle tabular-nums">
                  Tạo lúc: {formatDateTimeVi(suggestion.generatedAt)}
                  {suggestion.filteredOutOptionCount > 0
                    ? ` | Đã loại ${suggestion.filteredOutOptionCount} phương án vi phạm quy chế/trùng lịch`
                    : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {suggestion.fallbackUsed ? (
                  <StatusBadge label="Chế độ gợi ý dự phòng (Fallback)" tone="reserved" />
                ) : (
                  <StatusBadge label="Phân tích AI + Bitmask" tone="confirmed" />
                )}
              </div>
            </div>

            {suggestion.recommendedCourseCodes.length > 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  marginBottom: 'var(--space-3)',
                }}
              >
                <span className="field-label">Môn học đề xuất:</span>
                {suggestion.recommendedCourseCodes.map((code) => (
                  <StatusBadge key={code} label={code} tone="accent" mono />
                ))}
              </div>
            ) : null}

            {suggestion.guardrailWarnings.length > 0 ? (
              <div className="notice-banner notice-banner-warn" style={{ marginBottom: 'var(--space-3)' }}>
                <strong>Cảnh báo kiểm tra an toàn & quy chế:</strong>
                <ul className="inline-list" style={{ marginTop: '0.35rem' }}>
                  {suggestion.guardrailWarnings.map((warn, idx) => (
                    <li key={idx}>{warningText(warn)}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="text-muted" style={{ margin: 0, fontSize: '0.86rem' }}>
              {suggestion.disclaimer}
            </p>
          </section>

          {suggestion.scheduleOptions.length === 0 ? (
            <section className="ledger-panel">
              <p className="text-muted" style={{ margin: 0 }}>
                Không tìm thấy tổ hợp lớp học phần nào đáp ứng toàn bộ tiêu chí và điều kiện quy chế hiện tại.
              </p>
            </section>
          ) : (
            suggestion.scheduleOptions.map((opt, idx) => {
              const showGrid = previewOptionIndex === idx;
              const previewEntries: TimetableEntry[] = opt.sections.map((sec) => ({
                id: String(sec.sectionId),
                courseCode: sec.courseCode,
                courseName: sec.courseName,
                sectionCode: sec.sectionCode,
                slots: sec.schedules,
              }));

              return (
                <section key={`${opt.optionLabel}-${idx}`} className="advisor-option-card">
                  <div className="advisor-option-header">
                    <div>
                      <h3 style={{ margin: 0 }}>{opt.optionLabel}</h3>
                      <p className="page-subtitle tabular-nums">
                        Tín chỉ gợi ý: {opt.candidateCredits} TC | Tổng tín chỉ dự kiến:{' '}
                        {opt.projectedTotalCredits} TC
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <StatusBadge
                        label={opt.bitmaskVerified ? 'Đã kiểm chứng Bitmask' : 'Chưa kiểm chứng Bitmask'}
                        tone={opt.bitmaskVerified ? 'confirmed' : 'danger'}
                      />
                      <StatusBadge
                        label={opt.policyCompliant ? 'Đạt quy chế học kỳ' : 'Cần lưu ý quy chế'}
                        tone={opt.policyCompliant ? 'confirmed' : 'reserved'}
                      />
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setPreviewOptionIndex(showGrid ? null : idx)}
                      >
                        {showGrid ? 'Ẩn lưới thời khóa biểu' : 'Xem thử trên lưới tuần'}
                      </button>
                    </div>
                  </div>

                  <p style={{ margin: 0 }}>{opt.rationale}</p>

                  {opt.policyNotes.length > 0 ? (
                    <ul className="inline-list text-muted" style={{ fontSize: '0.86rem' }}>
                      {opt.policyNotes.map((note, noteIdx) => (
                        <li key={noteIdx}>{note}</li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="table-scroll">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Mã lớp</th>
                          <th>Mã HP</th>
                          <th>Tên học phần</th>
                          <th>TC</th>
                          <th>Lịch học</th>
                          <th>Chỗ trống ước tính</th>
                        </tr>
                      </thead>
                      <tbody>
                        {opt.sections.map((sec) => (
                          <tr key={sec.sectionId}>
                            <td className="mono">{sec.sectionCode}</td>
                            <td className="mono">{sec.courseCode}</td>
                            <td>{sec.courseName}</td>
                            <td className="tabular-nums">{sec.credits}</td>
                            <td>{formatScheduleSlotsVi(sec.schedules)}</td>
                            <td className="tabular-nums">
                              {sec.estimatedAvailableSeats} / {sec.maxCapacity}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {showGrid ? (
                    <WeeklyTimetableGrid entries={previewEntries} title={`Xem thử ${opt.optionLabel}`} />
                  ) : null}
                </section>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
