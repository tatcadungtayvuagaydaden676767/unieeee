import { termCalendar } from '@/shared/lib/termCalendar';
import { ScheduleCalendar } from '@/features/teaching/ScheduleCalendar';
import { ScopeChoices } from '../../IntakeFields';
import { SectionExceptions } from './SectionExceptions';
import { TeachingPanel } from '@/features/teaching/TeachingPanel';
import { TermSchedule } from '@/features/teaching/TermSchedule';
import { lecturerName, suggestSlots, timetableConstraints } from '@/features/teaching/scheduling';
import { useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ApiClient } from '@/shared/api/useApiClient';
import {
  translateActionType,
  translateEnrollmentState,
  translateSectionStatus,
} from '@/shared/lib/formatters';
import { formatScheduleSlotsVi, formatSlotVi } from '@/shared/lib/scheduleBitmask';
import type {
  AcademicTermResponse,
  CourseResponse,
  CourseSectionDetailResponse,
  CourseSectionSummaryResponse,
  SectionStatus,
} from '@/shared/lib/types';
import { CalendarIcon, RefreshCwIcon, UsersIcon } from '@/shared/ui/icons';
import { LoadingFallback } from '@/shared/ui/LoadingFallback';
import { ProblemAlert } from '@/shared/ui/ProblemAlert';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { WeeklyTimetableGrid, type TimetableEntry } from '@/shared/ui/WeeklyTimetableGrid';
import {
  cancelCourseSection,
  createCourseSection,
  fetchSectionDetail,
  fetchSectionRoster,
  publishCourseSection,
  updateCourseSection,
  type LecturerProfileResponse,
  type ScheduleSlotRequest,
  type SectionRosterEntryResponse,
} from '../operationsApi';
import {
  countActiveWeeks,
  createDefaultScheduleSlot,
  DAY_OPTIONS,
  getEnrollmentStatusTone,
  getSectionStatusTone,
  SECTION_STATUSES,
  toggleWeekInMask,
  WEEKS_MASK_PRESETS,
} from '../operationsHelpers';

interface SectionsTabProps {
  api: ApiClient;
  selectedTerm: AcademicTermResponse | null;
  sections: CourseSectionSummaryResponse[];
  courses: CourseResponse[];
  lecturers: LecturerProfileResponse[];
  loading: boolean;
  onSectionsChanged: () => Promise<void>;
}

type FormMode =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; section: CourseSectionSummaryResponse };

const scopeCodes = (text: string) => text.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);

const WEEK_INDICES = Array.from({ length: 20 }, (_, idx) => idx);

export function SectionsTab({
  api,
  selectedTerm,
  sections,
  courses,
  lecturers,
  loading,
  onSectionsChanged,
}: SectionsTabProps) {
  const [panel, setPanel] = useState<'schedule' | 'review' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SectionStatus>('ALL');

  const [formMode, setFormMode] = useState<FormMode>({ kind: 'closed' });
  const [formCourseId, setFormCourseId] = useState('');
  const [formSectionCode, setFormSectionCode] = useState('');
  const [formLecturerId, setFormLecturerId] = useState('');
  const [formMinCapacity, setFormMinCapacity] = useState('10');
  const [formMaxCapacity, setFormMaxCapacity] = useState('50');
  const [faculties, setFaculties] = useState('');
  const [cohorts, setCohorts] = useState('');
  const [showWeekly, setShowWeekly] = useState(true);
  const [formSlots, setFormSlots] = useState<ScheduleSlotRequest[]>([createDefaultScheduleSlot()]);
  const [formValidationError, setFormValidationError] = useState<string | null>(null);
  const [formLoadingDetail, setFormLoadingDetail] = useState(false);
  const [submittingForm, setSubmittingForm] = useState(false);

  const [selectedSectionId, setSelectedSectionId] = useState<number | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<CourseSectionDetailResponse | null>(null);
  const [roster, setRoster] = useState<SectionRosterEntryResponse[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<CourseSectionSummaryResponse | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelValidationError, setCancelValidationError] = useState<string | null>(null);

  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const lecturerMap = useMemo(() => {
    const map = new Map<string, LecturerProfileResponse>();
    for (const lecturer of lecturers) {
      map.set(lecturer.id, lecturer);
    }
    return map;
  }, [lecturers]);

  useEffect(() => {
    setSelectedSectionId(null);
    setSelectedDetail(null);
    setRoster([]);
    setFormMode({ kind: 'closed' });
    setCancelTarget(null);
    setActionError(null);
    setActionNotice(null);
  }, [selectedTerm?.id]);

  const loadSectionInspector = useCallback(
    async (sectionId: number) => {
      setSelectedSectionId(sectionId);
      setDetailLoading(true);
      setActionError(null);
      try {
        const [detail, rosterEntries] = await Promise.all([
          fetchSectionDetail(api, sectionId),
          fetchSectionRoster(api, sectionId),
        ]);
        setSelectedDetail(detail);
        setRoster(rosterEntries);
      } catch (error) {
        setActionError(error);
      } finally {
        setDetailLoading(false);
      }
    },
    [api],
  );

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sections.filter((section) => {
      if (statusFilter !== 'ALL' && section.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const lecturer = section.lecturerId ? lecturerMap.get(section.lecturerId) : undefined;
      return (
        section.sectionCode.toLowerCase().includes(q) ||
        section.courseCode.toLowerCase().includes(q) ||
        section.courseName.toLowerCase().includes(q) ||
        (lecturer?.fullName.toLowerCase().includes(q) ?? false) ||
        (lecturer?.lecturerCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sections, statusFilter, searchQuery, lecturerMap]);

  const [params] = useSearchParams();
  const suggested = courses.find(course => course.id === params.get('course'));
  const openCreateForm = () => {
    setPanel(null);
    setShowWeekly(true);
    setFormMode({ kind: 'create' });
    setFormCourseId(suggested?.id ?? courses[0]?.id ?? '');
    setFormSectionCode('');
    setFaculties('');
    setCohorts('');
    setFormLecturerId('');
    setFormMinCapacity('10');
    setFormMaxCapacity('50');
    setFormSlots([createDefaultScheduleSlot()]);
    setFormValidationError(null);
    setActionError(null);
    setActionNotice(null);
  };

  const openEditForm = async (section: CourseSectionSummaryResponse) => {
    setPanel(null);
    setShowWeekly((section.schedules?.length ?? 0) < 4);
    setFormMode({ kind: 'edit', section });
    setFormCourseId(section.courseId);
    setFormSectionCode(section.sectionCode);
    setFormLecturerId(section.lecturerId ?? '');
    setFormMinCapacity(String(section.minCapacity));
    setFormMaxCapacity(String(section.maxCapacity));
    setFormValidationError(null);
    setActionError(null);
    setActionNotice(null);

    if (selectedDetail && selectedDetail.id === section.id) {
      setFaculties(selectedDetail.allowedFaculties?.join(', ') ?? '');
      setCohorts(selectedDetail.allowedCohorts?.join(', ') ?? '');
      setFormSlots(
        selectedDetail.schedules.length > 0
          ? selectedDetail.schedules.map((s) => ({
              dayOfWeek: s.dayOfWeek,
              startPeriod: s.startPeriod,
              periodCount: s.periodCount,
              weeksMask: s.weeksMask,
              roomCode: s.roomCode,
            }))
          : [createDefaultScheduleSlot()],
      );
      return;
    }

    setFormLoadingDetail(true);
    try {
      const detail = await fetchSectionDetail(api, section.id);
      setFaculties(detail.allowedFaculties?.join(', ') ?? '');
      setCohorts(detail.allowedCohorts?.join(', ') ?? '');
      setFormSlots(
        detail.schedules.length > 0
          ? detail.schedules.map((s) => ({
              dayOfWeek: s.dayOfWeek,
              startPeriod: s.startPeriod,
              periodCount: s.periodCount,
              weeksMask: s.weeksMask,
              roomCode: s.roomCode,
            }))
          : [createDefaultScheduleSlot()],
      );
    } catch (error) {
      setActionError(error);
      setFormMode({ kind: 'closed' });
    } finally {
      setFormLoadingDetail(false);
    }
  };

  const updateSlotField = (index: number, patch: Partial<ScheduleSlotRequest>) => {
    setFormValidationError(null);
    setFormSlots((prev) =>
      prev.map((slot, idx) => (idx === index ? { ...slot, ...patch } : slot)),
    );
  };

  const handleAddSlot = () => {
    setShowWeekly(true);
    setFormSlots((prev) => [...prev, createDefaultScheduleSlot()]);
  };

  const handleRemoveSlot = (index: number) => {
    setFormSlots((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
  };

  const scheduleLocked = formMode.kind === 'edit' && (
    selectedTerm?.status === 'REGISTRATION_OPEN' || formMode.section.enrolledCount > 0
  );
  const effectiveSlots = useMemo(() => {
    if (!selectedTerm || formMode.kind !== 'create') return formSlots;
    const clipped = formSlots.map(termCalendar(selectedTerm).withinTerm);
    return clipped.every((s, i) => s === formSlots[i]) ? formSlots : clipped;
  }, [selectedTerm, formMode, formSlots]);
  const slotChecks = useMemo(() => effectiveSlots.map((slot, index) => {
    const conflict = timetableConstraints(sections, formMode.kind === 'edit' ? formMode.section.id : undefined,
      formLecturerId, effectiveSlots.filter((_, i) => i !== index));
    return { warning: conflict(slot), suggestions: showWeekly ? suggestSlots(slot, conflict) : [] };
  }), [sections, formMode, formLecturerId, effectiveSlots, showWeekly]);

  const validateSectionForm = (): {
    minCap: number;
    maxCap: number;
    slots: ScheduleSlotRequest[];
  } | null => {
    const minCap = Number.parseInt(formMinCapacity, 10);
    const maxCap = Number.parseInt(formMaxCapacity, 10);

    if (!Number.isFinite(minCap) || minCap < 0) {
      setFormValidationError('Sĩ số tối thiểu phải là số nguyên không âm (>= 0).');
      return null;
    }
    if (!Number.isFinite(maxCap) || maxCap < 1) {
      setFormValidationError('Sĩ số tối đa phải từ 1 trở lên.');
      return null;
    }
    if (minCap > maxCap) {
      setFormValidationError('Sĩ số tối thiểu không được vượt quá sĩ số tối đa.');
      return null;
    }
    if (formMode.kind === 'create') {
      if (!formCourseId) {
        setFormValidationError('Vui lòng chọn học phần.');
        return null;
      }
      if (!formSectionCode.trim()) {
        setFormValidationError('Vui lòng nhập mã lớp học phần.');
        return null;
      }
    }
    if (formSlots.length === 0) {
      setFormValidationError('Lớp học phần phải có ít nhất 1 khung giờ học.');
      return null;
    }

    const cleanedSlots: ScheduleSlotRequest[] = [];
    for (let i = 0; i < formSlots.length; i += 1) {
      const slot = effectiveSlots[i];
      const room = slot.roomCode.trim();
      if (!room) {
        setFormValidationError(`Khung giờ #${i + 1}: vui lòng nhập mã phòng học.`);
        return null;
      }
      if (slot.startPeriod < 1 || slot.startPeriod > 16) {
        setFormValidationError(`Khung giờ #${i + 1}: tiết bắt đầu phải từ 1 đến 16.`);
        return null;
      }
      if (slot.periodCount < 1 || slot.startPeriod + slot.periodCount - 1 > 16) {
        setFormValidationError(
          `Khung giờ #${i + 1}: tổng số tiết vượt quá tiết 16 trong ngày.`,
        );
        return null;
      }
      if (!/^[01]{20}$/.test(slot.weeksMask) || !slot.weeksMask.includes('1')) {
        setFormValidationError(
          `Khung giờ #${i + 1}: chọn ít nhất một buổi trong học kỳ.`,
        );
        return null;
      }
      cleanedSlots.push({
        dayOfWeek: slot.dayOfWeek,
        startPeriod: slot.startPeriod,
        periodCount: slot.periodCount,
        weeksMask: slot.weeksMask,
        roomCode: room,
      });
    }

    const conflict = slotChecks.find(check => check.warning);
    if (conflict) {
      setFormValidationError(conflict.warning);
      return null;
    }
    return { minCap, maxCap, slots: cleanedSlots };
  };

  const handleSubmitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedTerm || formMode.kind === 'closed') {
      return;
    }
    setFormValidationError(null);
    setActionError(null);
    setActionNotice(null);

    const validated = validateSectionForm();
    if (!validated) {
      return;
    }

    setSubmittingForm(true);
    try {
      let saved: CourseSectionDetailResponse;
      if (formMode.kind === 'create') {
        saved = await createCourseSection(api, {
          termId: selectedTerm.id,
          courseId: formCourseId,
          lecturerId: formLecturerId ? formLecturerId : null,
          sectionCode: formSectionCode.trim(),
          minCapacity: validated.minCap,
          maxCapacity: validated.maxCap,
          allowedFaculties: scopeCodes(faculties),
          allowedCohorts: scopeCodes(cohorts),
          scheduleSlots: validated.slots,
        });
        setActionNotice(`Đã tạo lớp học phần ${saved.sectionCode} thành công.`);
      } else {
        saved = await updateCourseSection(api, formMode.section.id, {
          unassignLecturer: !formLecturerId && !!formMode.section.lecturerId,
          lecturerId: formLecturerId ? formLecturerId : null,
          minCapacity: validated.minCap,
          maxCapacity: validated.maxCap,
          allowedFaculties: scopeCodes(faculties),
          allowedCohorts: scopeCodes(cohorts),
          scheduleSlots: validated.slots,
        });
        setActionNotice(`Đã cập nhật lớp học phần ${saved.sectionCode}.`);
      }

      setFormMode({ kind: 'closed' });
      await onSectionsChanged();
      await loadSectionInspector(saved.id);
    } catch (error) {
      setActionError(error);
    } finally {
      setSubmittingForm(false);
    }
  };

  const handlePublishSection = async (section: CourseSectionSummaryResponse) => {
    setActionBusyId(section.id);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated = await publishCourseSection(api, section.id);
      setActionNotice(`Đã mở lớp học phần ${updated.sectionCode} (DRAFT → OPEN).`);
      await onSectionsChanged();
      if (selectedSectionId === section.id) {
        setSelectedDetail(updated);
      }
    } catch (error) {
      setActionError(error);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmCancel = async (event: FormEvent) => {
    event.preventDefault();
    if (!cancelTarget) {
      return;
    }
    const trimmed = cancelReason.trim();
    if (!trimmed) {
      setCancelValidationError('Vui lòng nhập lý do hủy lớp học phần.');
      return;
    }

    setCancelValidationError(null);
    setActionBusyId(cancelTarget.id);
    setActionError(null);
    setActionNotice(null);

    try {
      const updated = await cancelCourseSection(api, cancelTarget.id, { reason: trimmed });
      setActionNotice(`Đã hủy lớp học phần ${updated.sectionCode}.`);
      setCancelTarget(null);
      setCancelReason('');
      await onSectionsChanged();
      if (selectedSectionId === updated.id) {
        setSelectedDetail(updated);
      }
    } catch (error) {
      setActionError(error);
    } finally {
      setActionBusyId(null);
    }
  };

  const inspectorTimetableEntries = useMemo<TimetableEntry[]>(() => {
    if (!selectedDetail || selectedDetail.schedules.length === 0) {
      return [];
    }
    return [
      {
        id: String(selectedDetail.id),
        courseCode: selectedDetail.courseCode,
        courseName: selectedDetail.courseName,
        sectionCode: selectedDetail.sectionCode,
        status: selectedDetail.status,
        slots: selectedDetail.schedules,
      },
    ];
  }, [selectedDetail]);

  if (!selectedTerm) {
    return (
      <div className="notice-banner">
        Chưa có học kỳ nào được chọn. Hãy tạo học kỳ ở phân hệ Danh mục học vụ trước khi mở lớp học phần.
      </div>
    );
  }

  return (
    <div className="admin-ops-stack">
      {selectedTerm.status === 'REGISTRATION_OPEN' ? (
        <div className="notice-banner notice-banner-warn" role="status">
          <strong>Cổng đăng ký đang mở (REGISTRATION_OPEN):</strong> Mọi cập nhật sĩ số tối đa hoặc hủy
          lớp học phần tại đây sẽ tự động phát sự kiện <strong>Hot Delta</strong> để đồng bộ trực tiếp sang
          cụm đăng ký thời gian thực.
        </div>
      ) : (
        <div className="notice-banner">
          Đang quản lý lớp học phần cho học kỳ <strong>{selectedTerm.code}</strong> ({selectedTerm.name}).
        </div>
      )}

      {actionError ? (
        <ProblemAlert
          error={actionError}
          title="Thao tác lớp học phần không thành công"
          onDismiss={() => setActionError(null)}
        />
      ) : null}

      {actionNotice ? (
        <div className="notice-banner" role="status">
          {actionNotice}
        </div>
      ) : null}

      {formMode.kind === 'closed' && <>
        <div className="teaching-controls">
          <button className="btn" aria-expanded={panel === 'schedule'}
            onClick={() => setPanel(panel === 'schedule' ? null : 'schedule')}>
            Lịch phòng và giảng viên
          </button>
          {selectedTerm.status !== 'COMPLETED' && <button className="btn" aria-expanded={panel === 'review'}
            onClick={() => setPanel(panel === 'review' ? null : 'review')}>
            Duyệt đăng ký dạy
          </button>}
        </div>
        {panel === 'schedule' && <TermSchedule term={selectedTerm} key={selectedTerm.id} sections={sections} />}
        {panel === 'review' && selectedTerm.status !== 'COMPLETED' &&
          <TeachingPanel key={selectedTerm.id} mode="review" api={api} termId={selectedTerm.id}
            lecturers={lecturers} onDecision={async () => {
              setSelectedDetail(null);
              setSelectedSectionId(null);
              await onSectionsChanged();
            }} />}
      </>}

      <div className="admin-ops-filter-bar">
        <div className="admin-ops-filter-controls">
          <label className="field-group admin-ops-search-field">
            <span className="field-label">Tìm lớp học phần</span>
            <input
              type="search"
              className="input"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Nhập mã lớp, mã môn, tên môn hoặc giảng viên..."
            />
          </label>

          <label className="field-group">
            <span className="field-label">Trạng thái lớp</span>
            <select
              className="select"
              aria-label="Lọc lớp học phần theo trạng thái"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as 'ALL' | SectionStatus)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              {SECTION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {translateSectionStatus(status)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={openCreateForm}
          disabled={courses.length === 0}
        >
          {suggested ? 'Mở lớp cho ' + suggested.code : 'Mở lớp học phần mới'}
        </button>
      </div>

      {formMode.kind !== 'closed' ? (
        <form
          className="admin-ops-form-panel"
          onSubmit={(event) => void handleSubmitForm(event)}
          aria-label={
            formMode.kind === 'create'
              ? 'Biểu mẫu tạo lớp học phần'
              : `Biểu mẫu chỉnh sửa lớp ${formMode.section.sectionCode}`
          }
        >
          <div className="ledger-panel-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 style={{ margin: 0 }}>
                {formMode.kind === 'create'
                  ? 'Tạo lớp học phần mới'
                  : `Chỉnh sửa lớp ${formMode.section.sectionCode}`}
              </h2>
              <p className="page-subtitle">
                Chọn giảng viên hoặc để trống để nhận đơn đăng ký dạy.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setFormMode({ kind: 'closed' })}
            >
              Đóng biểu mẫu
            </button>
          </div>

          {formLoadingDetail ? (
            <LoadingFallback label="Đang tải chi tiết lịch học lớp..." />
          ) : (
            <>
              <div className="admin-ops-form-grid">
                {formMode.kind === 'create' ? (
                  <>
                    <label className="field-group">
                      <span className="field-label">Học phần</span>
                      <select
                        className="select"
                        aria-label="Học phần"
                        value={formCourseId}
                        onChange={(event) => setFormCourseId(event.target.value)}
                      >
                        {courses.map((course) => (
                          <option key={course.id} value={course.id}>
                            {course.code} — {course.name} ({course.credits} TC)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="field-group">
                      <span className="field-label">Mã lớp học phần</span>
                      <input
                        type="text"
                        className="input mono"
                        value={formSectionCode}
                        onChange={(event) => setFormSectionCode(event.target.value)}
                        placeholder="Ví dụ: CS201-01"
                        maxLength={64}
                      />
                    </label>
                  </>
                ) : (
                  <div className="admin-ops-kv">
                    <span className="admin-ops-kv-label">Học phần</span>
                    <span className="admin-ops-kv-value">
                      <span className="mono">{formMode.section.courseCode}</span> —{' '}
                      {formMode.section.courseName}
                    </span>
                  </div>
                )}

                <label className="field-group">
                  <span className="field-label">Giảng viên phụ trách</span>
                  <select
                    className="select"
                    aria-label="Giảng viên phụ trách"
                    value={formLecturerId}
                    onChange={(event) => setFormLecturerId(event.target.value)}
                  >
                    <option value="">Chưa phân công · Nhận đăng ký dạy</option>
                    {lecturers.filter(t => t.status === "ACTIVE" || t.id === formLecturerId).map((lecturer) => (
                      <option key={lecturer.id} value={lecturer.id}>
                        {lecturer.lecturerCode} — {lecturerName(lecturer)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-group">
                  <span className="field-label">Sĩ số tối thiểu</span>
                  <input
                    type="number"
                    className="input tabular-nums"
                    min={0}
                    value={formMinCapacity}
                    onChange={(event) => setFormMinCapacity(event.target.value)}
                  />
                </label>

                <label className="field-group">
                  <span className="field-label">Sĩ số tối đa</span>
                  <input
                    type="number"
                    className="input tabular-nums"
                    min={1}
                    value={formMaxCapacity}
                    onChange={(event) => setFormMaxCapacity(event.target.value)}
                  />
                </label>
              </div>

              <div className="admin-ops-slot-card">
                <h3>Đối tượng đăng ký</h3>
                <p className="text-muted">
                  Để trống để không giới hạn khoa hoặc khóa. Chọn nhiều khoa để mở lớp học chung.
                  Sinh viên vẫn cần có môn trong chương trình đào tạo.
                </p>
                <label className="field-group">
                  <span className="field-label">Khoa được phép</span>
                  <input className="input" value={faculties} placeholder="Ví dụ CT, AT"
                    onChange={(event) => setFaculties(event.target.value)} />
                </label>
                <ScopeChoices facultyOnly value={faculties} onChange={setFaculties} />
                <label className="field-group">
                  <span className="field-label">Khóa được phép</span>
                  <input className="input" value={cohorts} placeholder="Ví dụ CT11, AT25"
                    onChange={(event) => setCohorts(event.target.value)} />
                </label>
                <ScopeChoices value={cohorts} onChange={setCohorts} />
                <span className="text-muted">
                  Khóa trước cùng khoa được học lại hoặc cải thiện nếu đủ điều kiện của đợt đăng ký.
                </span>
              </div>

              <fieldset className="admin-ops-slot-list" disabled={scheduleLocked}
                style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
                <div className="admin-ops-slot-header">
                  <div>
                    <h3 style={{ margin: 0 }}>Xếp lịch học</h3>
                    <span className="text-muted" style={{ fontSize: '0.84rem' }}>
                       {scheduleLocked ? 'Lịch đã khóa vì cổng đang mở hoặc lớp đã có sinh viên.' :
                        'Chọn phòng, tiết và tuần học. Đổi lịch sẽ đóng các đơn đăng ký dạy đang chờ.'}
                    </span>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={handleAddSlot}>
                    + Thêm khung giờ
                  </button>
                </div>

                {!scheduleLocked && <ScheduleCalendar
                  key={formMode.kind === 'edit' ? formMode.section.id : 'new'}
                  term={selectedTerm} slots={effectiveSlots}
                  onChange={next => { setFormValidationError(null); setShowWeekly(false); setFormSlots(next); }}
                />}
                {formSlots !== effectiveSlots && <span className="text-muted">
                  Chỉ các ngày trong học kỳ được tính và lưu.
                </span>}
                {!scheduleLocked && formSlots.length > 0 && <button className="btn btn-sm" type="button"
                  aria-expanded={showWeekly} onClick={() => setShowWeekly(!showWeekly)}>
                  {showWeekly ? 'Thu gọn khung giờ theo tuần' : 'Chỉnh khung giờ theo tuần'}
                </button>}
                {!showWeekly && slotChecks.find(c => c.warning)?.warning && <div role="alert" className="teaching-warning">
                  {slotChecks.find(c => c.warning)?.warning}
                </div>}
                {(showWeekly || scheduleLocked) && formSlots.map((slot, index) => (
                  <div key={index} className="admin-ops-slot-card">
                    <div className="admin-ops-slot-header">
                      <span style={{ fontWeight: 600 }}>
                        Khung giờ #{index + 1}: {formatSlotVi(slot)} —{' '}
                        <span className="tabular-nums">{countActiveWeeks(slot.weeksMask)} tuần</span>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        disabled={formSlots.length <= 1}
                        onClick={() => handleRemoveSlot(index)}
                      >
                        Xóa khung giờ
                      </button>
                    </div>

                    <div className="admin-ops-slot-fields">
                      <label className="field-group">
                        <span className="field-label">Thứ</span>
                        <select
                          className="select"
                          aria-label={`Thứ khung giờ ${index + 1}`}
                          value={slot.dayOfWeek}
                          onChange={(event) =>
                            updateSlotField(index, {
                              dayOfWeek: Number.parseInt(event.target.value, 10),
                            })
                          }
                        >
                          {DAY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="field-group">
                        <span className="field-label">Tiết bắt đầu</span>
                        <select className="select" aria-label={`Tiết bắt đầu khung giờ ${index + 1}`}
                          value={slot.startPeriod} onChange={event => {
                            const startPeriod = Number(event.target.value);
                            updateSlotField(index, { startPeriod, periodCount: Math.min(slot.periodCount, 17 - startPeriod) });
                          }}>
                          {Array.from({ length: 16 }, (_, i) => <option key={i}>{i + 1}</option>)}
                        </select>
                      </label>

                      <label className="field-group">
                        <span className="field-label">Tiết kết thúc</span>
                        <select className="select" aria-label={`Tiết kết thúc khung giờ ${index + 1}`}
                          value={slot.startPeriod + slot.periodCount - 1}
                          onChange={event => updateSlotField(index, {
                            periodCount: Number(event.target.value) - slot.startPeriod + 1,
                          })}>
                          {Array.from({ length: 17 - slot.startPeriod }, (_, i) =>
                            <option key={i}>{i + slot.startPeriod}</option>)}
                        </select>
                      </label>

                      <label className="field-group">
                        <span className="field-label">Phòng học</span>
                        <input
                          type="text"
                          className="input mono"
                          aria-label={`Phòng học khung giờ ${index + 1}`}
                          value={slot.roomCode}
                          onChange={(event) => updateSlotField(index, { roomCode: event.target.value })}
                          placeholder="Ví dụ: H1-301"
                          maxLength={64}
                        />
                      </label>
                    </div>

                    <div className="admin-ops-week-presets">
                      <span className="field-label">Chọn nhanh tuần học:</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          updateSlotField(index, { weeksMask: WEEKS_MASK_PRESETS.WEEKS_1_15 })
                        }
                      >
                        Tuần 1–15
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          updateSlotField(index, { weeksMask: WEEKS_MASK_PRESETS.WEEKS_1_20 })
                        }
                      >
                        Tuần 1–20
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          updateSlotField(index, { weeksMask: WEEKS_MASK_PRESETS.WEEKS_ODD })
                        }
                      >
                        Tuần lẻ
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          updateSlotField(index, { weeksMask: WEEKS_MASK_PRESETS.WEEKS_EVEN })
                        }
                      >
                        Tuần chẵn
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          updateSlotField(index, { weeksMask: WEEKS_MASK_PRESETS.WEEKS_NONE })
                        }
                      >
                        Bỏ chọn hết
                      </button>
                    </div>

                    <div className="admin-ops-week-grid" role="group" aria-label={`Tuần học khung giờ ${index + 1}`}>
                      {WEEK_INDICES.map((weekIdx) => {
                        const active = slot.weeksMask.charAt(weekIdx) === '1';
                        return (
                          <button
                            key={weekIdx}
                            type="button"
                            aria-pressed={active}
                            className={`admin-ops-week-chip ${active ? 'active' : ''}`}
                            onClick={() =>
                              updateSlotField(index, {
                                weeksMask: toggleWeekInMask(slot.weeksMask, weekIdx),
                              })
                            }
                          >
                            T{weekIdx + 1}
                          </button>
                        );
                      })}
                    </div>

                    {slotChecks[index].warning && <p className="teaching-warning" role="alert">
                      {slotChecks[index].warning}
                    </p>}
                    {!scheduleLocked && <div className="teaching-controls teaching-slots">
                      {!slot.roomCode.trim() ? 'Nhập phòng để tìm giờ trống.' : !slotChecks[index].suggestions.length ?
                        'Không tìm thấy giờ trống khác.' : <>
                        <strong>Gợi ý giờ trống</strong>
                        {slotChecks[index].suggestions.map(suggestion =>
                          <button type="button" className="btn btn-sm" key={suggestion.dayOfWeek}
                            onClick={() => updateSlotField(index, suggestion)}>
                            {DAY_OPTIONS[suggestion.dayOfWeek - 1].label} · tiết {suggestion.startPeriod}–{suggestion.startPeriod + suggestion.periodCount - 1}
                          </button>)}
                      </>}
                    </div>}
                  </div>
                ))}
              </fieldset>

              {formValidationError ? (
                <div className="problem-alert" role="alert">
                  {formValidationError}
                </div>
              ) : null}

              <div className="admin-ops-form-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFormMode({ kind: 'closed' })}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingForm}>
                  {submittingForm
                    ? 'Đang lưu...'
                    : formMode.kind === 'create'
                      ? 'Lưu lớp học phần'
                      : 'Cập nhật lớp học phần'}
                </button>
              </div>
            </>
          )}
        </form>
      ) : null}

      {cancelTarget ? (
        <form
          className="admin-ops-cancel-panel"
          onSubmit={(event) => void handleConfirmCancel(event)}
          aria-label={`Xác nhận hủy lớp ${cancelTarget.sectionCode}`}
        >
          <div className="ledger-panel-header" style={{ marginBottom: 0 }}>
            <div>
              <h3 style={{ margin: 0 }}>Hủy lớp học phần {cancelTarget.sectionCode}</h3>
              <p className="page-subtitle">
                Hành động này sẽ chuyển trạng thái lớp sang Đã hủy và khóa đăng ký mới.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setCancelTarget(null);
                setCancelValidationError(null);
              }}
            >
              Đóng
            </button>
          </div>

          <label className="field-group">
            <span className="field-label">Lý do hủy lớp (bắt buộc)</span>
            <textarea
              className="textarea"
              rows={2}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Ví dụ: Không đủ sĩ số tối thiểu theo quy chế mở lớp"
              maxLength={500}
            />
          </label>

          {cancelValidationError ? (
            <p style={{ margin: 0, color: 'var(--signal-danger-ink)', fontWeight: 600 }}>
              {cancelValidationError}
            </p>
          ) : null}

          <div className="admin-ops-form-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setCancelTarget(null);
                setCancelValidationError(null);
              }}
            >
              Quay lại
            </button>
            <button
              type="submit"
              className="btn btn-danger"
              disabled={actionBusyId === cancelTarget.id}
            >
              {actionBusyId === cancelTarget.id ? 'Đang hủy lớp...' : 'Xác nhận hủy lớp'}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <LoadingFallback label="Đang tải danh sách lớp học phần..." />
      ) : filteredSections.length === 0 ? (
        <div className="admin-ops-empty">
          Không có lớp học phần nào khớp với bộ lọc hiện tại trong học kỳ {selectedTerm.code}.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Mã lớp HP</th>
                <th>Học phần</th>
                <th>Tín chỉ</th>
                <th>Giảng viên</th>
                <th>Sĩ số</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredSections.map((section) => {
                const lecturer = section.lecturerId
                  ? lecturerMap.get(section.lecturerId)
                  : undefined;
                const isSelected = selectedSectionId === section.id;
                const busy = actionBusyId === section.id;

                return (
                  <tr
                    key={section.id}
                    className={isSelected ? 'admin-ops-row-selected' : undefined}
                  >
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {section.sectionCode}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                        <span className="mono text-muted" style={{ fontSize: '0.8rem' }}>
                          {section.courseCode}
                        </span>
                        <span style={{ fontWeight: 550 }}>{section.courseName}</span>
                        {section.schedules?.length ? <small>{formatScheduleSlotsVi(section.schedules)}</small> : null}
                      </div>
                    </td>
                    <td className="tabular-nums">{section.credits}</td>
                    <td>
                      {lecturer
                        ? lecturerName(lecturer)
                        : 'Chưa phân công'}
                    </td>
                    <td className="tabular-nums">
                      <div>
                        <strong>{section.enrolledCount}</strong> / {section.maxCapacity}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                        Còn trống: {section.availableSeats} (tối thiểu {section.minCapacity})
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        label={translateSectionStatus(section.status)}
                        tone={getSectionStatusTone(section.status)}
                      />
                    </td>
                    <td>
                      <div className="admin-ops-action-group">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => void loadSectionInspector(section.id)}
                        >
                          Chi tiết & DS SV
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => void openEditForm(section)}
                        >
                          Sửa
                        </button>
                        {section.status === 'DRAFT' ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={busy}
                            onClick={() => void handlePublishSection(section)}
                          >
                            Mở lớp
                          </button>
                        ) : null}
                        {section.status !== 'CANCELLED' ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            disabled={busy}
                            onClick={() => {
                              setCancelTarget(section);
                              setCancelReason('');
                              setCancelValidationError(null);
                            }}
                          >
                            Hủy lớp
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedSectionId !== null ? (
        <section className="admin-ops-inspector" aria-label="Chi tiết lớp học phần">
          {detailLoading ? (
            <LoadingFallback label="Đang tải chi tiết lịch học và danh sách sinh viên..." />
          ) : selectedDetail ? (
            <>
              <div className="ledger-panel-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 style={{ margin: 0 }}>
                    Chi tiết lớp <span className="mono">{selectedDetail.sectionCode}</span> —{' '}
                    {selectedDetail.courseName}
                  </h2>
                  <p className="page-subtitle">
                    Lịch học: {formatScheduleSlotsVi(selectedDetail.schedules)}
                  </p>
                </div>
                <div className="admin-ops-action-group">
                  <StatusBadge
                    label={translateSectionStatus(selectedDetail.status)}
                    tone={getSectionStatusTone(selectedDetail.status)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void loadSectionInspector(selectedDetail.id)}
                  >
                    <RefreshCwIcon />
                    Làm mới
                  </button>
                </div>
              </div>

              <div className="admin-ops-kv-grid">
                <div className="admin-ops-kv">
                  <span className="admin-ops-kv-label">Học phần</span>
                  <span className="admin-ops-kv-value">
                    <span className="mono">{selectedDetail.courseCode}</span> ({selectedDetail.credits}{' '}
                    tín chỉ)
                  </span>
                </div>
                <div className="admin-ops-kv">
                  <span className="admin-ops-kv-label">Sĩ số hiện tại</span>
                  <span className="admin-ops-kv-value tabular-nums">
                    {selectedDetail.enrolledCount} / {selectedDetail.maxCapacity} (còn{' '}
                    {selectedDetail.availableSeats} chỗ)
                  </span>
                </div>
                <div className="admin-ops-kv">
                  <span className="admin-ops-kv-label">Sĩ số tối thiểu</span>
                  <span className="admin-ops-kv-value tabular-nums">
                    {selectedDetail.minCapacity} sinh viên
                  </span>
                </div>
                <div className="admin-ops-kv">
                  <span className="admin-ops-kv-label">Giảng viên</span>
                  <span className="admin-ops-kv-value">
                    {selectedDetail.lecturerId && lecturerMap.get(selectedDetail.lecturerId)
                      ? lecturerName(lecturerMap.get(selectedDetail.lecturerId)!)
                      : 'Chưa phân công'}
                  </span>
                </div>
              </div>

              <div>
                <strong>Khoa </strong>{selectedDetail.allowedFaculties?.join(', ') || 'Không giới hạn'}
                {' · '}<strong>Khóa </strong>{selectedDetail.allowedCohorts?.join(', ') || 'Không giới hạn'}
              </div>
              <SectionExceptions key={selectedDetail.id} api={api} sectionId={selectedDetail.id} />

              {selectedDetail.cancelReason ? (
                <div className="notice-banner notice-banner-warn">
                  <strong>Lý do hủy lớp:</strong> {selectedDetail.cancelReason}
                </div>
              ) : null}

              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <CalendarIcon />
                  Thời khóa biểu lớp học phần
                </h3>
                <WeeklyTimetableGrid term={selectedTerm}
                  entries={inspectorTimetableEntries}
                  title={`Lịch học lớp ${selectedDetail.sectionCode}`}
                  emptyMessage="Lớp học phần này chưa có khung giờ học."
                />
              </div>

              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <UsersIcon />
                  Danh sách sinh viên đã ghi danh ({roster.length})
                </h3>
                {roster.length === 0 ? (
                  <div className="admin-ops-empty">
                    Chưa có sinh viên nào đăng ký lớp học phần này.
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Mã SV</th>
                          <th>Họ và tên</th>
                          <th>Email</th>
                          <th>Khóa</th>
                          <th>Hình thức</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roster.map((entry) => (
                          <tr key={entry.enrollmentId}>
                            <td className="mono">{entry.studentCode}</td>
                            <td style={{ fontWeight: 550 }}>{entry.fullName}</td>
                            <td>{entry.email}</td>
                            <td className="mono">{entry.cohortCode}</td>
                            <td>{translateActionType(entry.actionType)}</td>
                            <td>
                              <StatusBadge
                                label={translateEnrollmentState(entry.status)}
                                tone={getEnrollmentStatusTone(entry.status)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
