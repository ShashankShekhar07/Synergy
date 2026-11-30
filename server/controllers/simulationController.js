import { flaskPost } from '../services/flask.js';

// Model encoding: "2" technology, "3" teaching staff, "4" learning materials; anything else is the infrastructure baseline.
const RESOURCE_CODES = { infrastructure: '1', technology: '2', teaching: '3', learning: '4' };

export const simulateImpact = async (req, res) => {
  const { resourceType } = req.body;
  const resourceAmount = Number(req.body.resourceAmount);
  const timeframe = Number(req.body.timeframe);

  if (!Object.hasOwn(RESOURCE_CODES, resourceType)) {
    return res.status(400).json({ message: 'Choose a valid resource type.' });
  }
  if (!(resourceAmount > 0)) {
    return res.status(400).json({ message: 'Resource amount must be greater than 0.' });
  }
  if (!Number.isInteger(timeframe) || timeframe < 1 || timeframe > 12) {
    return res.status(400).json({ message: 'Timeframe must be between 1 and 12 months.' });
  }

  try {
    const { data } = await flaskPost(
      '/predict',
      {
        'Initial Quality Score': 80,
        'Initial Enrollments': 1000,
        'Resource Amount (₹)': resourceAmount,
        'Total Months': timeframe,
        'Resource Type': RESOURCE_CODES[resourceType],
      },
      90000
    );
    res.json(data);
  } catch (error) {
    console.error('Simulation service error:', error.response?.data ?? error.message);
    res.status(503).json({ message: 'The simulation service is unavailable right now. Please try again in a minute.' });
  }
};
