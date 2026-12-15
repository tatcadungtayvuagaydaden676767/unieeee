import { useState } from 'react';
import { admits, cohortFor, faculties } from './intakes';

export function FacultyOptions({ teaching = false }: { teaching?: boolean }) {
  return (
    <>
      {Object.entries(faculties)
        .filter(([code]) => teaching || admits(code))
        .map(([code, name]) => (
          <option value={code} key={code}>
            {code} — {name}
          </option>
        ))}
    </>
  );
}

export function IntakeYear({
  faculty,
  year,
  onChange,
}: {
  faculty: string;
  year: string;
  onChange: (value: string) => void;
}) {
  const code = cohortFor(faculty, Number(year));
  return (
    <div className="field-group">
      <label className="field-group">
        <span className="field-label">Năm nhập học</span>
        <input
          type="number"
          min={2002}
          max={2115}
          required
          className="input"
          value={year}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <span aria-live="polite">
        {code ? (
          <>
            Khóa <strong>{code}</strong> · {year}–{Number(year) + 1}
          </>
        ) : faculty ? (
          'Năm không hợp lệ với khoa này.'
        ) : (
          'Chọn ngành để xác định khóa.'
        )}
      </span>
    </div>
  );
}

export function ScopeChoices({
  value,
  onChange,
  facultyOnly = false,
}: {
  value: string;
  onChange: (text: string) => void;
  facultyOnly?: boolean;
}) {
  const [year, setYear] = useState('2026');
  const chosen = value
    .split(',')
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean);
  const codes = Object.keys(faculties)
    .filter(admits)
    .map((code) => (facultyOnly ? code : cohortFor(code, Number(year))))
    .filter(Boolean);
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      {!facultyOnly && (
        <input
          className="input"
          style={{ width: '6rem' }}
          aria-label="Năm nhập học để chọn nhanh"
          type="number"
          value={year}
          onChange={(e) => setYear(e.target.value)}
        />
      )}
      {codes.map((code) => (
        <button
          type="button"
          key={code}
          aria-pressed={chosen.includes(code)}
          className={chosen.includes(code) ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
          onClick={() =>
            onChange(
              (chosen.includes(code) ? chosen.filter((c) => c !== code) : [...chosen, code]).join(
                ', ',
              ),
            )
          }
        >
          {code}
        </button>
      ))}
    </div>
  );
}
