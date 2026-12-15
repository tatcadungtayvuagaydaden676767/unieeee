export const faculties = {
  CT: 'Công nghệ thông tin',
  AT: 'An toàn thông tin',
  DT: 'Điện tử vi mạch',
  CB: 'Cơ bản',
};
const base = new Map([
  ['CT', 11],
  ['AT', 25],
  ['DT', 10],
]);
export const admits = (faculty: string) => base.has(faculty);
export function cohortFor(faculty: string, year: number) {
  const sequence = year - 2026 + (base.get(faculty) ?? NaN);
  return Number.isInteger(sequence) && sequence >= 1 && sequence <= 99
    ? faculty + String(sequence).padStart(2, '0')
    : '';
}
