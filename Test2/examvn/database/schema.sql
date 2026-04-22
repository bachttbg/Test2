-- ============================================================
--  ExamVN - Hệ Thống Quản Lý Đề Thi & Kiểm Tra THPT
--  SQL Server Database Schema + Seed Data
--  Chạy lệnh: sqlcmd -S localhost -U sa -P YourPassword -i schema.sql
--  Hoặc mở trong SSMS rồi Execute
-- ============================================================

-- Tạo database nếu chưa có
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'ExamVN')
    CREATE DATABASE ExamVN;
GO

USE ExamVN;
GO

-- ============================================================
--  DROP TABLES (reset sạch)
-- ============================================================
IF OBJECT_ID('dbo.QuizSubmissionDetails','U') IS NOT NULL DROP TABLE dbo.QuizSubmissionDetails;
IF OBJECT_ID('dbo.QuizSubmissions',      'U') IS NOT NULL DROP TABLE dbo.QuizSubmissions;
IF OBJECT_ID('dbo.QuizQuestions',        'U') IS NOT NULL DROP TABLE dbo.QuizQuestions;
IF OBJECT_ID('dbo.QuizTargetClasses',    'U') IS NOT NULL DROP TABLE dbo.QuizTargetClasses;
IF OBJECT_ID('dbo.Quizzes',              'U') IS NOT NULL DROP TABLE dbo.Quizzes;
IF OBJECT_ID('dbo.ExamFiles',            'U') IS NOT NULL DROP TABLE dbo.ExamFiles;
IF OBJECT_ID('dbo.Exams',               'U') IS NOT NULL DROP TABLE dbo.Exams;
IF OBJECT_ID('dbo.ClassTeachers',       'U') IS NOT NULL DROP TABLE dbo.ClassTeachers;
IF OBJECT_ID('dbo.ClassStudents',       'U') IS NOT NULL DROP TABLE dbo.ClassStudents;
IF OBJECT_ID('dbo.Users',               'U') IS NOT NULL DROP TABLE dbo.Users;
IF OBJECT_ID('dbo.Classes',             'U') IS NOT NULL DROP TABLE dbo.Classes;
GO

-- ============================================================
--  TABLE: Classes
-- ============================================================
CREATE TABLE dbo.Classes (
    ClassID    INT          IDENTITY(1,1) PRIMARY KEY,
    ClassName  NVARCHAR(20) NOT NULL UNIQUE,
    Grade      NVARCHAR(20) NOT NULL,
    SchoolYear NVARCHAR(20) NOT NULL DEFAULT '2024-2025',
    IsActive   BIT          NOT NULL DEFAULT 1,
    CreatedAt  DATETIME2    NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
--  TABLE: Users
-- ============================================================
CREATE TABLE dbo.Users (
    UserID       INT           IDENTITY(1,1) PRIMARY KEY,
    Username     NVARCHAR(50)  NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    FullName     NVARCHAR(100) NOT NULL,
    Email        NVARCHAR(100) NULL,
    Role         NVARCHAR(20)  NOT NULL CHECK (Role IN ('admin','teacher','student')),
    Avatar       NVARCHAR(5)   NULL,
    Subject      NVARCHAR(50)  NULL,
    StudentCode  NVARCHAR(20)  NULL,
    ClassID      INT           NULL REFERENCES dbo.Classes(ClassID),
    IsActive     BIT           NOT NULL DEFAULT 1,
    CreatedAt    DATETIME2     NOT NULL DEFAULT GETDATE(),
    UpdatedAt    DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
--  TABLE: ClassTeachers (many-to-many)
-- ============================================================
CREATE TABLE dbo.ClassTeachers (
    ClassID   INT NOT NULL REFERENCES dbo.Classes(ClassID) ON DELETE CASCADE,
    TeacherID INT NOT NULL REFERENCES dbo.Users(UserID)    ON DELETE CASCADE,
    PRIMARY KEY (ClassID, TeacherID)
);
GO

-- ============================================================
--  TABLE: ClassStudents
-- ============================================================
CREATE TABLE dbo.ClassStudents (
    ClassID   INT       NOT NULL REFERENCES dbo.Classes(ClassID) ON DELETE CASCADE,
    StudentID INT       NOT NULL REFERENCES dbo.Users(UserID),
    JoinedAt  DATETIME2 NOT NULL DEFAULT GETDATE(),
    PRIMARY KEY (ClassID, StudentID)
);
GO

-- ============================================================
--  TABLE: Exams
-- ============================================================
CREATE TABLE dbo.Exams (
    ExamID          INT           IDENTITY(1,1) PRIMARY KEY,
    Title           NVARCHAR(200) NOT NULL,
    Subject         NVARCHAR(50)  NOT NULL,
    Grade           NVARCHAR(20)  NULL,
    ExamType        NVARCHAR(50)  NULL,
    Difficulty      NVARCHAR(20)  NULL,
    Description     NVARCHAR(MAX) NULL,
    Status          NVARCHAR(30)  NOT NULL DEFAULT 'Draft'
                        CHECK (Status IN ('Draft','Pending Review','Approved','Rejected')),
    TeacherID       INT           NOT NULL REFERENCES dbo.Users(UserID),
    ApprovedBy      INT           NULL     REFERENCES dbo.Users(UserID),
    ApprovedAt      DATETIME2     NULL,
    RejectionReason NVARCHAR(500) NULL,
    Version         NVARCHAR(20)  NOT NULL DEFAULT 'v1.0',
    Downloads       INT           NOT NULL DEFAULT 0,
    CreatedAt       DATETIME2     NOT NULL DEFAULT GETDATE(),
    UpdatedAt       DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

CREATE TABLE dbo.ExamFiles (
    FileID    INT           IDENTITY(1,1) PRIMARY KEY,
    ExamID    INT           NOT NULL REFERENCES dbo.Exams(ExamID) ON DELETE CASCADE,
    FileName  NVARCHAR(255) NOT NULL,
    FileType  NVARCHAR(10)  NOT NULL,
    FileSize  NVARCHAR(20)  NOT NULL,
    FilePath  NVARCHAR(500) NULL,
    CreatedAt DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
--  TABLE: Quizzes
-- ============================================================
CREATE TABLE dbo.Quizzes (
    QuizID      INT           IDENTITY(1,1) PRIMARY KEY,
    Title       NVARCHAR(200) NOT NULL,
    Subject     NVARCHAR(50)  NOT NULL,
    Description NVARCHAR(MAX) NULL,
    TimeLimit   INT           NOT NULL DEFAULT 30,
    Deadline    DATETIME2     NULL,
    Status      NVARCHAR(20)  NOT NULL DEFAULT 'draft'
                    CHECK (Status IN ('draft','published','closed')),
    TeacherID   INT           NOT NULL REFERENCES dbo.Users(UserID),
    CreatedAt   DATETIME2     NOT NULL DEFAULT GETDATE(),
    UpdatedAt   DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

CREATE TABLE dbo.QuizTargetClasses (
    QuizID  INT NOT NULL REFERENCES dbo.Quizzes(QuizID)  ON DELETE CASCADE,
    ClassID INT NOT NULL REFERENCES dbo.Classes(ClassID) ON DELETE CASCADE,
    PRIMARY KEY (QuizID, ClassID)
);
GO

CREATE TABLE dbo.QuizQuestions (
    QuestionID    INT           IDENTITY(1,1) PRIMARY KEY,
    QuizID        INT           NOT NULL REFERENCES dbo.Quizzes(QuizID) ON DELETE CASCADE,
    QuestionOrder INT           NOT NULL DEFAULT 1,
    QuestionText  NVARCHAR(MAX) NOT NULL,
    OptionA       NVARCHAR(500) NOT NULL,
    OptionB       NVARCHAR(500) NOT NULL,
    OptionC       NVARCHAR(500) NOT NULL,
    OptionD       NVARCHAR(500) NOT NULL,
    CorrectOption TINYINT       NOT NULL CHECK (CorrectOption IN (0,1,2,3)),
    Explanation   NVARCHAR(MAX) NULL,
    CreatedAt     DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

CREATE TABLE dbo.QuizSubmissions (
    SubmissionID INT       IDENTITY(1,1) PRIMARY KEY,
    QuizID       INT       NOT NULL REFERENCES dbo.Quizzes(QuizID),
    StudentID    INT       NOT NULL REFERENCES dbo.Users(UserID),
    Score        INT       NOT NULL DEFAULT 0,
    TotalQ       INT       NOT NULL DEFAULT 0,
    IsAutoSubmit BIT       NOT NULL DEFAULT 0,
    SubmittedAt  DATETIME2 NOT NULL DEFAULT GETDATE(),
    UNIQUE (QuizID, StudentID)
);
GO

CREATE TABLE dbo.QuizSubmissionDetails (
    DetailID       INT     IDENTITY(1,1) PRIMARY KEY,
    SubmissionID   INT     NOT NULL REFERENCES dbo.QuizSubmissions(SubmissionID) ON DELETE CASCADE,
    QuestionID     INT     NOT NULL REFERENCES dbo.QuizQuestions(QuestionID),
    SelectedOption TINYINT NULL,
    IsCorrect      BIT     NOT NULL DEFAULT 0
);
GO

-- ============================================================
--  INDEXES
-- ============================================================
CREATE INDEX IX_Users_Role        ON dbo.Users(Role);
CREATE INDEX IX_Users_ClassID     ON dbo.Users(ClassID);
CREATE INDEX IX_Exams_Status      ON dbo.Exams(Status);
CREATE INDEX IX_Exams_TeacherID   ON dbo.Exams(TeacherID);
CREATE INDEX IX_Quizzes_Status    ON dbo.Quizzes(Status);
CREATE INDEX IX_Quizzes_TeacherID ON dbo.Quizzes(TeacherID);
CREATE INDEX IX_Subs_QuizID       ON dbo.QuizSubmissions(QuizID);
CREATE INDEX IX_Subs_StudentID    ON dbo.QuizSubmissions(StudentID);
GO

-- ============================================================
--  SEED DATA
--  Password: "Password@123"
--  bcrypt hash (rounds=10):
--  $2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi
--  (hash này dùng được với bcryptjs compareSync)
-- ============================================================
DECLARE @h NVARCHAR(255) = '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

-- Classes
INSERT INTO dbo.Classes (ClassName, Grade) VALUES
('10A1',N'Khối 10'),('10A2',N'Khối 10'),('10B1',N'Khối 10'),
('11A1',N'Khối 11'),('11A2',N'Khối 11'),('11B1',N'Khối 11'),
('12A1',N'Khối 12'),('12A2',N'Khối 12'),('12B1',N'Khối 12');

-- Admin
INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar) VALUES
('admin',  @h, N'Nguyễn Văn An',   'admin@examvn.edu.vn',  'admin', N'A'),
('admin2', @h, N'Trần Thị Bình',   'admin2@examvn.edu.vn', 'admin', N'B');

-- Teachers
INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar,Subject) VALUES
('gv_toan',@h,N'Lê Thị Mai Hương',  'mai.huong@examvn.edu.vn', 'teacher',N'M',N'Toán'),
('gv_van', @h,N'Phạm Văn Đức',      'van.duc@examvn.edu.vn',   'teacher',N'D',N'Ngữ Văn'),
('gv_anh', @h,N'Nguyễn Thị Lan Anh','lan.anh@examvn.edu.vn',   'teacher',N'L',N'Tiếng Anh'),
('gv_ly',  @h,N'Trần Minh Khoa',    'minh.khoa@examvn.edu.vn', 'teacher',N'K',N'Vật Lý'),
('gv_hoa', @h,N'Võ Thị Thu Hà',     'thu.ha@examvn.edu.vn',    'teacher',N'H',N'Hóa Học'),
('gv_sinh',@h,N'Đặng Văn Nam',      'van.nam@examvn.edu.vn',   'teacher',N'N',N'Sinh Học'),
('gv_su',  @h,N'Bùi Thị Hồng Nhung','hong.nhung@examvn.edu.vn','teacher',N'R',N'Lịch Sử'),
('gv_dia', @h,N'Hồ Văn Phúc',       'van.phuc@examvn.edu.vn',  'teacher',N'P',N'Địa Lý');

-- Students lớp 12A1
INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar,StudentCode,ClassID)
SELECT u.Username,@h,u.FullName,u.Email,'student',u.Avatar,u.StudentCode,c.ClassID
FROM (VALUES
  ('hs_khoa',N'Nguyễn Quốc Khoa',  'q.khoa@student.edu.vn', N'K','HS24001'),
  ('hs_lanh',N'Trần Thị Lan Anh',  'l.anh@student.edu.vn',  N'L','HS24002'),
  ('hs_minh',N'Lê Văn Minh',       'v.minh@student.edu.vn', N'M','HS24003'),
  ('hs_trang',N'Phạm Thị Trang',   'p.trang@student.edu.vn',N'T','HS24004'),
  ('hs_hung',N'Võ Hùng Cường',     'h.cuong@student.edu.vn',N'C','HS24005')
) u(Username,FullName,Email,Avatar,StudentCode)
CROSS JOIN (SELECT ClassID FROM dbo.Classes WHERE ClassName='12A1') c;

-- Students lớp 12A2
INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar,StudentCode,ClassID)
SELECT u.Username,@h,u.FullName,u.Email,'student',u.Avatar,u.StudentCode,c.ClassID
FROM (VALUES
  ('hs_vy', N'Đỗ Thị Vy',   'do.vy@student.edu.vn', N'V','HS24006'),
  ('hs_dat',N'Ngô Văn Đạt', 'nv.dat@student.edu.vn',N'D','HS24007')
) u(Username,FullName,Email,Avatar,StudentCode)
CROSS JOIN (SELECT ClassID FROM dbo.Classes WHERE ClassName='12A2') c;

-- Students lớp 11A1
INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar,StudentCode,ClassID)
SELECT u.Username,@h,u.FullName,u.Email,'student',u.Avatar,u.StudentCode,c.ClassID
FROM (VALUES
  ('hs_hoa',N'Lý Thị Hoa',   'l.hoa@student.edu.vn', N'H','HS24008'),
  ('hs_bao',N'Phan Văn Bảo', 'pv.bao@student.edu.vn',N'B','HS24009')
) u(Username,FullName,Email,Avatar,StudentCode)
CROSS JOIN (SELECT ClassID FROM dbo.Classes WHERE ClassName='11A1') c;

-- Student lớp 10A1
INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar,StudentCode,ClassID)
SELECT 'hs_an',@h,N'Trương Thị An','t.an@student.edu.vn','student',N'A','HS24010',ClassID
FROM dbo.Classes WHERE ClassName='10A1';
GO

-- ClassTeachers
INSERT INTO dbo.ClassTeachers(ClassID,TeacherID)
SELECT c.ClassID,u.UserID FROM dbo.Classes c,dbo.Users u
WHERE c.ClassName IN('12A1','12A2','11A1') AND u.Username='gv_toan';

INSERT INTO dbo.ClassTeachers(ClassID,TeacherID)
SELECT c.ClassID,u.UserID FROM dbo.Classes c,dbo.Users u
WHERE c.ClassName IN('12A1','12B1','11B1') AND u.Username='gv_van';

INSERT INTO dbo.ClassTeachers(ClassID,TeacherID)
SELECT c.ClassID,u.UserID FROM dbo.Classes c,dbo.Users u
WHERE c.ClassName IN('12A1','12A2','10A1') AND u.Username='gv_anh';

INSERT INTO dbo.ClassTeachers(ClassID,TeacherID)
SELECT c.ClassID,u.UserID FROM dbo.Classes c,dbo.Users u
WHERE c.ClassName IN('11A1','11A2','12A2') AND u.Username='gv_ly';

INSERT INTO dbo.ClassTeachers(ClassID,TeacherID)
SELECT c.ClassID,u.UserID FROM dbo.Classes c,dbo.Users u
WHERE c.ClassName IN('11B1','12B1','10B1') AND u.Username='gv_hoa';
GO

-- ClassStudents
INSERT INTO dbo.ClassStudents(ClassID,StudentID)
SELECT ClassID,UserID FROM dbo.Users WHERE Role='student' AND ClassID IS NOT NULL;
GO

-- Exams
INSERT INTO dbo.Exams(Title,Subject,Grade,ExamType,Difficulty,Description,Status,TeacherID,Version,Downloads)
VALUES
(N'Đề Kiểm Tra HK1 Toán 12',N'Toán',N'Khối 12',N'Cuối Kỳ',N'Khó',
 N'Đề kiểm tra học kỳ 1 môn Toán lớp 12, bao gồm đại số và giải tích.',
 'Approved',(SELECT UserID FROM dbo.Users WHERE Username='gv_toan'),'v2.1',256),

(N'Đề Luyện Tập Văn 12 - Nghị Luận Xã Hội',N'Ngữ Văn',N'Khối 12',N'Luyện Tập',N'Trung Bình',
 N'Tuyển tập đề nghị luận xã hội ôn thi tốt nghiệp THPT.',
 'Approved',(SELECT UserID FROM dbo.Users WHERE Username='gv_van'),'v1.3',189),

(N'Đề Thi Thử QG Tiếng Anh 12 - Mã 001',N'Tiếng Anh',N'Khối 12',N'Thi Thử QG',N'Khó',
 N'Đề thi thử Quốc Gia môn Tiếng Anh theo cấu trúc 2024.',
 'Approved',(SELECT UserID FROM dbo.Users WHERE Username='gv_anh'),'v1.0',412),

(N'Kiểm Tra 1 Tiết Vật Lý 11 - Điện Học',N'Vật Lý',N'Khối 11',N'Giữa Kỳ',N'Trung Bình',
 N'Kiểm tra chương điện học, điện từ học lớp 11.',
 'Pending Review',(SELECT UserID FROM dbo.Users WHERE Username='gv_ly'),'v1.0',0),

(N'Đề Cương Ôn Tập Hóa 11 HK2',N'Hóa Học',N'Khối 11',N'Cuối Kỳ',N'Hỗn Hợp',
 N'Đề cương ôn tập học kỳ 2 gồm hóa hữu cơ và vô cơ.',
 'Draft',(SELECT UserID FROM dbo.Users WHERE Username='gv_hoa'),'v0.1',0);
GO

-- Quiz: Toán
DECLARE @q1 INT;
INSERT INTO dbo.Quizzes(Title,Subject,Description,TimeLimit,Status,TeacherID)
VALUES(N'Kiểm Tra Nhanh - Giới Hạn Hàm Số',N'Toán',
       N'Kiểm tra 15 phút chủ đề Giới Hạn Hàm Số lớp 12.',
       15,'published',(SELECT UserID FROM dbo.Users WHERE Username='gv_toan'));
SET @q1=SCOPE_IDENTITY();

INSERT INTO dbo.QuizTargetClasses(QuizID,ClassID)
SELECT @q1,ClassID FROM dbo.Classes WHERE ClassName IN('12A1','12A2');

INSERT INTO dbo.QuizQuestions(QuizID,QuestionOrder,QuestionText,OptionA,OptionB,OptionC,OptionD,CorrectOption,Explanation)VALUES
(@q1,1,N'Tính lim(x→2) (x² - 4)/(x - 2) bằng bao nhiêu?',
 N'2',N'4',N'0',N'Không tồn tại',1,
 N'(x²-4)/(x-2) = (x+2) → khi x→2 ta được 4.'),
(@q1,2,N'Giới hạn nào sau đây bằng 1?',
 N'lim(x→0) sin(x)/x',N'lim(x→∞) x/sin(x)',N'lim(x→0) cos(x)/x',N'lim(x→∞) sin(x)',0,
 N'Đây là giới hạn cơ bản: lim(x→0) sin(x)/x = 1.'),
(@q1,3,N'lim(x→+∞) (3x² + 2x - 1)/(x² - x + 5) bằng bao nhiêu?',
 N'0',N'1',N'3',N'+∞',2,
 N'Chia tử và mẫu cho x², kết quả → 3.'),
(@q1,4,N'Hàm số f(x) = 1/x có giới hạn tại x = 0 không?',
 N'Có, bằng 0',N'Có, bằng +∞',N'Không tồn tại vì lim trái ≠ lim phải',N'Có, bằng 1',2,
 N'Giới hạn trái = -∞, giới hạn phải = +∞, nên không tồn tại.'),
(@q1,5,N'Cho f(x) = (x³ - 1)/(x - 1). Giới hạn khi x→1 bằng bao nhiêu?',
 N'1',N'3',N'0',N'Không tồn tại',1,
 N'x³-1 = (x-1)(x²+x+1) → f(x) = x²+x+1 → 1+1+1 = 3.');
GO

-- Quiz: Tiếng Anh
DECLARE @q2 INT;
INSERT INTO dbo.Quizzes(Title,Subject,Description,TimeLimit,Status,TeacherID)
VALUES(N'Kiểm Tra Từ Vựng Tiếng Anh - Unit 1',N'Tiếng Anh',
       N'Kiểm tra từ vựng và ngữ pháp Unit 1.',
       20,'published',(SELECT UserID FROM dbo.Users WHERE Username='gv_anh'));
SET @q2=SCOPE_IDENTITY();

INSERT INTO dbo.QuizTargetClasses(QuizID,ClassID)
SELECT @q2,ClassID FROM dbo.Classes WHERE ClassName IN('12A1','12A2','10A1');

INSERT INTO dbo.QuizQuestions(QuizID,QuestionOrder,QuestionText,OptionA,OptionB,OptionC,OptionD,CorrectOption,Explanation)VALUES
(@q2,1,N'Choose the correct word: She is very _____ at mathematics.',
 N'good',N'well',N'nice',N'fine',0,N'"Good at" describes skill.'),
(@q2,2,N'Select the synonym of "ENORMOUS":',
 N'tiny',N'huge',N'normal',N'quiet',1,N'"Enormous" = very large = huge.'),
(@q2,3,N'The past tense of "begin" is:',
 N'beginned',N'begun',N'began',N'begunned',2,N'Irregular: begin → began → begun.'),
(@q2,4,N'Fill in: "I have lived here _____ 2010."',
 N'for',N'since',N'from',N'during',1,N'"Since" + specific point; "for" + duration.'),
(@q2,5,N'Which sentence is correct?',
 N'She don''t like coffee.',N'She doesn''t likes coffee.',N'She doesn''t like coffee.',N'She not like coffee.',2,
 N'Third person singular: doesn''t + base verb.');
GO

PRINT N'✅ Seed data hoàn tất!  Password tất cả: Password@123';
GO
