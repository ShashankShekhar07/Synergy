import axios from 'axios';

// Read lazily: imports are evaluated before dotenv.config() runs in index.js.
export const flaskUrl = () => (process.env.FLASK_API_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');

export function flaskPost(path, body, timeout = 30000) {
  const headers = process.env.FLASK_API_KEY ? { 'X-API-Key': process.env.FLASK_API_KEY } : {};
  return axios.post(`${flaskUrl()}${path}`, body, { timeout, headers });
}
