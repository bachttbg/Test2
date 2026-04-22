'use strict';
const bcrypt = require('bcryptjs');
const { query, t } = require('../config/db');

const UserController = {
  async list(req, res) {
    try {
      const r = await query(`
        SELECT u.UserID, u.Username, u.FullName, u.Email, u.Role, u.Avatar,
               u.Subject, u.StudentCode, u.IsActive, u.CreatedAt,
               c.ClassName
        FROM dbo.Users u LEFT JOIN dbo.Classes c ON c.ClassID=u.ClassID
        ORDER BY u.Role, u.FullName`);
      res.render('admin/users', { title: 'Quản Lý Người Dùng - ExamVN', users: r.recordset });
    } catch (err) { console.error(err); req.flash('error', 'Lỗi.'); res.redirect('/dashboard'); }
  },

  showCreate(req, res) {
    query('SELECT ClassID, ClassName, Grade FROM dbo.Classes ORDER BY ClassName')
      .then(r => res.render('admin/user_form', { title: 'Thêm Người Dùng', user: null, classes: r.recordset }))
      .catch(() => res.redirect('/users'));
  },

  async create(req, res) {
    const { username, password, fullName, email, role, subject, classID } = req.body;
    try {
      if (!username || !password || !fullName || !role) { req.flash('error', 'Thiếu thông tin.'); return res.redirect('/users/create'); }
      const hash = await bcrypt.hash(password, 10);
      await query(`INSERT INTO dbo.Users(Username,PasswordHash,FullName,Email,Role,Avatar,Subject,ClassID)
                   VALUES(@u,@pw,@fn,@em,@r,@av,@subj,@cid)`, {
        u:    { type: t.NVarChar(50),  value: username.trim() },
        pw:   { type: t.NVarChar(255), value: hash },
        fn:   { type: t.NVarChar(100), value: fullName.trim() },
        em:   { type: t.NVarChar(100), value: email || null },
        r:    { type: t.NVarChar(20),  value: role },
        av:   { type: t.NVarChar(5),   value: fullName.trim()[0] },
        subj: { type: t.NVarChar(50),  value: subject || null },
        cid:  { type: t.Int,           value: classID ? parseInt(classID) : null },
      });
      if (role === 'student' && classID) {
        const uRes = await query('SELECT UserID FROM dbo.Users WHERE Username=@u', { u: { type: t.NVarChar(50), value: username } });
        const uid = uRes.recordset[0]?.UserID;
        if (uid) await query('INSERT INTO dbo.ClassStudents(ClassID,StudentID) VALUES(@c,@s)',
          { c: { type: t.Int, value: parseInt(classID) }, s: { type: t.Int, value: uid } });
      }
      req.flash('success', `Đã tạo tài khoản ${username}.`);
      res.redirect('/users');
    } catch (err) {
      if (err.number === 2627) req.flash('error', 'Username đã tồn tại.');
      else req.flash('error', 'Lỗi: ' + err.message);
      res.redirect('/users/create');
    }
  },

  async toggleActive(req, res) {
    const id = parseInt(req.params.id);
    try {
      await query('UPDATE dbo.Users SET IsActive = 1 - IsActive WHERE UserID=@id', { id: { type: t.Int, value: id } });
      req.flash('success', 'Đã cập nhật trạng thái.');
    } catch { req.flash('error', 'Lỗi.'); }
    res.redirect('/users');
  },

  async resetPassword(req, res) {
    const id = parseInt(req.params.id);
    const newPass = 'Password@123';
    try {
      const hash = await bcrypt.hash(newPass, 10);
      await query('UPDATE dbo.Users SET PasswordHash=@h WHERE UserID=@id',
        { h: { type: t.NVarChar(255), value: hash }, id: { type: t.Int, value: id } });
      req.flash('success', `Đã đặt lại mật khẩu thành "${newPass}".`);
    } catch { req.flash('error', 'Lỗi.'); }
    res.redirect('/users');
  },
};

const ClassController = {
  async list(req, res) {
    try {
      const r = await query(`
        SELECT c.ClassID, c.ClassName, c.Grade, c.SchoolYear, c.IsActive,
               (SELECT COUNT(*) FROM dbo.ClassStudents cs WHERE cs.ClassID=c.ClassID) AS StudentCount,
               (SELECT COUNT(*) FROM dbo.ClassTeachers ct WHERE ct.ClassID=c.ClassID) AS TeacherCount,
               (SELECT STRING_AGG(u.FullName,', ') FROM dbo.ClassTeachers ct JOIN dbo.Users u ON u.UserID=ct.TeacherID WHERE ct.ClassID=c.ClassID) AS TeacherNames
        FROM dbo.Classes c ORDER BY c.Grade, c.ClassName`);
      res.render('admin/classes', { title: 'Quản Lý Lớp Học - ExamVN', classes: r.recordset });
    } catch (err) { console.error(err); req.flash('error', 'Lỗi.'); res.redirect('/dashboard'); }
  },

  async detail(req, res) {
    const id = parseInt(req.params.id);
    try {
      const clsR = await query('SELECT * FROM dbo.Classes WHERE ClassID=@id', { id: { type: t.Int, value: id } });
      const cls = clsR.recordset[0];
      if (!cls) { req.flash('error', 'Không tìm thấy lớp.'); return res.redirect('/classes'); }

      const teachers = await query(`SELECT u.UserID, u.FullName, u.Subject FROM dbo.ClassTeachers ct
        JOIN dbo.Users u ON u.UserID=ct.TeacherID WHERE ct.ClassID=@id`, { id: { type: t.Int, value: id } });
      const students = await query(`SELECT u.UserID, u.FullName, u.StudentCode, u.Email FROM dbo.ClassStudents cs
        JOIN dbo.Users u ON u.UserID=cs.StudentID WHERE cs.ClassID=@id ORDER BY u.FullName`, { id: { type: t.Int, value: id } });
      const quizzes = await query(`SELECT q.QuizID, q.Title, q.Subject, q.Status,
        (SELECT COUNT(*) FROM dbo.QuizSubmissions qs WHERE qs.QuizID=q.QuizID) AS SubCount
        FROM dbo.QuizTargetClasses tc JOIN dbo.Quizzes q ON q.QuizID=tc.QuizID
        WHERE tc.ClassID=@id ORDER BY q.CreatedAt DESC`, { id: { type: t.Int, value: id } });

      const allTeachers = await query("SELECT UserID, FullName, Subject FROM dbo.Users WHERE Role='teacher' AND IsActive=1 ORDER BY FullName");

      res.render('admin/class_detail', {
        title: `Lớp ${cls.ClassName} - ExamVN`, cls,
        teachers: teachers.recordset, students: students.recordset,
        quizzes: quizzes.recordset, allTeachers: allTeachers.recordset,
      });
    } catch (err) { console.error(err); req.flash('error', 'Lỗi.'); res.redirect('/classes'); }
  },

  async create(req, res) {
    const { className, grade, schoolYear } = req.body;
    try {
      await query(`INSERT INTO dbo.Classes(ClassName,Grade,SchoolYear) VALUES(@cn,@g,@sy)`, {
        cn: { type: t.NVarChar(20), value: className.trim() },
        g:  { type: t.NVarChar(20), value: grade || 'Khối 12' },
        sy: { type: t.NVarChar(20), value: schoolYear || '2024-2025' },
      });
      req.flash('success', `Đã tạo lớp ${className}.`);
    } catch (err) {
      req.flash('error', err.number === 2627 ? 'Tên lớp đã tồn tại.' : 'Lỗi.');
    }
    res.redirect('/classes');
  },

  async assignTeacher(req, res) {
    const classID = parseInt(req.params.id);
    const { teacherID } = req.body;
    try {
      await query(`IF NOT EXISTS (SELECT 1 FROM dbo.ClassTeachers WHERE ClassID=@cid AND TeacherID=@tid)
                   INSERT INTO dbo.ClassTeachers(ClassID,TeacherID) VALUES(@cid,@tid)`,
        { cid: { type: t.Int, value: classID }, tid: { type: t.Int, value: parseInt(teacherID) } });
      // Update teacher session if needed
      req.flash('success', 'Đã phân công giáo viên.');
    } catch { req.flash('error', 'Lỗi.'); }
    res.redirect(`/classes/${classID}`);
  },

  async removeTeacher(req, res) {
    const classID = parseInt(req.params.id);
    const teacherID = parseInt(req.params.teacherID);
    try {
      await query('DELETE FROM dbo.ClassTeachers WHERE ClassID=@cid AND TeacherID=@tid',
        { cid: { type: t.Int, value: classID }, tid: { type: t.Int, value: teacherID } });
      req.flash('success', 'Đã xóa phân công.');
    } catch { req.flash('error', 'Lỗi.'); }
    res.redirect(`/classes/${classID}`);
  },
};

module.exports = { UserController, ClassController };
