'use strict';
require('dotenv').config();
const express      = require('express');
const session      = require('express-session');
const flash        = require('connect-flash');
const path         = require('path');
const methodOverride = require('method-override');
const { getPool }  = require('./config/db');
const { injectUser } = require('./middleware/auth');
const routes       = require('./routes/index');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── VIEW ENGINE ──────────────────────────────────────────────
const ejsMate = require('ejs-mate');
app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../frontend/views'));

// ── STATIC FILES ─────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../frontend/public')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ── BODY PARSING ─────────────────────────────────────────────
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(methodOverride('_method'));

// ── SESSION ──────────────────────────────────────────────────
app.use(session({
  secret:            process.env.SESSION_SECRET || 'examvn_secret_2024',
  resave:            false,
  saveUninitialized: false,
  cookie: {
    maxAge: parseInt(process.env.SESSION_MAX_AGE) || 86400000,
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
  },
}));
app.use(flash());

// ── LOCALS ───────────────────────────────────────────────────
app.use(injectUser);

// ── ROUTES ───────────────────────────────────────────────────
app.use('/', routes);

// ── 404 ──────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Không Tìm Thấy Trang', message: 'Trang bạn yêu cầu không tồn tại.', code: 404,
  });
});

// ── ERROR HANDLER ────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);
  res.status(500).render('error', {
    title: 'Lỗi Hệ Thống', message: err.message || 'Đã xảy ra lỗi.', code: 500,
  });
});

// ── START ────────────────────────────────────────────────────
async function start() {
  try {
    await getPool();
    app.listen(PORT, () => {
      console.log('');
      console.log('╔══════════════════════════════════════════════╗');
      console.log('║   ExamVN - Hệ Thống Kiểm Tra THPT           ║');
      console.log(`║   Server: http://localhost:${PORT}               ║`);
      console.log('║   DB: SQL Server connected ✅                 ║');
      console.log('╚══════════════════════════════════════════════╝');
      console.log('');
      console.log('Tài khoản demo (password: Password@123):');
      console.log('  admin    → Quản Trị Viên');
      console.log('  gv_toan  → Giáo Viên Toán (lớp 12A1, 12A2, 11A1)');
      console.log('  gv_anh   → Giáo Viên Anh (lớp 12A1, 12A2, 10A1)');
      console.log('  hs_khoa  → Học Sinh lớp 12A1');
      console.log('  hs_hoa   → Học Sinh lớp 11A1');
    });
  } catch (err) {
    console.error('❌ Không thể kết nối SQL Server:', err.message);
    console.error('   Kiểm tra lại file .env và SQL Server đang chạy.');
    process.exit(1);
  }
}

start();
