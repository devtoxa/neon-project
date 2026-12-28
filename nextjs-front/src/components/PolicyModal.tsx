'use client';

import { POLICIES, type PolicyKey } from '@/lib/policies';
import Modal from './Modal';

export default function PolicyModal({
  policyKey,
  onClose,
}: {
  policyKey: PolicyKey | null;
  onClose: () => void;
}) {
  if (!policyKey) return null;
  const doc = POLICIES[policyKey];
  return (
    <Modal open onClose={onClose} wide>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <h3 style={{ margin: 0 }}>{doc.title}</h3>
        <button type="button" className="ghost act small" onClick={onClose}>
          닫기
        </button>
      </div>
      <p style={{ color: '#666', fontSize: 12, margin: '4px 0 10px' }}>{doc.updated} · 데모용 가상 안내문</p>
      {doc.sections.map(([heading, body]) => (
        <div key={heading}>
          <h4 style={{ margin: '12px 0 4px' }}>{heading}</h4>
          <p style={{ margin: 0, fontSize: 13, color: '#333', lineHeight: 1.6 }}>{body}</p>
        </div>
      ))}
      <p style={{ marginTop: 16 }}>
        <button type="button" className="act small" onClick={onClose}>
          확인
        </button>
      </p>
    </Modal>
  );
}
