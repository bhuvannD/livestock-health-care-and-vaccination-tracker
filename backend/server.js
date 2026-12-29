import dotenv from 'dotenv';
dotenv.config({ path: '.env.development.local' });
dotenv.config();
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const { Schema, model } = mongoose;
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const DEMO = process.env.OTP_DEMO !== 'false';
const str = { type: String, required: true, trim: true };
const ref = m => ({ type: Schema.Types.ObjectId, ref: m });
const make = (n, f) => model(n, new Schema(f, { timestamps: true }));

const User = make('User', { name: str, mobile: { ...str, match: /^\d{10}$/ }, email: { ...str, unique: true, lowercase: true }, password: str, village: String, role: { type: String, default: 'citizen' } });
const Animal = make('Animal', { tag: { ...str, unique: true }, type: str, breed: { type: String, trim: true }, age: { type: Number, min: 0 }, gender: String, owner: ref('User') });
const Vaccination = make('Vaccination', { animal: ref('Animal'), owner: ref('User'), vaccine: str, date: { type: Date, required: true }, nextDue: Date, officer: str, notes: String });
const Complaint = make('Complaint', { animal: ref('Animal'), owner: ref('User'), category: str, description: str, officer: String, status: { type: String, enum: ['Submitted','Assigned','In Progress','Resolved'], default: 'Submitted' }, otpHash: String, demoOtp: String, otpExpires: Date, attempts: { type: Number, default: 0 } });
const fbSchema = new Schema({ citizen: ref('User'), citizenName: String, complaint: ref('Complaint'), officer: String, category: { type: String, required: true, enum: ['Veterinary Service','Complaint Resolution','Vaccination Service','Animal Health Checkup','Website Experience','Other'] }, rating: { type: Number, required: true, min: 1, max: 5 }, vetRating: { type: Number, min: 1, max: 5 }, text: str, reply: String, reviewed: { type: Boolean, default: false } }, { timestamps: true });
fbSchema.index({ complaint: 1 }, { unique: true, partialFilterExpression: { complaint: { $type: 'objectId' } } });
const Feedback = model('Feedback', fbSchema);

const app = express();
app.use(cors(), express.json());
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
const auth = role => async (req, res, next) => {
  try { req.user = await User.findById(jwt.verify(req.headers.authorization?.split(' ')[1], SECRET).id); } catch { req.user = null; }
  if (!req.user) return res.status(401).json({ message: 'Please log in' });
  if (role && req.user.role !== role) return res.status(403).json({ message: 'Not allowed' });
  next();
};
const session = u => ({ token: jwt.sign({ id: u.id }, SECRET, { expiresIn: '1d' }), user: { name: u.name, role: u.role } });
const mine = req => req.user.role === 'admin' ? {} : { owner: req.user._id };

app.post('/api/register', async (req, res) => {
  const { name, mobile, email, password, village } = req.body;
  if (!password || password.length < 4) fail(400, 'Password needs 4+ characters');
  res.json(session(await User.create({ name, mobile, email, village, password: await bcrypt.hash(password, 10) })));
});
app.post('/api/login', async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email).toLowerCase() });
  if (!u || !await bcrypt.compare(String(req.body.password), u.password) || (u.role === 'admin') !== !!req.body.admin) fail(401, 'Wrong email, password or login type');
  res.json(session(u));
});

app.get('/api/animals', auth(), async (req, res) => res.json(await Animal.find(mine(req)).populate('owner', 'name mobile village')));
app.post('/api/animals', auth(), async (req, res) => {
  const { tag, type, breed, age, gender, ownerMobile } = req.body;
  const owner = req.user.role === 'admin' ? await User.findOne({ mobile: ownerMobile, role: 'citizen' }) : req.user;
  if (!owner) fail(400, 'No citizen with that mobile');
  res.json(await Animal.create({ tag, type, breed: breed?.trim() || undefined, age, gender, owner: owner._id }));
});

const DAYS = { FMD: 180, HS: 365, BQ: 365, LSD: 365 }; // demo intervals: confirm with a vet
app.get('/api/vaccinations', auth(), async (req, res) => res.json(await Vaccination.find(mine(req)).populate('animal', 'tag').sort('nextDue')));
app.post('/api/vaccinations', auth('admin'), async (req, res) => {
  const { tag, vaccine, date, officer, notes } = req.body;
  const a = await Animal.findOne({ tag });
  if (!a || !DAYS[vaccine]) fail(400, 'Unknown tag ID or vaccine');
  res.json(await Vaccination.create({ animal: a._id, owner: a.owner, vaccine, date, officer, notes, nextDue: new Date(+new Date(date) + DAYS[vaccine] * 864e5) }));
});

app.get('/api/complaints', auth(), async (req, res) => {
  const list = await Complaint.find(mine(req)).populate('animal', 'tag').sort('-createdAt').lean();
  res.json(list.map(({ otpHash, demoOtp, ...c }) => ({ ...c, ...(req.user.role === 'citizen' && c.status !== 'Resolved' && c.otpExpires > new Date() && { otp: demoOtp }) })));
});
app.post('/api/complaints', auth('citizen'), async (req, res) => {
  const { tag, category, description } = req.body;
  const a = await Animal.findOne({ tag, owner: req.user._id });
  if (!a) fail(400, 'That tag ID is not one of your animals');
  await Complaint.create({ animal: a._id, owner: req.user._id, category, description });
  res.json({});
});
const open = async id => { const c = await Complaint.findById(id); if (!c || c.status === 'Resolved') fail(400, 'Complaint not open'); return c; };
app.post('/api/complaints/:id/assign', auth('admin'), async (req, res) => {
  const c = await open(req.params.id);
  if (!req.body.officer) fail(400, 'Officer name required');
  await c.set({ officer: req.body.officer, status: 'In Progress' }).save(); res.json({});
});
app.post('/api/complaints/:id/otp', auth('admin'), async (req, res) => {
  const c = await open(req.params.id);
  if (!c.officer) fail(400, 'Assign an officer first');
  if (!DEMO) fail(501, 'No SMS provider configured');
  if (c.otpExpires > new Date()) fail(429, 'An OTP is already active');
  const otp = String(crypto.randomInt(100000, 1000000));
  await c.set({ otpHash: hash(otp), demoOtp: otp, otpExpires: Date.now() + 3e5, attempts: 0 }).save();
  res.json({});
});
app.post('/api/complaints/:id/resolve', auth('admin'), async (req, res) => {
  const c = await open(req.params.id);
  const t = await Complaint.findOneAndUpdate({ _id: c._id, otpExpires: { $gt: new Date() }, attempts: { $lt: 3 } }, { $inc: { attempts: 1 } });
  if (!t) fail(400, 'OTP expired, missing or locked');
  if (hash(String(req.body.otp)) !== t.otpHash) fail(400, 'Incorrect OTP');
  await c.set({ status: 'Resolved', otpHash: null, demoOtp: null }).save(); res.json({});
});

app.get('/api/feedback', auth(), async (req, res) => res.json(await Feedback.find(req.user.role === 'admin' ? {} : { citizen: req.user._id }).sort('-createdAt')));
app.post('/api/feedback', auth('citizen'), async (req, res) => {
  const { complaintId, category, rating, vetRating, text } = req.body;
  let c;
  if (complaintId) {
    c = await Complaint.findOne({ _id: complaintId, owner: req.user._id, status: 'Resolved' });
    if (!c) fail(400, 'Choose one of your resolved complaints');
  } else if (['Veterinary Service','Complaint Resolution'].includes(category)) fail(400, 'This category needs a resolved complaint');
  await Feedback.create({ citizen: req.user._id, citizenName: req.user.name, complaint: c?._id, officer: c?.officer, category, rating, vetRating: c ? vetRating || undefined : undefined, text });
  res.json({});
});
app.patch('/api/feedback/:id', auth('admin'), async (req, res) => { // only reply/reviewed; original stays untouched
  await Feedback.findByIdAndUpdate(req.params.id, { reviewed: true, ...(req.body.reply && { reply: String(req.body.reply) }) }); res.json({});
});

app.use((e, req, res, next) => res.status(e.status || 400).json({ message: e.code === 11000 ? 'Already exists (duplicate)' : e.message }));

await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/livestock');
await Feedback.init();
if (!await User.exists({})) {
  const pw = await bcrypt.hash('Demo@1234', 10);
  const [, f] = await User.create([{ name: 'Dr. Admin', mobile: '9000000001', email: 'admin@demo.com', password: pw, role: 'admin' }, { name: 'Ramesh', mobile: '9000000002', email: 'farmer@demo.com', password: pw, village: 'Demo Village' }]);
  const a = await Animal.create({ tag: 'LC001', type: 'Cow', breed: 'Hallikar', age: 4, gender: 'Female', owner: f._id });
  await Vaccination.create({ animal: a._id, owner: f._id, vaccine: 'FMD', date: new Date(Date.now() - 170 * 864e5), nextDue: new Date(Date.now() + 10 * 864e5), officer: 'Dr. Admin' });
}
app.listen(process.env.PORT || 5000, () => console.log('API ready'));
