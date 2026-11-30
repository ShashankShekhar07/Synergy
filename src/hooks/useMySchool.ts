import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import { schoolDetailService } from '../services/schoolDetailService';
import { SchoolDetail } from '../types/schoolDetail';

/** The signed-in school admin's own school (UDISE code from their account). */
export function useMySchool() {
  const { user } = useAuth();
  const udise = user?.role === 'SCHOOL_ADMIN' && user.schoolId ? String(user.schoolId) : null;
  const [detail, setDetail] = useState<SchoolDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(udise));
  const [notAnalyzed, setNotAnalyzed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!udise) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await schoolDetailService.getSchoolDetails(udise);
      const record = Array.isArray(data) ? data[0] ?? null : data;
      setDetail(record);
      setNotAnalyzed(!record);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setDetail(null);
        setNotAnalyzed(true);
      } else {
        setError('Could not load your school details.');
      }
    } finally {
      setLoading(false);
    }
  }, [udise]);

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    udise,
    detail,
    name: detail?.schoolName ?? null,
    location: detail ? [detail.villageCity, detail.district, detail.state].filter(Boolean).join(', ') : null,
    loading,
    notAnalyzed,
    error,
    reload,
  };
}
