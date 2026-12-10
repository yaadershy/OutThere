import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider.jsx';

function message(error) {
  return error.status ? error.message : 'Unable to reach OutThere. Try again.';
}

export function useAdventureData(load) {
  const { setUser } = useAuth();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ load, revision, data });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (error.status === 401) setUser(null);
      else setResult({ load, revision, error: message(error) });
    });
    return () => controller.abort();
  }, [load, revision, setUser]);

  const current = result?.load === load && result.revision === revision ? result : null;
  return {
    data: current?.data,
    error: current?.error,
    loading: !current,
    reload: () => setRevision((value) => value + 1),
    update: (transform) => setResult((previous) => previous?.data
      ? { ...previous, data: transform(previous.data) } : previous),
  };
}

export function useAdventureMutation() {
  const { setUser } = useAuth();
  const operation = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => operation.current?.abort(), []);

  async function run(request, onSuccess, onConflict) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError('');
    try {
      const result = await request(controller.signal);
      if (!controller.signal.aborted) onSuccess(result);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure.status === 401) setUser(null);
      else {
        setError(message(failure));
        if (failure.status === 409) onConflict?.();
      }
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return { busy, error, run, clearError: () => setError('') };
}
