import mongoose from 'mongoose';
import { User } from '../server/src/models.js';
import { seedProject } from '../server/src/services/demo.js';
const email = process.argv[2]?.toLowerCase();
if (!email)
  throw new Error(
    'Register first, then run npm run seed -- your-account@example.com',
  );
if (process.env.NODE_ENV === 'production')
  throw new Error('The seed command is for development.');
await mongoose.connect(
  process.env.MONGODB_URI ??
    'mongodb://127.0.0.1:27048/releaseproof?replicaSet=testset',
  { serverSelectionTimeoutMS: 5000 },
);
try {
  const user = await User.findOne({ email });
  if (!user) throw new Error('Register this account first.');
  const existing = await mongoose.models.Project.findOne({
    owner: user._id,
    synthetic: true,
    archivedAt: null,
  });
  const project = existing ?? (await seedProject(user._id));
  console.log('Synthetic project ready:', project.name, project.id);
} finally {
  await mongoose.disconnect();
}
