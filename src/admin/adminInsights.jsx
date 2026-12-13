import React, { useEffect, useState } from 'react';
import { staffApi } from '../services/staffApi';

export function useInsights({ fromDate, toDate }) {
  const [state, setState] = useState({});
  useEffect(() => {
    const control = new AbortController();
    staffApi.insights({ fromDate, toDate }, control.signal).then(data => {
      if (!control.signal.aborted) setState({ fromDate, toDate, data });
    }).catch(error => {
      if (!control.signal.aborted) setState({ fromDate, toDate, error: error.message });
    });
    return () => control.abort();
  }, [fromDate, toDate]);
  return state.fromDate === fromDate && state.toDate === toDate ? state : {};
}

export function InsightsFeedback({ state }) {
  return state.error
    ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{state.error}</p>
    : <p role="status" className="py-12 text-center text-sm text-[#486865]">Loading metrics…</p>;
}
