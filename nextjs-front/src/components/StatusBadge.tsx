import { statusClass } from '@/lib/format';

export default function StatusBadge({ status }: { status: string }) {
  return <span className={'badge st-' + statusClass(status)}>{status}</span>;
}
