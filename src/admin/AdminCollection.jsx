import React, { useEffect, useState } from 'react';

export const input = 'w-full rounded-lg border border-[#D1EAE6] bg-white px-3 py-2 text-sm';
export const button = 'rounded-lg bg-[#008080] px-3 py-2 text-sm font-bold text-white hover:bg-[#004D4D] disabled:opacity-50';
export const secondary = 'rounded-lg border border-[#D1EAE6] px-3 py-2 text-sm font-semibold text-[#004D4D] disabled:opacity-50';
export const panel = 'space-y-3 rounded-xl border border-[#D1EAE6] bg-white p-4 sm:p-5';

export const formatDate = value => new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });

export function usePage(fetchPage, revision) {
  const [position, setPosition] = useState(null);
  const [state, setState] = useState({ items: [], nextCursor: null, error: '', loading: true });
  const cursor = position?.fetchPage === fetchPage && position?.revision === revision ? position.cursor : null;
  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({
      items: cursor ? previous.items : [], nextCursor: null, error: '', loading: true,
    }));
    fetchPage(cursor, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setState(previous => ({
        items: cursor ? [...previous.items, ...result.items] : result.items,
        nextCursor: result.nextCursor, error: '', loading: false,
      }));
    }).catch(error => {
      if (!controller.signal.aborted) {
        setState(previous => ({ ...previous, error: error.message, loading: false }));
      }
    });
    return () => controller.abort();
  }, [fetchPage, cursor, revision]);

  return {
    ...state,
    more: () => setPosition({ fetchPage, revision, cursor: state.nextCursor }),
  };
}

export function PageFeedback({ page, empty }) {
  return (
    <>
      {page.loading && <p role="status" className="text-sm text-[#486865]">Loading…</p>}
      {page.error && <p role="alert" className="text-sm text-rose-800">{page.error}</p>}
      {!page.loading && !page.error && !page.items.length && empty && <p className="text-sm text-[#486865]">{empty}</p>}
      {page.nextCursor && <button type="button" className={secondary} onClick={page.more}>Load more</button>}
    </>
  );
}

export function Choice({ label, page, value, onChange, getLabel, disabled }) {
  return (
    <div className="space-y-2">
      <label className="block space-y-1 text-sm font-semibold">
        <span>{label}</span>
        <select className={input} value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
          <option value="">Select {label.toLowerCase()}</option>
          {page.items.map(item => <option key={item.id} value={item.id}>{getLabel(item)}</option>)}
        </select>
      </label>
      <PageFeedback page={page} />
    </div>
  );
}

export function useRecord(id, fetchRecord) {
  const [record, setRecord] = useState(null);
  const [failure, setFailure] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchRecord(id, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setRecord(result);
        setFailure('');
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        setRecord(null);
        setFailure(error.message);
      }
    });
    return () => controller.abort();
  }, [id, fetchRecord, revision]);
  return { record, setRecord, failure, reload: () => setRevision(value => value + 1) };
}
