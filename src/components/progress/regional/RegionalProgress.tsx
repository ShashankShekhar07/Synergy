import React, { useEffect, useState } from 'react';
import { Map } from 'lucide-react';
import { RegionalMetrics } from './metrics/RegionalMetrics';
import { StateComparisonChart } from './comparison/StateComparisonChart';
import { RegionalChallenges } from './challenges/RegionalChallenges';
import { RegionalGoals } from './goals/RegionalGoals';
import { useAvailableStates, useRegionalProgress } from '../../../hooks/useRegionalProgress';

const DEFAULT_STATE = 'Uttar Pradesh';

export function RegionalProgress() {
  const { states, loading: statesLoading } = useAvailableStates();
  const [selectedState, setSelectedState] = useState(DEFAULT_STATE);

  useEffect(() => {
    if (states.length === 0) return;
    const match = states.find((s) => s.name.toLowerCase() === selectedState.toLowerCase());
    if (!match) setSelectedState(states[0].name);
  }, [states, selectedState]);

  const {
    metrics,
    stateComparison,
    challenges,
    goals,
    fetchStateComparison,
    addGoal,
    updateGoal,
  } = useRegionalProgress(selectedState);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Map className="h-6 w-6 text-indigo-600" />
          <h2 className="text-xl font-semibold">Regional Progress Dashboard</h2>
        </div>
        <select
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
          disabled={statesLoading || states.length === 0}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50"
        >
          {statesLoading || states.length === 0 ? (
            <option value={selectedState}>{statesLoading ? 'Loading states…' : selectedState}</option>
          ) : (
            states.map((state) => (
              <option key={state.name} value={state.name}>
                {state.name} ({state.schools} {state.schools === 1 ? 'school' : 'schools'})
              </option>
            ))
          )}
        </select>
      </div>

      <RegionalMetrics metrics={metrics} />

      <StateComparisonChart
        data={stateComparison}
        availableStates={states}
        defaultState={selectedState}
        onStateSelect={fetchStateComparison}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RegionalChallenges challenges={challenges} />
        <RegionalGoals
          goals={goals}
          onAddGoal={addGoal}
          onUpdateGoal={updateGoal}
        />
      </div>
    </div>
  );
}
