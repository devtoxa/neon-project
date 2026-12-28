'use client';

export function Pager({
  page,
  totalPages,
  onChange,
  blockSize = 5,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  blockSize?: number;
}) {
  const tp = Math.max(1, totalPages);
  const p = Math.min(Math.max(1, page), tp);
  const start = Math.floor((p - 1) / blockSize) * blockSize + 1;
  const end = Math.min(tp, start + blockSize - 1);
  const nums: number[] = [];
  for (let i = start; i <= end; i++) nums.push(i);
  return (
    <div className="pager">
      <button type="button" onClick={() => p > 1 && onChange(p - 1)} disabled={p <= 1}>
        &lt;
      </button>
      {nums.map((i) => (
        <button type="button" key={i} className={i === p ? 'on' : ''} onClick={() => onChange(i)}>
          {i}
        </button>
      ))}
      <button type="button" onClick={() => p < tp && onChange(p + 1)} disabled={p >= tp}>
        &gt;
      </button>
    </div>
  );
}

/** 5 items per page, 5-page blocks — used by the admin home dashboard cards. */
export function MiniPager({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const tp = Math.max(1, Math.ceil(total / 5));
  const p = Math.min(Math.max(1, page), tp);
  const start = Math.floor((p - 1) / 5) * 5 + 1;
  const end = Math.min(tp, start + 4);
  const nums: number[] = [];
  for (let i = start; i <= end; i++) nums.push(i);
  return (
    <div className="mini-pager">
      <button type="button" onClick={() => onChange(p - 1)} disabled={p <= 1}>
        &lt;
      </button>
      {nums.map((i) => (
        <button type="button" key={i} className={i === p ? 'on' : ''} onClick={() => onChange(i)}>
          {i}
        </button>
      ))}
      <button type="button" onClick={() => onChange(p + 1)} disabled={p >= tp}>
        &gt;
      </button>
    </div>
  );
}
