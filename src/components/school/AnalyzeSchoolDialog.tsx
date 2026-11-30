import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import { apiErrorMessage } from '../../services/resourceRequestService';
import { inputClass, Modal } from '../resource-allocation/shared';

type Phase = 'starting' | 'captcha' | 'submitting' | 'failed';

interface AnalyzeSchoolDialogProps {
  open: boolean;
  udise: string;
  onClose: () => void;
  onSuccess: (result: unknown) => void;
}

/** Fetches the school's UDISE+ report card; the user answers the site's CAPTCHA themselves. */
export function AnalyzeSchoolDialog({ open, udise, onClose, onSuccess }: AnalyzeSchoolDialogProps) {
  const [phase, setPhase] = useState<Phase>('starting');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [captchaImage, setCaptchaImage] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const start = useCallback(async () => {
    setPhase('starting');
    setError(null);
    setAnswer('');
    try {
      const { data } = await api.post('/school/details/analysis/start', { schoolID: udise }, { timeout: 90000 });
      setSessionId(data.sessionId);
      setCaptchaImage(data.captchaImage);
      setPhase('captcha');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not open the UDISE+ page.'));
      setPhase('failed');
    }
  }, [udise]);

  useEffect(() => {
    if (open) start();
  }, [open, start]);

  useEffect(() => {
    if (phase === 'captcha') input.current?.focus();
  }, [phase, captchaImage]);

  const refresh = async () => {
    if (!sessionId) return;
    setRefreshing(true);
    setError(null);
    try {
      const { data } = await api.post('/school/details/analysis/captcha', { sessionId });
      setCaptchaImage(data.captchaImage);
      setAnswer('');
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) start();
      else setError(apiErrorMessage(err, 'Could not load a new CAPTCHA.'));
    } finally {
      setRefreshing(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId || !answer.trim()) return;
    setPhase('submitting');
    setError(null);
    try {
      const { data } = await api.post(
        '/school/details/insertschool',
        { schoolID: udise, sessionId, captcha: answer.trim() },
        { timeout: 240000 }
      );
      onSuccess(data);
    } catch (err) {
      const response = (err as { response?: { status?: number; data?: { retry?: boolean; captchaImage?: string } } })?.response;
      setError(apiErrorMessage(err, 'Analysis failed. Please try again.'));
      if (response?.status === 422 && response.data?.retry) {
        if (response.data.captchaImage) setCaptchaImage(response.data.captchaImage);
        setAnswer('');
        setPhase('captcha');
      } else if (response?.status === 404) {
        start();
      } else {
        setPhase('failed');
      }
    }
  };

  return (
    <Modal open={open} title="Analyze your school" onClose={phase === 'submitting' ? () => {} : onClose}>
      {phase === 'starting' && (
        <div className="flex flex-col items-center py-8 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="mt-3 text-sm text-gray-600">Opening the UDISE+ portal for UDISE {udise}…</p>
        </div>
      )}

      {(phase === 'captcha' || phase === 'submitting') && (
        <form onSubmit={submit} className="space-y-4">
          <p className="flex items-start gap-2 text-sm text-gray-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-indigo-600" />
            The UDISE+ portal asks for a security check. Type the characters you see to fetch the official report card for
            UDISE {udise}.
          </p>
          <div className="flex items-center gap-3">
            <div className="flex h-16 flex-1 items-center justify-center rounded-lg border border-gray-200 bg-gray-50">
              {captchaImage ? (
                <img src={captchaImage} alt="CAPTCHA from the UDISE+ portal" className="max-h-14" />
              ) : (
                <span className="text-sm text-gray-400">No image</span>
              )}
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing || phase === 'submitting'}
              className="rounded-lg border border-gray-200 p-3 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              aria-label="Show a different CAPTCHA"
              title="Show a different CAPTCHA"
            >
              <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <input
            ref={input}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={phase === 'submitting'}
            autoComplete="off"
            spellCheck={false}
            placeholder="Enter the characters shown"
            className={`${inputClass} tracking-widest`}
            aria-label="CAPTCHA answer"
          />
          {error && (
            <p className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 flex-shrink-0" /> {error}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={phase === 'submitting'}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={phase === 'submitting' || !answer.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {phase === 'submitting' && <Loader2 className="h-4 w-4 animate-spin" />}
              {phase === 'submitting' ? 'Fetching & analyzing — up to 2 minutes…' : 'Fetch report card'}
            </button>
          </div>
        </form>
      )}

      {phase === 'failed' && (
        <div className="space-y-4 py-2">
          <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" /> {error}
          </p>
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              Close
            </button>
            <button onClick={start} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              Try again
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
