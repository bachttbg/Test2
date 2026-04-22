# 🎓 ExamVN — Hệ Thống Quản Lý Đề Thi & Kiểm Tra THPT

Nền tảng Node.js + SQL Server đầy đủ tính năng cho quản lý đề thi và kiểm tra trực tuyến.

---

## 📋 YÊU CẦU HỆ THỐNG

| Phần mềm | Phiên bản |
|---|---|
| Node.js | ≥ 18.x |
| SQL Server | 2019 / 2022 / Azure SQL |
| npm | ≥ 9.x |

---

## 🚀 CÀI ĐẶT & CHẠY

### Bước 1 — Tạo Database SQL Server

Mở **SSMS** hoặc **Azure Data Studio**, kết nối vào SQL Server rồi chạy:

```sql
-- Mở file database/schema.sql và Execute
-- Hoặc dùng sqlcmd:
sqlcmd -S localhost -U sa -P YourPassword -i database/schema.sql
```

File `schema.sql` sẽ tự động:
- Tạo database `ExamVN`
- Tạo tất cả bảng (Users, Classes, Exams, Quizzes, v.v.)
- Seed 20+ tài khoản demo
- Seed 2 bài kiểm tra mẫu có sẵn câu hỏi

### Bước 2 — Cấu hình môi trường

```bash
# Sao chép file .env.example
cp .env.example .env

# Chỉnh thông tin SQL Server trong .env:
DB_SERVER=localhost        # hoặc IP máy chủ
DB_PORT=1433
DB_DATABASE=ExamVN
DB_USER=sa
DB_PASSWORD=YourStrongPassword@123
```

### Bước 3 — Cài đặt dependencies

```bash
npm install
```

### Bước 4 — Chạy ứng dụng

```bash
# Development (tự reload khi sửa code)
npm run dev

# Production
npm start
```

Mở trình duyệt: **http://localhost:3000**

---

## 🔑 TÀI KHOẢN DEMO

**Password tất cả: `Password@123`**

| Username | Vai Trò | Lớp Phụ Trách / Thuộc Lớp |
|---|---|---|
| `admin` | 🛡️ Quản Trị | Toàn quyền |
| `admin2` | 🛡️ Quản Trị | Toàn quyền |
| `gv_toan` | 👩‍🏫 Giáo Viên Toán | 12A1, 12A2, 11A1 |
| `gv_van` | 👩‍🏫 Giáo Viên Văn | 12A1, 12B1, 11B1 |
| `gv_anh` | 👩‍🏫 Giáo Viên Anh | 12A1, 12A2, 10A1 |
| `gv_ly` | 👩‍🏫 Giáo Viên Lý | 11A1, 11A2, 12A2 |
| `gv_hoa` | 👩‍🏫 Giáo Viên Hóa | 11B1, 12B1, 10B1 |
| `hs_khoa` | 📚 Học Sinh | Lớp 12A1 |
| `hs_lanh` | 📚 Học Sinh | Lớp 12A1 |
| `hs_minh` | 📚 Học Sinh | Lớp 12A1 |
| `hs_hoa` | 📚 Học Sinh | Lớp 11A1 |
| `hs_an` | 📚 Học Sinh | Lớp 10A1 |

---

## 📁 CẤU TRÚC PROJECT

```
examvn/
├── backend/
│   ├── config/
│   │   └── db.js              ← Kết nối SQL Server (mssql pool)
│   ├── controllers/
│   │   ├── authController.js  ← Đăng nhập / đăng xuất
│   │   ├── dashboardController.js
│   │   ├── examController.js  ← CRUD đề thi, upload file
│   │   ├── quizController.js  ← Tạo/làm/nộp bài kiểm tra
│   │   └── userController.js  ← Quản lý users & classes
│   ├── middleware/
│   │   └── auth.js            ← requireLogin, requireRole, injectUser
│   ├── routes/
│   │   └── index.js           ← Tất cả routes
│   └── server.js              ← Entry point Express
│
├── frontend/
│   ├── public/
│   │   ├── css/main.css       ← Toàn bộ CSS
│   │   └── js/main.js
│   └── views/
│       ├── layout.ejs         ← Layout chính (sidebar + topbar)
│       ├── dashboard.ejs
│       ├── auth/login.ejs
│       ├── quiz/
│       │   ├── list.ejs       ← Danh sách bài KT
│       │   ├── create.ejs     ← Tạo/sửa bài KT (builder)
│       │   ├── take.ejs       ← Làm bài (timer, AJAX submit)
│       │   ├── result.ejs     ← Kết quả học sinh
│       │   └── results_teacher.ejs ← Bảng điểm giáo viên
│       ├── exam/
│       │   ├── list.ejs
│       │   └── upload.ejs
│       └── admin/
│           ├── users.ejs
│           ├── user_form.ejs
│           ├── classes.ejs
│           └── class_detail.ejs
│
├── database/
│   └── schema.sql             ← Toàn bộ SQL: CREATE + SEED
│
├── uploads/                   ← File đề thi tải lên
├── .env.example               ← Mẫu cấu hình
├── package.json
└── README.md
```

---

## ✨ TÍNH NĂNG

### 🛡️ Admin
- Dashboard thống kê tổng quan
- Duyệt / từ chối đề thi với lý do
- Quản lý người dùng (tạo, khóa, reset mật khẩu)
- Quản lý lớp học, phân công giáo viên
- Xem tất cả bài kiểm tra và kết quả

### 👩‍🏫 Giáo Viên
- Tải lên đề thi đa định dạng
- **Tạo bài kiểm tra trực tuyến** với trình soạn câu hỏi
- **Chỉ thấy lớp được phân công** → chọn lớp áp dụng bài KT
- Đặt thời gian làm bài, hạn nộp bài
- Xem bảng điểm tất cả học sinh theo từng bài KT
- Thống kê phân bố điểm (Xuất Sắc / Giỏi / Khá / TB / Yếu)

### 📚 Học Sinh
- **Chỉ thấy bài kiểm tra của lớp mình**
- Làm bài trực tuyến với bộ đếm thời gian
- Nộp bài qua AJAX (không reload trang)
- Xem kết quả ngay: điểm số, xếp loại, đáp án, giải thích từng câu
- Duyệt và tải đề thi từ kho thư viện

---

## 🗄️ DATABASE SCHEMA

```
Users ──────────────── ClassTeachers ─── Classes
  │                                         │
  │ (ClassID FK)                            │
  └──────────────────── ClassStudents ──────┘
  │
  ├── Exams ──── ExamFiles
  │
  └── Quizzes ── QuizTargetClasses ─── Classes
              ├── QuizQuestions
              └── QuizSubmissions ── QuizSubmissionDetails
```

---

## 🔧 VS CODE TIPS

Cài extensions:
- **SQL Server (mssql)** — kết nối và chạy SQL trực tiếp
- **EJS language support** — syntax highlight cho views
- **Thunder Client** — test API endpoints
- **nodemon** (đã có trong devDependencies)

Tạo file `.vscode/launch.json` để debug:
```json
{
  "version": "0.2.0",
  "configurations": [{
    "type": "node",
    "request": "launch",
    "name": "Launch Server",
    "program": "${workspaceFolder}/backend/server.js",
    "envFile": "${workspaceFolder}/.env"
  }]
}
```
