// Re-geocodes every school from its village/block/district. Dry run by default; pass --apply to save.
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import School from '../models/School.js';
import SchoolDetail from '../models/SchoolDetail.js';
import { geocodeSchool } from '../services/geocode.js';

dotenv.config();
const apply = process.argv.includes('--apply');

await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.DB_NAME });

const details = await SchoolDetail.find({}, 'schoolID schoolName state district block villageCity latitude longitude').lean();
const counts = { village: 0, block: 0, district: 0, state: 0, failed: 0 };

for (const [index, detail] of details.entries()) {
  const location = await geocodeSchool(detail);
  const label = `[${index + 1}/${details.length}] ${detail.schoolName}`;

  if (!location) {
    counts.failed += 1;
    console.log(`${label}: no match, left unchanged`);
    continue;
  }

  counts[location.precision] += 1;
  console.log(`${label}: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} (${location.precision})`);

  if (apply) {
    await SchoolDetail.updateOne({ _id: detail._id }, { latitude: location.lat, longitude: location.lng });
    await School.updateOne(
      { schoolUDISECode: detail.schoolID },
      { 'coordinates.lat': location.lat, 'coordinates.lng': location.lng }
    );
  }
}

console.log('\nPrecision:', counts);
console.log(apply ? 'Saved to the database.' : 'Dry run only. Re-run with --apply to save.');
await mongoose.disconnect();
