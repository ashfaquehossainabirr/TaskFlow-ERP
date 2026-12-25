import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../utils/errors';

// Loads data when `deps` change and hands the result to `apply`.
// Only the newest request counts: a slow, older response (say, for the previous
// search text) can no longer overwrite the newer one.
export default function useLoader(fetcher, apply, deps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const latest = useRef(null);
  latest.current = { fetcher, apply };

  const reload = useCallback(async () => {
    requestId.current += 1;
    const id = requestId.current;
    setLoading(true);
    try {
      const data = await latest.current.fetcher();
      if (id !== requestId.current) return;
      latest.current.apply(data);
      setError('');
    } catch (err) {
      if (id === requestId.current) setError(getErrorMessage(err, 'Could not load this data.'));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return () => {
      requestId.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { loading, error, reload };
}
