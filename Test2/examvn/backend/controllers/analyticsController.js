'use strict';
const { query, t } = require('../config/db');

const AnalyticsController = {
  async show(req, res) {
    const u = req.session.user;
    try {
      let subjectStats = [], classStats = [], monthlyData = [];

      if (u.role === 'admin') {
        const sr = await query(`
          SELECT Subject, COUNT(*) AS ExamCount,
                 SUM(Downloads) AS TotalDownloads
          FROM dbo.Exams GROUP BY Subject ORDER BY TotalDownloads DESC`);
        subjectStats = sr.recordset;

        const cr = await query(`
          SELECT c.ClassName, c.Grade,
            (SELECT COUNT(*) FROM dbo.ClassStudents cs WHERE cs.ClassID=c.ClassID) AS StudentCount,
            (SELECT COUNT(*) FROM dbo.QuizTargetClasses tc WHERE tc.ClassID=c.ClassID) AS QuizCount,
            (SELECT COUNT(*) FROM dbo.QuizSubmissions qs
             JOIN dbo.QuizTargetClasses tc ON tc.QuizID=qs.QuizID WHERE tc.ClassID=c.ClassID) AS SubCount
          FROM dbo.Classes c ORDER BY c.Grade, c.ClassName`);
        classStats = cr.recordset;
      } else {
        const sr = await query(`
          SELECT Subject, COUNT(*) AS ExamCount, SUM(Downloads) AS TotalDownloads
          FROM dbo.Exams WHERE TeacherID=@uid GROUP BY Subject ORDER BY TotalDownloads DESC`,
          { uid: { type: t.Int, value: u.id } });
        subjectStats = sr.recordset;
      }

      const totals = await query(u.role === 'admin' ? `
        SELECT
          (SELECT COUNT(*) FROM dbo.Exams) AS totalExams,
          (SELECT COUNT(*) FROM dbo.Exams WHERE Status='Approved') AS approved,
          (SELECT SUM(Downloads) FROM dbo.Exams) AS totalDownloads,
          (SELECT COUNT(*) FROM dbo.QuizSubmissions) AS totalSubs,
          (SELECT COUNT(*) FROM dbo.Quizzes WHERE Status='published') AS pubQuizzes,
          (SELECT COUNT(*) FROM dbo.Users WHERE Role='student') AS students
      ` : `
        SELECT
          (SELECT COUNT(*) FROM dbo.Exams WHERE TeacherID=@uid) AS totalExams,
          (SELECT COUNT(*) FROM dbo.Exams WHERE TeacherID=@uid AND Status='Approved') AS approved,
          (SELECT COALESCE(SUM(Downloads),0) FROM dbo.Exams WHERE TeacherID=@uid) AS totalDownloads,
          (SELECT COUNT(*) FROM dbo.QuizSubmissions qs JOIN dbo.Quizzes q ON q.QuizID=qs.QuizID WHERE q.TeacherID=@uid) AS totalSubs,
          (SELECT COUNT(*) FROM dbo.Quizzes WHERE TeacherID=@uid AND Status='published') AS pubQuizzes,
          0 AS students
      `, u.role === 'admin' ? {} : { uid: { type: t.Int, value: u.id } });

      res.render('analytics', {
        title: 'Thống Kê - ExamVN',
        totals: totals.recordset[0],
        subjectStats, classStats,
      });
    } catch (err) {
      console.error('[ANALYTICS]', err);
      req.flash('error', 'Lỗi tải thống kê.');
      res.redirect('/dashboard');
    }
  }
};

module.exports = AnalyticsController;
