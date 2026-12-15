import type { CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { audience, demand, type PlanItem, type Quantity } from './plan';

interface Props {
  group: PlanItem[];
  catalog: PlanItem[];
  sections: Section[];
  value: Quantity;
  change: (q: Quantity) => void;
}

export function QuantityPicker({ group, catalog, sections, value, change }: Props) {
  const estimate = demand(group, sections, catalog, value.capacity);
  const name = group[0].code + ' · ' + audience(group);
  return <div className="plan-quantity">
    <div><strong>{group[0].name} · {audience(group)}</strong>
      <small>{estimate.students} sinh viên · {estimate.wishes} nguyện vọng · {estimate.seats} chỗ đã bố trí</small>
      <small>Dự kiến {estimate.expected} người học · Cần thêm {estimate.count} lớp</small>
    </div>
    <label>Số lớp thêm<input className="input" aria-label={'Số lớp thêm ' + name} type="number" min={1} max={100}
      value={value.count || ''} onChange={e => change({ ...value, count: Number(e.target.value) })} /></label>
    <label>Sĩ số/lớp<input className="input" aria-label={'Sĩ số mỗi lớp ' + name} type="number" min={1}
      value={value.capacity || ''} onChange={e => change({ ...value, capacity: Number(e.target.value) })} /></label>
    <button type="button" className="btn btn-sm" disabled={!estimate.count || estimate.count > 100}
      onClick={() => change({ ...value, count: estimate.count })}>Dùng gợi ý · {estimate.count}</button>
  </div>;
}
