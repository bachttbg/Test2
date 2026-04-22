'use strict';
const { query, t } = require('../config/db');

const DashboardController = {
  async show(req, res) {
    const u = req.session.user;
    try {
      let stats = {};
      let recentExams = [], recentQuizzes = [], recentSubs = [];

      if (u.role === 'admin') {
        const s = await query(`
          SELECT
            (SELECT COUNT(*) FROM dbo.Exams)                          AS totalExams,
            (SELECT COUNT(*) FROM dbo.Exams WHERE Status='Approved')  AS approved,
            (SELECT COUNT(*) FROM dbo.Exams WHERE Status='Pending Review') AS pending,
            (SELECT COUNT(*) FROM dbo.Quizzes WHERE Status='published')    AS pubQuizzes,
            (SELECT COUNT(*) FROM dbo.QuizSubmissions)                AS totalSubs,
            (SELECT COUNT(*) FROM dbo.Users WHERE Role='student')     AS students,
            (SELECT COUNT(*) FROM dbo.Users WHERE Role='teacher')     AS teachers,
            (SELECT COUNT(*) FROM dbo.Classes)                        AS classes
        `);
        stats = s.recordset[0];

        const eRes = await query(`
          SELECT TOP 8 e.ExamID, e.Title, e.Subject, e.Status, e.CreatedAt, u.FullName AS TeacherName
          FROM dbo.Exams e JOIN dbo.Users u ON u.UserID = e.TeacherID
          ORDER BY e.CreatedAt DESC
        `);
        recentExams = eRes.recordset;

      } else if (u.role === 'teacher') {
        const s = await query(`
          SELECT
            (SELECT COUNT(*) FROM dbo.Exams WHERE TeacherID=@uid)                              AS myExams,
            (SELECT COUNT(*) FROM dbo.Exams WHERE TeacherID=@uid AND Status='Approved')        AS approved,
            (SELECT COUNT(*) FROM dbo.Exams WHERE TeacherID=@uid AND Status='Pending Review')  AS pending,
            (SELECT COUNT(*) FROM dbo.Quizzes WHERE TeacherID=@uid AND Status='published')     AS pubQuizzes,
            (SELECT COUNT(*) FROM dbo.QuizSubmissions qs
             JOIN dbo.Quizzes q ON q.QuizID=qs.QuizID WHERE q.TeacherID=@uid)                 AS totalSubs
          `, { uid: { type: t.Int, value: u.id } });
        stats = s.recordset[0];

        const eRes = await query(`
          SELECT TOP 6 ExamID, Title, Subject, Status, CreatedAt
          FROM dbo.Exams WHERE TeacherID=@uid ORDER BY CreatedAt DESC
        `, { uid: { type: t.Int, value: u.id } });
        recentExams = eRes.recordset;

        const qRes = await query(`
          SELECT TOP 4 q.QuizID, q.Title, q.Subject, q.Status, q.TimeLimit,
            (SELECT COUNT(*) FROM dbo.QuizSubmissions s WHERE s.QuizID=q.QuizID) AS SubCount
          FROM dbo.Quizzes q WHERE q.TeacherID=@uid ORDER BY q.CreatedAt DESC
        `, { uid: { type: t.Int, value: u.id } });
        recentQuizzes = qRes.recordset;

      } else { // student
        const s = await query(`
          SELECT
            (SELECT COUNT(*) FROM dbo.QuizSubmissions WHERE StudentID=@uid)                AS mySubmissions,
            (SELECT COUNT(*) FROM dbo.Quizzes q
             JOIN dbo.QuizTargetClasses tc ON tc.QuizID=q.QuizID
             WHERE tc.ClassID=@cid AND q.Status='published')                               AS availableQuizzes,
            (SELECT COALESCE(AVG(CAST(Score AS FLOAT)/NULLIF(TotalQ,0)*10),0)
             FROM dbo.QuizSubmissions WHERE StudentID=@uid)                                AS avgScore10
          `, {
            uid: { type: t.Int, value: u.id },
            cid: { type: t.Int, value: u.classID || 0 },
          });
        stats = s.recordset[0];

        const sRes = await query(`
          SELECT TOP 5 qs.SubmissionID, qs.Score, qs.TotalQ, qs.SubmittedAt, q.Title, q.Subject
          FROM dbo.QuizSubmissions qs JOIN dbo.Quizzes q ON q.QuizID=qs.QuizID
          WHERE qs.StudentID=@uid ORDER BY qs.SubmittedAt DESC
        `, { uid: { type: t.Int, value: u.id } });
        recentSubs = sRes.recordset;
      }

      res.render('dashboard', { title: 'Dashboard - ExamVN', stats, recentExams, recentQuizzes, recentSubs });
    } catch (err) {
      console.error('[DASHBOARD]', err);
      res.render('error', { title: 'Lỗi', message: err.message, code: 500 });
    }
  },
};

module.exports = DashboardController;
