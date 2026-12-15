import { useState } from 'react';
import type { AcademicTermResponse } from '@/shared/lib/types';
import type { RegistrationWindowResponse } from '../enrollmentApi';

export function GateCommands({ term, windows }: {
  term: AcademicTermResponse;
  windows: RegistrationWindowResponse[];
}) {
  const [selected, setSelected] = useState('');
  const choices = windows.filter(w => w.status !== 'CLOSED');
  const target = choices.find(w => w.id === selected) ?? choices[0];
  if (!target || !['SECTION_FINALIZED', 'REGISTRATION_CLOSED'].includes(term.status)) return null;
  // Both values come from APIs. Render only safe command arguments for CMD and WSL.
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(term.code) || !/^[a-f0-9-]{36}$/i.test(target.id)) return null;
  const prefix = 'wsl -d Ubuntu bash scripts/unieee.sh --runtime docker ';
  return <details style={{ marginTop: '1rem' }}>
    <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Lệnh mở cổng đăng ký trên Windows</summary>
    <p>Chọn đợt, kiểm tra quy chế đã kích hoạt rồi mở CMD tại thư mục dự án trên máy chạy Docker.</p>
    <label className="field-group">Đợt cần mở
      <select className="select" value={target.id} onChange={e => setSelected(e.target.value)}>
        {choices.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
    </label>
    <p>1. Khi không có kỳ nào đang mở cổng, nạp lại danh sách lớp và lịch mới. Lệnh này thay bản lưu tạm của cụm đăng ký.</p>
    <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{prefix}prepare-registration --term {term.code} --build</pre>
    <p>2. Sau khi nạp thành công và đến giờ đăng ký, mở đợt đã chọn. Lệnh này đóng các đợt khác đang hoạt động trong kỳ.</p>
    <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{prefix}open-registration --term {term.code} --window {target.id}</pre>
  </details>;
}
