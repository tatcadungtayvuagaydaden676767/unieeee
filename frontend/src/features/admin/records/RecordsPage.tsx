import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApiClient } from '@/shared/api/useApiClient';
import './records.css';

const types = {
  STUDENT: 'Sinh viên',
  LECTURER: 'Giảng viên',
  TERM: 'Học kỳ',
  COURSE: 'Môn học',
  SECTION: 'Lớp học phần',
  FACULTY: 'Khoa',
  MAJOR: 'Ngành',
  CURRICULUM: 'Chương trình khung',
};
const titles = { ARCHIVE: 'Chuyển vào thùng rác', RESTORE: 'Khôi phục', PURGE: 'Xóa vĩnh viễn' };
type Action = keyof typeof titles;
type Item = {
  id: string;
  code: string;
  label: string;
  deletedAt: string | null;
  protectedRecord: boolean;
};
type Result = { id: string; error?: string | null };
const pageSize = 50;
export default function RecordsPage() {
  const api = useApiClient();
  const [params, setParams] = useSearchParams();
  const raw = params.get('type') || '';
  const type = Object.hasOwn(types, raw) ? (raw as keyof typeof types) : 'STUDENT';
  const trash = params.get('trash') === 'true';
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [version, reload] = useState(0);
  const url = '/api/v1/admin/records/' + type;
  useEffect(() => {
    let live = true;
    setLoading(true);
    setSelected([]);
    setItems([]);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        trash: String(trash),
        search: query,
        offset: String(offset),
      });
      void api
        .request<Item[]>(url + '?' + params.toString())
        .then((data) => {
          if (!live) return;
          if (!data.length && offset > 0) setOffset(Math.max(0, offset - pageSize));
          else setItems(data);
        })
        .catch((e) => {
          if (live) setErrors([e.message || 'Không thể tải dữ liệu.']);
        })
        .finally(() => {
          if (live) setLoading(false);
        });
    }, 180);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [api, url, trash, query, offset, version]);

  function navigate(next: string, bin: boolean) {
    setQuery('');
    setOffset(0);
    setNotice('');
    setErrors([]);
    setParams({ type: next, trash: String(bin) });
  }
  const page = items.slice(0, pageSize);
  const available = page.filter((r) => !r.protectedRecord);
  async function run(action: Action, ids: string[]) {
    const rows = page.filter((r) => ids.includes(r.id) && !r.protectedRecord);
    if (!rows.length || busy) return;
    const summary = rows
      .slice(0, 5)
      .map((r) => r.code + ' · ' + r.label)
      .join('\n');
    const warning =
      action === 'PURGE'
        ? 'Thao tác này không thể hoàn tác. Nếu đây là tài khoản, danh tính đăng nhập cũng sẽ bị xóa.'
        : action === 'ARCHIVE'
          ? 'Bạn có thể khôi phục. Sinh viên và giảng viên trong thùng rác sẽ bị khóa đăng nhập.'
          : 'Dữ liệu sẽ trở lại danh sách.';
    if (
      !window.confirm(
        `${titles[action]} ${rows.length} mục?\n${summary}${rows.length > 5 ? '\n…' : ''}\n\n${warning}`,
      )
    )
      return;
    setBusy(true);
    setNotice('');
    setErrors([]);
    try {
      const results = await api.request<Result[]>(url, {
        method: 'POST',
        body: { action, ids: rows.map((r) => r.id) },
      });
      const failures = results.filter((r) => r.error);
      setErrors(
        failures.map((r) => (rows.find((it) => it.id === r.id)?.code || r.id) + ' — ' + r.error),
      );
      setNotice(
        `${titles[action]} thành công ${results.length - failures.length}/${rows.length} mục.`,
      );
      reload((v) => v + 1);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'Không thể thực hiện yêu cầu.']);
    } finally {
      setBusy(false);
    }
  }
  const buttons = (ids: string[], single = false) => (
    <div className="records-actions">
      {trash && (
        <button
          className="btn btn-sm"
          disabled={busy || !ids.length}
          onClick={() => void run('RESTORE', ids)}
        >
          Khôi phục
        </button>
      )}
      <button
        className="btn btn-sm btn-danger"
        disabled={busy || !ids.length}
        onClick={() => void run(trash ? 'PURGE' : 'ARCHIVE', ids)}
      >
        {trash ? 'Xóa vĩnh viễn' : single ? 'Xóa' : 'Chuyển vào thùng rác'}
      </button>
    </div>
  );
  return (
    <section className="records-page">
      <div className="page-header">
        <div>
          <h1>Xóa & khôi phục</h1>
          <p className="page-subtitle">
            Mã và email vẫn được giữ khi mục nằm trong thùng rác. Chỉ xóa vĩnh viễn được dữ liệu
            chưa có lịch sử hoặc liên kết cần giữ.
          </p>
        </div>
      </div>
      <div className="ledger-panel">
        <div className="records-toolbar">
          <label className="field-group">
            <span className="field-label">Loại dữ liệu</span>
            <select
              className="select"
              value={type}
              disabled={busy}
              onChange={(e) => navigate(e.target.value, trash)}
            >
              {Object.entries(types).map(([key, title]) => (
                <option value={key} key={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label className="field-group">
            <span className="field-label">Tìm trong danh sách</span>
            <input
              type="search"
              className="input"
              placeholder="Nhập mã hoặc tên…"
              disabled={busy}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOffset(0);
                setNotice('');
                setErrors([]);
              }}
            />
          </label>
          <div className="records-actions">
            {[false, true].map((bin) => (
              <button
                key={String(bin)}
                disabled={busy}
                className={trash === bin ? 'btn btn-primary' : 'btn'}
                aria-pressed={trash === bin}
                onClick={() => navigate(type, bin)}
              >
                {bin ? 'Thùng rác' : 'Đang sử dụng'}
              </button>
            ))}
          </div>
        </div>
        {notice && <p role="status">{notice}</p>}
        {errors.length > 0 && (
          <div className="records-errors" role="alert">
            {errors.map((err, i) => (
              <div key={i}>{err}</div>
            ))}
          </div>
        )}
        {selected.length > 0 && (
          <div className="records-selection">
            Đã chọn {selected.length} mục {buttons(selected)}
          </div>
        )}
        {loading ? (
          <p>Đang tải…</p>
        ) : !page.length ? (
          <p>
            {trash ? 'Thùng rác trống hoặc không có mục phù hợp.' : 'Không có dữ liệu phù hợp.'}
          </p>
        ) : (
          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả trên trang"
                      disabled={busy || !available.length}
                      checked={!!available.length && available.length === selected.length}
                      onChange={(e) =>
                        setSelected(e.target.checked ? available.map((r) => r.id) : [])
                      }
                    />
                  </th>
                  <th>Mã</th>
                  <th>{types[type]}</th>
                  {trash && <th>Ngày xóa</th>}
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {page.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={'Chọn ' + r.code}
                        disabled={busy || r.protectedRecord}
                        checked={selected.includes(r.id)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, r.id]
                              : selected.filter((id) => id !== r.id),
                          )
                        }
                      />
                    </td>
                    <td className="mono">{r.code}</td>
                    <td>{r.label}</td>
                    {trash && (
                      <td>{r.deletedAt && new Date(r.deletedAt).toLocaleString('vi-VN')}</td>
                    )}
                    <td>
                      {r.protectedRecord ? (
                        <span className="badge badge-neutral">Khoa cố định</span>
                      ) : (
                        buttons([r.id], true)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="records-actions">
          <button
            className="btn btn-sm"
            disabled={busy || loading || !offset}
            onClick={() => setOffset(offset - pageSize)}
          >
            Trang trước
          </button>
          <span>Trang {offset / pageSize + 1}</span>
          <button
            className="btn btn-sm"
            disabled={busy || loading || items.length <= pageSize}
            onClick={() => setOffset(offset + pageSize)}
          >
            Trang sau
          </button>
        </div>
      </div>
    </section>
  );
}
