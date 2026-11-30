import React, { useEffect, useRef, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AvailableState, StateComparison } from '../../../../types/progress';

interface StateComparisonChartProps {
  data: StateComparison[];
  availableStates: AvailableState[];
  defaultState: string;
  onStateSelect: (states: string[]) => void;
}

const MAX_STATES = 10;

export function StateComparisonChart({
  data,
  availableStates,
  defaultState,
  onStateSelect,
}: StateComparisonChartProps) {
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current || availableStates.length === 0) return;
    const initial =
      availableStates.find((s) => s.name.toLowerCase() === defaultState.toLowerCase())?.name ??
      availableStates[0].name;
    initialized.current = true;
    setSelectedStates([initial]);
    onStateSelect([initial]);
  }, [availableStates, defaultState, onStateSelect]);

  const handleStateChange = (state: string) => {
    const newSelection = selectedStates.includes(state)
      ? selectedStates.filter((s) => s !== state)
      : [...selectedStates, state].slice(-MAX_STATES);

    setSelectedStates(newSelection);
    onStateSelect(newSelection);
  };

  const chartData = data.filter((d) => selectedStates.includes(d.name));

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <h3 className="text-lg font-semibold mb-4">State-wise Progress Comparison</h3>

      <div className="mb-6">
        {availableStates.length === 0 ? (
          <p className="text-sm text-gray-500">No states with registered schools yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {availableStates.map((state) => {
              const active = selectedStates.includes(state.name);
              return (
                <button
                  key={state.name}
                  onClick={() => handleStateChange(state.name)}
                  aria-pressed={active}
                  className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                    active ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {state.name}
                  <span className={`ml-1.5 text-xs ${active ? 'text-indigo-100' : 'text-gray-400'}`}>
                    {state.schools}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <p className="text-sm text-gray-500 mt-2">
          Only states with registered schools are listed. Select up to {MAX_STATES} to compare.
        </p>
      </div>

      <div className="h-80">
        {chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-lg border-2 border-dashed border-gray-200 text-sm text-gray-500">
            Select a state above to see its progress
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis unit="%" domain={[0, 100]} />
              <Tooltip formatter={(value: number) => `${value}%`} />
              <Legend />
              <Bar dataKey="completed" name="Completed" fill="#4f46e5" />
              <Bar dataKey="inProgress" name="In Progress" fill="#f59e0b" />
              <Bar dataKey="pending" name="Pending" fill="#cbd5e1" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
