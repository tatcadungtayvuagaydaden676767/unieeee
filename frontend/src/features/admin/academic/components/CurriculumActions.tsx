import { useState } from 'react';
import type { ApiClient } from '@/shared/api/useApiClient';
import type { CurriculumCourseResponse, CurriculumResponse } from '../academicApi';

export function CurriculumActions({
  api,
  curriculumId,
  item,
  onSaved,
}: {
  api: ApiClient;
  curriculumId: string;
  item: CurriculumCourseResponse;
  onSaved: (value: CurriculumResponse) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [semester, setSemester] = useState(item.recommendedSemester);
  const [required, setRequired] = useState(item.mandatory);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(remove: boolean) {
    if (
      remove &&
      !window.confirm(`Gỡ ${item.courseCode} khỏi chương trình? Môn vẫn còn trong danh mục.`)
    )
      return;
    setBusy(true);
    setError('');
    try {
      const path = '/api/v1/academic/curricula/' + curriculumId + '/courses';
      const updated = await api.request<CurriculumResponse>(
        remove ? path + '/' + item.courseId : path,
        remove
          ? { method: 'DELETE' }
          : {
              method: 'PATCH',
              body: {
                courseId: item.courseId,
                recommendedSemester: semester,
                mandatory: required,
              },
            },
      );
      onSaved(updated);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể cập nhật chương trình.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-academic-form-actions">
      {editing ? (
        <>
          <select
            className="select"
            aria-label="Học kỳ mới"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            {Array.from({ length: 16 }, (_, i) => (
              <option key={i} value={i + 1}>
                Học kỳ {i + 1}
              </option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
            />{' '}
            Bắt buộc
          </label>
          <button
            disabled={busy}
            className="btn btn-sm btn-primary"
            onClick={() => void save(false)}
          >
            Lưu
          </button>
          <button disabled={busy} className="btn btn-sm" onClick={() => setEditing(false)}>
            Hủy
          </button>
        </>
      ) : (
        <>
          <button
            className="btn btn-sm"
            disabled={busy}
            onClick={() => {
              setSemester(item.recommendedSemester);
              setRequired(item.mandatory);
              setEditing(true);
            }}
          >
            Sửa
          </button>
          <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => void save(true)}>
            Gỡ môn
          </button>
        </>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
