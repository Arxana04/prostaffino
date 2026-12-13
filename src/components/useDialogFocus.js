import { useEffect, useRef } from 'react';

const focusable = 'a[href], button, input, select, textarea, summary, [tabindex="0"]';

export default function useDialogFocus(open, onClose, busy) {
  const dialog = useRef(null);
  const actions = useRef({ onClose, busy });
  actions.current = { onClose, busy };

  useEffect(() => {
    if (!open || !dialog.current) return;
    const root = dialog.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.focus();

    function onKey(event) {
      if (event.key === 'Escape' && !actions.current.busy) {
        event.preventDefault();
        actions.current.onClose();
      }
      if (event.key !== 'Tab') return;
      const controls = Array.from(root.querySelectorAll(focusable))
        .filter(element => !element.matches(':disabled') && element.getClientRects().length);
      const first = controls[0];
      const last = controls.at(-1);
      const active = document.activeElement;
      if (!first || (event.shiftKey && (active === first || active === root))
        || (!event.shiftKey && active === last) || !root.contains(active)) {
        event.preventDefault();
        const next = (event.shiftKey ? last : first) ?? root;
        next.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  return dialog;
}
