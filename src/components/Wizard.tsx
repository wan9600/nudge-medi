// 토스식 단계형 플로우 — 한 화면에 질문 하나
import type { ReactNode } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { Button, confirmDialog, cx } from './ui';

export function Wizard({ step, total, title, onClose, onBack, children, preview, next, nextLabel = '다음', nextDisabled, secondary, dirty }: {
  step: number; total: number; title: string; onClose: () => void; onBack: () => void; children: ReactNode; preview?: ReactNode;
  next: () => void; nextLabel?: string; nextDisabled?: boolean; secondary?: ReactNode; dirty?: boolean;
}) {
  const close = async () => {
    if (!dirty || (await confirmDialog({ title: '작성을 그만둘까요?', desc: '지금까지 입력한 내용은 저장되지 않아요.', confirmText: '그만두기', cancelText: '계속 작성하기', danger: true }))) onClose();
  };
  return (
    <div className="wizard">
      <div className="wizard-top">
        {step > 0 ? <Button variant="ghost" iconOnly onClick={onBack} aria-label="이전"><ChevronLeft size={22} /></Button> : <span style={{ width: 36 }} />}
        <div className="grow t5 strong" style={{ textAlign: 'center' }}>{title}</div>
        <span className="t6 subtle tnum">{step + 1} / {total}</span>
        <Button variant="ghost" iconOnly onClick={close} aria-label="닫기"><X size={20} /></Button>
      </div>
      <div className="wizard-progress"><div style={{ width: `${((step + 1) / total) * 100}%` }} /></div>
      <div className="wizard-body">
        <div className={cx('wizard-inner', !preview && 'single')} key={step}>
          <div className="fade-in" style={{ minWidth: 0 }}>{children}</div>
          {preview && <div className="wizard-preview">{preview}</div>}
        </div>
      </div>
      <div className="wizard-bottom">
        <div className="wizard-bottom-inner" style={!preview ? { maxWidth: 640 } : undefined}>
          {secondary}
          <Button size="xl" style={{ minWidth: 200, flex: preview ? undefined : 1 }} disabled={nextDisabled} onClick={next}>{nextLabel}</Button>
        </div>
      </div>
    </div>
  );
}

export function Q({ title, desc }: { title: ReactNode; desc?: ReactNode }) {
  return <><h2 className="wizard-q">{title}</h2>{desc ? <p className="wizard-qd">{desc}</p> : <div style={{ height: 28 }} />}</>;
}
