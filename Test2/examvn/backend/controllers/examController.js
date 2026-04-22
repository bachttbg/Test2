'use strict';
const { query, t } = require('../config/db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

const ExamController = {
  upload: upload.array('examFiles', 5),

  async list(req, res) {
    const u = req.session.user;
    const { search = '', subject = '', status = '' } = req.query;
    try {
      let where = 'WHERE 1=1';
      const params = {};
      if (u.role === 'teacher') {
        where += ' AND e.TeacherID=@uid';
        params.uid = { type: t.Int, value: u.id };
      } else if (u.role === 'student') {
        where += " AND e.Status='Approved'";
      }
      if (search) { where += ' AND e.Title LIKE @s'; params.s = { type: t.NVarChar(200), value: `%${search}%` }; }
      if (subject) { where += ' AND e.Subject=@subj'; params.subj = { type: t.NVarChar(50), value: subject }; }
      if (status && u.role !== 'student') { where += ' AND e.Status=@st'; params.st = { type: t.NVarChar(30), value: status }; }

      const r = await query(`
        SELECT e.ExamID, e.Title, e.Subject, e.Grade, e.ExamType, e.Difficulty,
               e.Status, e.Downloads, e.Version, e.CreatedAt, e.RejectionReason,
               u.FullName AS TeacherName,
               (SELECT COUNT(*) FROM dbo.ExamFiles ef WHERE ef.ExamID=e.ExamID) AS FileCount
        FROM dbo.Exams e JOIN dbo.Users u ON u.UserID=e.TeacherID
        ${where} ORDER BY e.CreatedAt DESC`, params);
      res.render('exam/list', { title: 'Đề Thi - ExamVN', exams: r.recordset, search, subject, status });
    } catch (err) {
      console.error('[EXAM LIST]', err); req.flash('error', 'Lỗi.'); res.redirect('/dashboard');
    }
  },

  showUpload(req, res) {
    res.render('exam/upload', { title: 'Tải Lên Đề Thi - ExamVN' });
  },

  async doUpload(req, res) {
    const u = req.session.user;
    const { title, subject, grade, examType, difficulty, description } = req.body;
    try {
      if (!title?.trim() || !subject) { req.flash('error', 'Vui lòng điền đủ thông tin.'); return res.redirect('/exam/upload'); }
      const ins = await query(`INSERT INTO dbo.Exams(Title,Subject,Grade,ExamType,Difficulty,Description,Status,TeacherID)
                               OUTPUT INSERTED.ExamID VALUES(@t,@s,@g,@et,@d,@desc,'Pending Review',@uid)`, {
        t:    { type: t.NVarChar(200), value: title },
        s:    { type: t.NVarChar(50),  value: subject },
        g:    { type: t.NVarChar(20),  value: grade || '' },
        et:   { type: t.NVarChar(50),  value: examType || '' },
        d:    { type: t.NVarChar(20),  value: difficulty || '' },
        desc: { type: t.NVarChar(2000),value: description || '' },
        uid:  { type: t.Int,           value: u.id },
      });
      const examID = ins.recordset[0].ExamID;
      if (req.files?.length) {
        for (const f of req.files) {
          await query(`INSERT INTO dbo.ExamFiles(ExamID,FileName,FileType,FileSize,FilePath) VALUES(@eid,@fn,@ft,@fs,@fp)`, {
            eid: { type: t.Int,           value: examID },
            fn:  { type: t.NVarChar(255), value: f.originalname },
            ft:  { type: t.NVarChar(10),  value: path.extname(f.originalname).replace('.','').toUpperCase() },
            fs:  { type: t.NVarChar(20),  value: (f.size / 1024 / 1024).toFixed(2) + ' MB' },
            fp:  { type: t.NVarChar(500), value: f.filename },
          });
        }
      }
      req.flash('success', 'Đã nộp đề thi để duyệt!');
      res.redirect('/exam');
    } catch (err) {
      console.error('[EXAM UPLOAD]', err); req.flash('error', 'Lỗi: ' + err.message); res.redirect('/exam/upload');
    }
  },

  async approve(req, res) {
    const u = req.session.user;
    const id = parseInt(req.params.id);
    try {
      await query(`UPDATE dbo.Exams SET Status='Approved', ApprovedBy=@by, ApprovedAt=GETDATE()
                   WHERE ExamID=@id`, {
        by: { type: t.Int, value: u.id }, id: { type: t.Int, value: id },
      });
      req.flash('success', 'Đã duyệt đề thi.');
    } catch { req.flash('error', 'Lỗi duyệt.'); }
    res.redirect('/exam');
  },

  async reject(req, res) {
    const id = parseInt(req.params.id);
    const { reason } = req.body;
    try {
      await query(`UPDATE dbo.Exams SET Status='Rejected', RejectionReason=@r WHERE ExamID=@id`,
        { r: { type: t.NVarChar(500), value: reason || '' }, id: { type: t.Int, value: id } });
      req.flash('success', 'Đã từ chối đề thi.');
    } catch { req.flash('error', 'Lỗi.'); }
    res.redirect('/exam');
  },

  async download(req, res) {
    const id = parseInt(req.params.id);
    try {
      await query(`UPDATE dbo.Exams SET Downloads=Downloads+1 WHERE ExamID=@id`, { id: { type: t.Int, value: id } });
      req.flash('success', 'Đã tải xuống đề thi.');
      res.redirect('back');
    } catch { res.redirect('back'); }
  },

  async deleteExam(req, res) {
    const u = req.session.user;
    const id = parseInt(req.params.id);
    try {
      await query(`DELETE FROM dbo.Exams WHERE ExamID=@id AND (TeacherID=@uid OR @role='admin')`,
        { id: { type: t.Int, value: id }, uid: { type: t.Int, value: u.id }, role: { type: t.NVarChar(20), value: u.role } });
      req.flash('success', 'Đã xóa đề thi.');
    } catch { req.flash('error', 'Lỗi xóa.'); }
    res.redirect('/exam');
  },
};

module.exports = ExamController;
