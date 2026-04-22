'use strict';
const bcrypt = require('bcryptjs');
const { query, t } = require('../config/db');

const AuthController = {

  showLogin(req, res) {
    if (req.session?.user) return res.redirect('/dashboard');
    res.render('auth/login', { title: 'Đăng Nhập - ExamVN', layout: false });
  },

  async doLogin(req, res) {
    const { username, password } = req.body;
    if (!username?.trim() || !password?.trim()) {
      req.flash('error', 'Vui lòng nhập đầy đủ thông tin.');
      return res.redirect('/auth/login');
    }
    try {
      const result = await query(
        `SELECT u.UserID, u.Username, u.PasswordHash, u.FullName, u.Email,
                u.Role, u.Avatar, u.Subject, u.StudentCode, u.ClassID, u.IsActive,
                c.ClassName, c.Grade
         FROM dbo.Users u
         LEFT JOIN dbo.Classes c ON c.ClassID = u.ClassID
         WHERE u.Username = @username`,
        { username: { type: t.NVarChar(50), value: username.trim() } }
      );
      const user = result.recordset[0];
      if (!user) {
        req.flash('error', 'Tên đăng nhập không tồn tại.');
        return res.redirect('/auth/login');
      }
      if (!user.IsActive) {
        req.flash('error', 'Tài khoản đã bị vô hiệu hóa.');
        return res.redirect('/auth/login');
      }
      const match = await bcrypt.compare(password, user.PasswordHash);
      if (!match) {
        req.flash('error', 'Mật khẩu không đúng.');
        return res.redirect('/auth/login');
      }
      // Nếu teacher: lấy danh sách lớp phụ trách
      let assignedClasses = [];
      if (user.Role === 'teacher') {
        const clsRes = await query(
          `SELECT c.ClassID, c.ClassName, c.Grade,
                  (SELECT COUNT(*) FROM dbo.ClassStudents cs WHERE cs.ClassID = c.ClassID) AS StudentCount
           FROM dbo.ClassTeachers ct
           JOIN dbo.Classes c ON c.ClassID = ct.ClassID
           WHERE ct.TeacherID = @uid`,
          { uid: { type: t.Int, value: user.UserID } }
        );
        assignedClasses = clsRes.recordset;
      }
      // Session
      req.session.user = {
        id: user.UserID, username: user.Username, name: user.FullName,
        email: user.Email, role: user.Role, avatar: user.Avatar,
        subject: user.Subject, studentCode: user.StudentCode,
        classID: user.ClassID, className: user.ClassName, grade: user.Grade,
        assignedClasses,
      };
      req.flash('success', `Chào mừng, ${user.FullName}! 👋`);
      res.redirect('/dashboard');
    } catch (err) {
      console.error('[LOGIN]', err);
      req.flash('error', 'Lỗi hệ thống. Vui lòng thử lại.');
      res.redirect('/auth/login');
    }
  },

  doLogout(req, res) {
    req.session.destroy(() => res.redirect('/auth/login'));
  },
};

module.exports = AuthController;
