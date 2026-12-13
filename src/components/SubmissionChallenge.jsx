import React, { useEffect, useRef, useState } from 'react';

const tokens = {
  application: 'local-candidate-application',
  enquiry: 'local-corporate-enquiry',
  privacy: 'local-privacy-request',
};

let loadingScript;
function loadTurnstile() {
  if (loadingScript) return loadingScript;
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loadingScript = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const callback = 'onProStaffinoTurnstileLoad';
    function finish() {
      window.clearTimeout(timer);
      delete window[callback];
    }
    function fail() {
      finish();
      script.remove();
      reject(new Error('Turnstile could not load.'));
    }
    const timer = window.setTimeout(fail, 12000);
    window[callback] = () => {
      if (!window.turnstile) return fail();
      finish();
      resolve(window.turnstile);
    };
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=' + callback;
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  }).catch(error => {
    loadingScript = undefined;
    throw error;
  });
  return loadingScript;
}

export default function SubmissionChallenge({ action, onToken }) {
  const holder = useRef(null);
  const [siteKey, setSiteKey] = useState(null);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    onToken('');
    async function configure() {
      try {
        const response = await fetch('/api/v1/public/challenge', {
          cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) throw new Error('Configuration unavailable.');
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (result.siteKey === null) onToken(tokens[action]);
        else if (typeof result.siteKey === 'string' && result.siteKey) setSiteKey(result.siteKey);
        else throw new Error('Invalid configuration.');
      } catch {
        if (!controller.signal.aborted) setError('The submission check could not be loaded.');
      }
    }
    void configure();
    return () => controller.abort();
  }, [action, onToken, attempt]);

  useEffect(() => {
    if (!siteKey) return;
    let active = true;
    let widget;
    let api;

    function fail() {
      if (!active) return;
      onToken('');
      setError('The submission check could not complete. Try again.');
    }

    void loadTurnstile().then(turnstile => {
      if (!active) return;
      api = turnstile;
      widget = api.render(holder.current, {
        sitekey: siteKey,
        action,
        size: holder.current.clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        callback: token => {
          if (!active) return;
          setError('');
          onToken(token);
        },
        'expired-callback': () => { if (active) onToken(''); },
        'error-callback': fail,
        'timeout-callback': fail,
      });
    }).catch(fail);

    return () => {
      active = false;
      if (widget !== undefined) api.remove(widget);
    };
  }, [action, onToken, siteKey, attempt]);

  return (
    <>
      <div ref={holder} className={siteKey ? 'max-w-full' : 'hidden'} />
      {error && (
        <p role="alert" className="text-xs text-rose-800">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={() => {
            setError('');
            setSiteKey(null);
            retry(value => value + 1);
          }}>Retry</button>
        </p>
      )}
    </>
  );
}
