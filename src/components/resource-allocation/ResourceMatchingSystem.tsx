import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Loader2, MapPin, RefreshCw, School, Send, Share2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMySchool } from '../../hooks/useMySchool';
import { apiErrorMessage, resourceRequestService, SchoolMatch } from '../../services/resourceRequestService';
import { EmptyState, PickedSchool, SchoolPicker, SectionHeader } from './shared';

function ScoreRing({ score }: { score: number }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const color = score >= 70 ? '#059669' : score >= 45 ? '#d97706' : '#6b7280';
  return (
    <div className="relative h-14 w-14 flex-shrink-0">
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90">
        <circle cx="28" cy="28" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-gray-900">{score}</span>
    </div>
  );
}

export function ResourceMatchingSystem() {
  const { user } = useAuth();
  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const mySchool = useMySchool();
  const [picked, setPicked] = useState<PickedSchool | null>(null);
  const [matches, setMatches] = useState<SchoolMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [requested, setRequested] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState<string | null>(null);

  const udise = isSchoolAdmin ? mySchool.udise : picked?.udise ?? null;
  const schoolName = isSchoolAdmin ? mySchool.name : picked?.name;

  const findMatches = useCallback(async () => {
    if (!udise) return;
    setLoading(true);
    try {
      setMatches(await resourceRequestService.findMatches(udise));
    } catch (error) {
      setMatches([]);
      toast.error(apiErrorMessage(error, 'Could not find matches.'));
    } finally {
      setSearched(true);
      setLoading(false);
    }
  }, [udise]);

  useEffect(() => {
    setMatches([]);
    setSearched(false);
    setRequested(new Set());
    if (udise) findMatches();
  }, [udise, findMatches]);

  const requestSharing = async (match: SchoolMatch) => {
    setSending(match.schoolId);
    try {
      await resourceRequestService.requestMatch({
        requestingSchoolId: isSchoolAdmin ? undefined : udise ?? undefined,
        matchedSchoolId: match.schoolId,
        resources: match.potentialResources,
        matchScore: match.matchScore,
      });
      setRequested((prev) => new Set(prev).add(match.schoolId));
      toast.success(`Sharing request with ${match.schoolName} sent for approval.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not send the sharing request.'));
    } finally {
      setSending(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Intelligent Resource Matching"
        description="Schools nearby that have what your school is missing — ranked by how well they complement you, how close they are, and how similar in size."
        actions={
          udise && (
            <button
              onClick={findMatches}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          )
        }
      />

      <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
        {isSchoolAdmin ? (
          <p className="flex items-center gap-2 text-sm text-gray-700">
            <School className="h-4 w-4 text-indigo-600" />
            Matching for <strong>{mySchool.loading ? 'your school…' : schoolName ?? 'your school'}</strong>
            {udise && <span className="text-gray-500">· UDISE {udise}</span>}
          </p>
        ) : (
          <div className="max-w-xl">
            <p className="mb-2 text-sm font-medium text-gray-700">Find matches for a school</p>
            <SchoolPicker value={picked} onChange={setPicked} />
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : !udise ? (
        <EmptyState
          icon={Share2}
          title={isSchoolAdmin ? 'Your account isn’t linked to a school' : 'Choose a school to see its matches'}
          description={isSchoolAdmin ? 'Ask a super admin to link your account to your school’s UDISE code.' : undefined}
        />
      ) : searched && matches.length === 0 ? (
        <EmptyState
          icon={Share2}
          title="No matches right now"
          description="No other school currently has facilities or surplus resources that complement this school."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {matches.map((match) => {
            const done = requested.has(match.schoolId);
            return (
              <div key={match.schoolId} className="flex flex-col rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="flex items-start gap-4">
                  <ScoreRing score={match.matchScore} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold leading-snug text-gray-900">{match.schoolName}</h3>
                    <p className="mt-1 flex items-center gap-1 text-sm text-gray-600">
                      <MapPin className="h-3.5 w-3.5" /> {match.location.district}, {match.location.state}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-gray-600">{match.reasonForMatch}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {match.potentialResources.map((resource) => (
                    <span key={resource} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {resource}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex justify-end border-t pt-4">
                  <button
                    onClick={() => requestSharing(match)}
                    disabled={done || sending === match.schoolId}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium ${
                      done ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50'
                    }`}
                  >
                    {done ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Request sent
                      </>
                    ) : sending === match.schoolId ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" /> Request to share
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
