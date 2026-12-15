import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ApiClient } from '@/shared/api/useApiClient';
import type { AcademicTermResponse, CourseSectionSummaryResponse } from '@/shared/lib/types';
import type { Plan } from '../../operations/planning/plan';
import { fetchSectionsByTerm } from '../../operations/operationsApi';
import type { CurriculumCourseResponse } from '../academicApi';

export function TermPlan({
  api,
  curriculumId,
  terms,
  courses,
}: {
  api: ApiClient;
  curriculumId: string;
  terms: readonly AcademicTermResponse[];
  courses: CurriculumCourseResponse[];
}) {
  const [term, setTerm] = useState('');
  const [semester, setSemester] = useState('');
  const [sections, setSections] = useState<CourseSectionSummaryResponse[] | null>(null);
  const [error, setError] = useState('');
  const semesters = [...new Set(courses.map((c) => c.recommendedSemester))];
  const target = semesters.includes(Number(semester)) ? Number(semester) : semesters[0];
  const plan = courses.filter((c) => c.recommendedSemester === target);
  useEffect(() => {
    if (!term) return;
    let live = true;
    void Promise.all([fetchSectionsByTerm(api, term), api.request<Plan>('/api/v1/admin/term-plans/' + term)])
      .then(([data, info]) => {
        const relevant = new Set(info.items.filter(i => i.curriculumId === curriculumId).flatMap(i => i.sectionIds));
        if (live) setSections(data.filter(s => relevant.has(s.id)));
      })
      .catch(() => {
        if (live) setError('Không tải được danh sách lớp. Hãy chọn lại học kỳ.');
      });
    return () => {
      live = false;
    };
  }, [term, api, curriculumId]);
  if (!courses.length) return null;
  return (
    <section className="admin-academic-form-panel">
      <h3>Đối chiếu lớp theo học kỳ</h3>
      <div className="admin-academic-form-grid">
        <label className="field-group">
          <span className="field-label">Kỳ trong chương trình</span>
          <select className="select" value={target} onChange={(e) => setSemester(e.target.value)}>
            {semesters.map((n) => (
              <option key={n} value={n}>
                Kỳ {n}
              </option>
            ))}
          </select>
        </label>
        <label className="field-group">
          <span className="field-label">Học kỳ thực tế</span>
          <select
            className="select"
            value={term}
            onChange={(e) => {
              setSections(null);
              setError('');
              setTerm(e.target.value);
            }}
          >
            <option value="">Chọn học kỳ để đối chiếu</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        {plan.length} môn · {plan.reduce((n, c) => n + c.credits, 0)} tín chỉ ·{' '}
        {plan.filter((c) => c.mandatory).length} môn bắt buộc
      </p>
      {!terms.length && <Link to="/admin/academic?tab=terms">Tạo học kỳ</Link>}
      {term && <Link className="btn btn-primary"
        to={'/admin/operations?tab=plan&term=' + term + '&curriculum=' + curriculumId + '&semester=' + target}>
        Lập kế hoạch cho kỳ {target}
      </Link>}
      {error && <div role="alert">{error}</div>}
      {term && !error && !sections && <p>Đang đối chiếu…</p>}
      {term &&
        sections &&
        plan.map((c) => {
          const classes = sections.filter((s) => s.courseId === c.courseId);
          return (
            <div className="term-plan-row" key={c.courseId}>
              <strong>
                {c.courseCode} · {c.courseName}
              </strong>
              <span>
                {classes.length
                  ? `${classes.length} lớp · ${classes.filter((s) => s.status === 'OPEN').length} đã mở · ${classes.filter((s) => !s.lecturerId).length} chưa có giảng viên`
                  : 'Chưa có lớp'}
              </span>
              <Link
                className="btn btn-sm"
                to={'/admin/operations?tab=plan&term=' + term + '&course=' + c.courseId + '&curriculum=' + curriculumId + '&semester=' + target}
              >
                Lập lớp
              </Link>
            </div>
          );
        })}
    </section>
  );
}
