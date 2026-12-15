import { useEffect, useState, type FormEvent } from 'react';
import type { ApiClient } from '@/shared/api/useApiClient';
import { ProblemAlert } from '@/shared/ui/ProblemAlert';

interface Grant {
  studentId: string;
  studentCode: string;
  fullName: string;
  reason: string;
}

export function SectionExceptions({ api, sectionId }: { api: ApiClient; sectionId: number }) {
  const path = `/api/v1/admin/sections/${sectionId}/exceptions`;
  const [grants, setGrants] = useState<Grant[]>([]);
  const [studentCode, setStudentCode] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.request<Grant[]>(path)
      .then((data) => { if (active) setGrants(data); })
      .catch((err) => { if (active) setError(err); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [api, path]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const grant = await api.request<Grant>(path, {
        method: 'PUT',
        body: { studentCode: studentCode.trim(), reason: reason.trim() },
      });
      setGrants((prev) => [grant, ...prev.filter((g) => g.studentId !== grant.studentId)]);
      setNotice(`Đã lưu ngoại lệ cho ${grant.fullName} (${grant.studentCode}).`);
      setStudentCode('');
      setReason('');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(grant: Grant) {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      await api.request<void>(`${path}/${grant.studentId}`, { method: 'DELETE' });
      setGrants((prev) => prev.filter((g) => g.studentId !== grant.studentId));
      setNotice(`Đã thu hồi ngoại lệ của ${grant.studentCode}. Đăng ký hiện có được giữ nguyên.`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-ops-slot-card" aria-label="Ngoại lệ đăng ký">
      <h3>Ngoại lệ đăng ký ({grants.length})</h3>
      <p className="text-muted">
        Chỉ miễn điều kiện chương trình, khoa và khóa của lớp này. Sinh viên vẫn phải tự đăng ký
        đúng đợt và đáp ứng các điều kiện học vụ khác.
      </p>
      <form onSubmit={save} style={{ display: 'flex', alignItems: 'end', gap: 12, flexWrap: 'wrap' }}>
        <label className="field-group">
          <span className="field-label">Mã sinh viên</span>
          <input className="input" required maxLength={32} value={studentCode}
            onChange={(e) => setStudentCode(e.target.value)} />
        </label>
        <label className="field-group" style={{ flex: '1 1 16rem' }}>
          <span className="field-label">Lý do cấp ngoại lệ</span>
          <input className="input" required maxLength={500} value={reason}
            onChange={(e) => setReason(e.target.value)} />
        </label>
        <button className="btn btn-primary" disabled={busy || !studentCode.trim() || !reason.trim()}>
          Cấp ngoại lệ
        </button>
      </form>
      <ProblemAlert error={error} />
      {notice && <p role="status">{notice}</p>}
      {grants.map((grant) => (
        <div key={grant.studentId} className="admin-ops-slot-header">
          <div>
            <strong>{grant.studentCode} · {grant.fullName}</strong>
            <div style={{ overflowWrap: 'anywhere' }}>{grant.reason}</div>
          </div>
          <button type="button" className="btn btn-sm" disabled={busy}
            aria-label={`Thu hồi ngoại lệ của ${grant.studentCode}`} onClick={() => void revoke(grant)}>
            Thu hồi
          </button>
        </div>
      ))}
    </section>
  );
}
