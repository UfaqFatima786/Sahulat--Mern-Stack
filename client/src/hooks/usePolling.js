import { useEffect, useRef } from 'react';

export function usePolling(callback, intervalMs = 15000, onError) {
  const callbackRef = useRef(callback);
  const onErrorRef = useRef(onError);
  callbackRef.current = callback;
  onErrorRef.current = onError;

  useEffect(() => {
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        await callbackRef.current();
      } catch (error) {
        onErrorRef.current?.(error);
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(poll, intervalMs);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [intervalMs]);
}
