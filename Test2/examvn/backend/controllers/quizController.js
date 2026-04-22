'use strict';
const { query, t, sql } = require('../config/db');

const QuizController = {

  // ── LIST (teacher: own; student: by class; admin: all) ──
  async list(req, res) {
    const u = req.session.user;
    try {
      let rows;
      if (u.role === 'admin') {
        const r = await query(`
          SELECT q.QuizID, q.Title, q.Subject, q.TimeLimit, q.Status, q.Deadline, q.CreatedAt,
                 u.FullName AS TeacherName,
                 (SELECT COUNT(*) FROM dbo.QuizQuestions qq WHERE qq.QuizID=q.QuizID) AS QCount,
                 (SELECT COUNT(*) FROM dbo.QuizSubmissions qs WHERE qs.QuizID=q.QuizID) AS SubCount,
                 (SELECT STRING_AGG(c.ClassName,', ') FROM dbo.QuizTargetClasses tc
                  JOIN dbo.Classes c ON c.ClassID=tc.ClassID WHERE tc.QuizID=q.QuizID) AS TargetClasses
          FROM dbo.Quizzes q JOIN dbo.Users u ON u.UserID=q.TeacherID
          ORDER BY q.CreatedAt DESC`);
        rows = r.recordset;
      } else if (u.role === 'teacher') {
        const r = await query(`
          SELECT q.QuizID, q.Title, q.Subject, q.TimeLimit, q.Status, q.Deadline, q.CreatedAt,
                 (SELECT COUNT(*) FROM dbo.QuizQuestions qq WHERE qq.QuizID=q.QuizID) AS QCount,
                 (SELECT COUNT(*) FROM dbo.QuizSubmissions qs WHERE qs.QuizID=q.QuizID) AS SubCount,
                 (SELECT STRING_AGG(c.ClassName,', ') FROM dbo.QuizTargetClasses tc
                  JOIN dbo.Classes c ON c.ClassID=tc.ClassID WHERE tc.QuizID=q.QuizID) AS TargetClasses
          FROM dbo.Quizzes q WHERE q.TeacherID=@uid ORDER BY q.CreatedAt DESC`,
          { uid: { type: t.Int, value: u.id } });
        rows = r.recordset;
      } else { // student
        const r = await query(`
          SELECT q.QuizID, q.Title, q.Subject, q.TimeLimit, q.Status, q.Deadline,
                 u.FullName AS TeacherName,
                 (SELECT COUNT(*) FROM dbo.QuizQuestions qq WHERE qq.QuizID=q.QuizID) AS QCount,
                 (SELECT SubmissionID FROM dbo.QuizSubmissions qs
                  WHERE qs.QuizID=q.QuizID AND qs.StudentID=@uid) AS MySubID,
                 (SELECT Score FROM dbo.QuizSubmissions qs
                  WHERE qs.QuizID=q.QuizID AND qs.StudentID=@uid) AS MyScore,
                 (SELECT TotalQ FROM dbo.QuizSubmissions qs
                  WHERE qs.QuizID=q.QuizID AND qs.StudentID=@uid) AS MyTotalQ
          FROM dbo.Quizzes q
          JOIN dbo.QuizTargetClasses tc ON tc.QuizID=q.QuizID AND tc.ClassID=@cid
          JOIN dbo.Users u ON u.UserID=q.TeacherID
          WHERE q.Status='published'
          ORDER BY q.CreatedAt DESC`,
          {
            uid: { type: t.Int, value: u.id },
            cid: { type: t.Int, value: u.classID || 0 },
          });
        rows = r.recordset;
      }
      res.render('quiz/list', { title: 'Bài Kiểm Tra - ExamVN', quizzes: rows });
    } catch (err) {
      console.error('[QUIZ LIST]', err);
      req.flash('error', 'Lỗi tải danh sách bài kiểm tra.');
      res.redirect('/dashboard');
    }
  },

  // ── CREATE FORM ──
  async createForm(req, res) {
    const u = req.session.user;
    try {
      const clsRes = await query(`
        SELECT c.ClassID, c.ClassName, c.Grade,
               (SELECT COUNT(*) FROM dbo.ClassStudents cs WHERE cs.ClassID=c.ClassID) AS StudentCount
        FROM dbo.ClassTeachers ct JOIN dbo.Classes c ON c.ClassID=ct.ClassID
        WHERE ct.TeacherID=@uid ORDER BY c.ClassName`,
        { uid: { type: t.Int, value: u.id } });
      res.render('quiz/create', {
        title: 'Tạo Bài Kiểm Tra - ExamVN',
        assignedClasses: clsRes.recordset,
        quiz: null, questions: [],
      });
    } catch (err) {
      console.error('[QUIZ CREATE FORM]', err);
      req.flash('error', 'Lỗi tải trang.');
      res.redirect('/quiz');
    }
  },

  // ── SAVE (create/update) ──
  async save(req, res) {
    const u = req.session.user;
    const { quizID, title, subject, timeLimit, deadline, description,
            targetClasses, questions, action } = req.body;
    try {
      const status = action === 'publish' ? 'published' : 'draft';

      // Parse questions from JSON string sent by form
      let parsedQ = [];
      try { parsedQ = JSON.parse(questions || '[]'); } catch {}

      if (!title?.trim()) { req.flash('error', 'Vui lòng nhập tiêu đề.'); return res.redirect('/quiz/create'); }
      if (parsedQ.length === 0) { req.flash('error', 'Vui lòng thêm ít nhất 1 câu hỏi.'); return res.redirect(quizID?`/quiz/${quizID}/edit`:'/quiz/create'); }
      const classes = Array.isArray(targetClasses) ? targetClasses : targetClasses ? [targetClasses] : [];
      if (classes.length === 0 && status === 'published') { req.flash('error', 'Vui lòng chọn ít nhất 1 lớp.'); return res.redirect('/quiz/create'); }

      const pool = await require('../config/db').getPool();

      if (quizID) {
        // UPDATE
        const existing = await query('SELECT TeacherID FROM dbo.Quizzes WHERE QuizID=@id', { id: { type: t.Int, value: parseInt(quizID) } });
        if (!existing.recordset[0] || (existing.recordset[0].TeacherID !== u.id && u.role !== 'admin')) {
          req.flash('error', 'Không có quyền chỉnh sửa.'); return res.redirect('/quiz');
        }
        await query(`UPDATE dbo.Quizzes SET Title=@title,Subject=@subj,TimeLimit=@tl,
                     Deadline=@dl,Description=@desc,Status=@st WHERE QuizID=@id`, {
          title: { type: t.NVarChar(200), value: title },
          subj:  { type: t.NVarChar(50),  value: subject },
          tl:    { type: t.Int,           value: parseInt(timeLimit) || 30 },
          dl:    { type: t.DateTime2,     value: deadline || null },
          desc:  { type: t.NVarChar(2000),value: description || '' },
          st:    { type: t.NVarChar(20),  value: status },
          id:    { type: t.Int,           value: parseInt(quizID) },
        });
        // Replace target classes
        await query('DELETE FROM dbo.QuizTargetClasses WHERE QuizID=@id', { id: { type: t.Int, value: parseInt(quizID) } });
        // Replace questions
        await query('DELETE FROM dbo.QuizQuestions WHERE QuizID=@id', { id: { type: t.Int, value: parseInt(quizID) } });
        // Reinsert
        for (const c of classes) {
          await query('INSERT INTO dbo.QuizTargetClasses(QuizID,ClassID) VALUES(@q,@c)',
            { q: { type: t.Int, value: parseInt(quizID) }, c: { type: t.Int, value: parseInt(c) } });
        }
        for (let i = 0; i < parsedQ.length; i++) {
          const q = parsedQ[i];
          await query(`INSERT INTO dbo.QuizQuestions(QuizID,QuestionOrder,QuestionText,OptionA,OptionB,OptionC,OptionD,CorrectOption,Explanation)
                       VALUES(@qid,@ord,@txt,@a,@b,@c,@d,@cor,@exp)`, {
            qid:  { type: t.Int,           value: parseInt(quizID) },
            ord:  { type: t.Int,           value: i + 1 },
            txt:  { type: t.NVarChar(2000),value: q.text },
            a:    { type: t.NVarChar(500), value: q.options[0] },
            b:    { type: t.NVarChar(500), value: q.options[1] },
            c:    { type: t.NVarChar(500), value: q.options[2] },
            d:    { type: t.NVarChar(500), value: q.options[3] },
            cor:  { type: t.TinyInt,       value: q.correct },
            exp:  { type: t.NVarChar(2000),value: q.explanation || '' },
          });
        }
        req.flash('success', `Đã ${status === 'published' ? 'xuất bản' : 'lưu nháp'} bài kiểm tra!`);
        res.redirect('/quiz');
      } else {
        // INSERT
        const ins = await query(`INSERT INTO dbo.Quizzes(Title,Subject,TimeLimit,Deadline,Description,Status,TeacherID)
                                 OUTPUT INSERTED.QuizID
                                 VALUES(@title,@subj,@tl,@dl,@desc,@st,@tid)`, {
          title: { type: t.NVarChar(200), value: title },
          subj:  { type: t.NVarChar(50),  value: subject },
          tl:    { type: t.Int,           value: parseInt(timeLimit) || 30 },
          dl:    { type: t.DateTime2,     value: deadline || null },
          desc:  { type: t.NVarChar(2000),value: description || '' },
          st:    { type: t.NVarChar(20),  value: status },
          tid:   { type: t.Int,           value: u.id },
        });
        const newID = ins.recordset[0].QuizID;
        for (const c of classes) {
          await query('INSERT INTO dbo.QuizTargetClasses(QuizID,ClassID) VALUES(@q,@c)',
            { q: { type: t.Int, value: newID }, c: { type: t.Int, value: parseInt(c) } });
        }
        for (let i = 0; i < parsedQ.length; i++) {
          const q = parsedQ[i];
          await query(`INSERT INTO dbo.QuizQuestions(QuizID,QuestionOrder,QuestionText,OptionA,OptionB,OptionC,OptionD,CorrectOption,Explanation)
                       VALUES(@qid,@ord,@txt,@a,@b,@c,@d,@cor,@exp)`, {
            qid:  { type: t.Int,           value: newID },
            ord:  { type: t.Int,           value: i + 1 },
            txt:  { type: t.NVarChar(2000),value: q.text },
            a:    { type: t.NVarChar(500), value: q.options[0] },
            b:    { type: t.NVarChar(500), value: q.options[1] },
            c:    { type: t.NVarChar(500), value: q.options[2] },
            d:    { type: t.NVarChar(500), value: q.options[3] },
            cor:  { type: t.TinyInt,       value: q.correct },
            exp:  { type: t.NVarChar(2000),value: q.explanation || '' },
          });
        }
        req.flash('success', `Đã ${status === 'published' ? 'xuất bản' : 'lưu nháp'} bài kiểm tra!`);
        res.redirect('/quiz');
      }
    } catch (err) {
      console.error('[QUIZ SAVE]', err);
      req.flash('error', 'Lỗi lưu bài kiểm tra: ' + err.message);
      res.redirect('/quiz/create');
    }
  },

  // ── EDIT FORM ──
  async editForm(req, res) {
    const u = req.session.user;
    const id = parseInt(req.params.id);
    try {
      const qRes = await query('SELECT * FROM dbo.Quizzes WHERE QuizID=@id', { id: { type: t.Int, value: id } });
      const quiz = qRes.recordset[0];
      if (!quiz || (quiz.TeacherID !== u.id && u.role !== 'admin')) {
        req.flash('error', 'Không tìm thấy hoặc không có quyền.'); return res.redirect('/quiz');
      }
      const qqRes = await query('SELECT * FROM dbo.QuizQuestions WHERE QuizID=@id ORDER BY QuestionOrder', { id: { type: t.Int, value: id } });
      const clsRes = await query(`
        SELECT c.ClassID, c.ClassName, c.Grade,
               (SELECT COUNT(*) FROM dbo.ClassStudents cs WHERE cs.ClassID=c.ClassID) AS StudentCount,
               CASE WHEN tc.ClassID IS NOT NULL THEN 1 ELSE 0 END AS IsSelected
        FROM dbo.ClassTeachers ct JOIN dbo.Classes c ON c.ClassID=ct.ClassID
        LEFT JOIN dbo.QuizTargetClasses tc ON tc.ClassID=c.ClassID AND tc.QuizID=@qid
        WHERE ct.TeacherID=@uid ORDER BY c.ClassName`,
        { qid: { type: t.Int, value: id }, uid: { type: t.Int, value: u.id } });
      res.render('quiz/create', {
        title: 'Sửa Bài Kiểm Tra - ExamVN',
        quiz, questions: qqRes.recordset, assignedClasses: clsRes.recordset,
      });
    } catch (err) {
      console.error('[QUIZ EDIT]', err); req.flash('error', 'Lỗi.'); res.redirect('/quiz');
    }
  },

  // ── DELETE ──
  async delete(req, res) {
    const u = req.session.user;
    const id = parseInt(req.params.id);
    try {
      await query('DELETE FROM dbo.Quizzes WHERE QuizID=@id AND (TeacherID=@uid OR @role=\'admin\')',
        { id: { type: t.Int, value: id }, uid: { type: t.Int, value: u.id }, role: { type: t.NVarChar(20), value: u.role } });
      req.flash('success', 'Đã xóa bài kiểm tra.');
    } catch (err) { req.flash('error', 'Lỗi xóa.'); }
    res.redirect('/quiz');
  },

  // ── TAKE QUIZ (student) ──
  async takeQuiz(req, res) {
    const u = req.session.user;
    const id = parseInt(req.params.id);
    try {
      // Check already submitted
      const subChk = await query('SELECT SubmissionID FROM dbo.QuizSubmissions WHERE QuizID=@qid AND StudentID=@uid',
        { qid: { type: t.Int, value: id }, uid: { type: t.Int, value: u.id } });
      if (subChk.recordset.length > 0) {
        req.flash('error', 'Bạn đã nộp bài kiểm tra này rồi!');
        return res.redirect('/quiz');
      }
      // Check access
      const qRes = await query(`
        SELECT q.* FROM dbo.Quizzes q
        JOIN dbo.QuizTargetClasses tc ON tc.QuizID=q.QuizID AND tc.ClassID=@cid
        WHERE q.QuizID=@qid AND q.Status='published'`,
        { qid: { type: t.Int, value: id }, cid: { type: t.Int, value: u.classID || 0 } });
      const quiz = qRes.recordset[0];
      if (!quiz) { req.flash('error', 'Bài kiểm tra không tồn tại hoặc bạn không có quyền truy cập.'); return res.redirect('/quiz'); }
      // Get questions (ẩn đáp án đúng)
      const qqRes = await query(`SELECT QuestionID,QuestionOrder,QuestionText,OptionA,OptionB,OptionC,OptionD
                                  FROM dbo.QuizQuestions WHERE QuizID=@id ORDER BY QuestionOrder`,
        { id: { type: t.Int, value: id } });
      res.render('quiz/take', {
        title: quiz.Title + ' - ExamVN',
        quiz, questions: qqRes.recordset,
        layout: 'quiz_layout',
      });
    } catch (err) {
      console.error('[QUIZ TAKE]', err); req.flash('error', 'Lỗi.'); res.redirect('/quiz');
    }
  },

  // ── SUBMIT ──
  async submit(req, res) {
    const u = req.session.user;
    const quizID = parseInt(req.params.id);
    const { answers, autoSubmit } = req.body; // answers: { "questionID": selectedOption }
    try {
      // Double-check not submitted
      const chk = await query('SELECT SubmissionID FROM dbo.QuizSubmissions WHERE QuizID=@qid AND StudentID=@uid',
        { qid: { type: t.Int, value: quizID }, uid: { type: t.Int, value: u.id } });
      if (chk.recordset.length > 0) return res.json({ ok: false, msg: 'Đã nộp rồi.' });

      // Get correct answers
      const qqRes = await query('SELECT QuestionID, CorrectOption FROM dbo.QuizQuestions WHERE QuizID=@id ORDER BY QuestionOrder',
        { id: { type: t.Int, value: quizID } });
      const questions = qqRes.recordset;
      let parsedAnswers = {};
      try { parsedAnswers = typeof answers === 'string' ? JSON.parse(answers) : answers; } catch {}

      let score = 0;
      const details = [];
      for (const q of questions) {
        const selected = parsedAnswers[q.QuestionID] !== undefined ? parseInt(parsedAnswers[q.QuestionID]) : null;
        const isCorrect = selected !== null && selected === q.CorrectOption;
        if (isCorrect) score++;
        details.push({ questionID: q.QuestionID, selected, isCorrect });
      }

      // Insert submission
      const subRes = await query(`INSERT INTO dbo.QuizSubmissions(QuizID,StudentID,Score,TotalQ,IsAutoSubmit)
                                   OUTPUT INSERTED.SubmissionID VALUES(@qid,@uid,@sc,@tq,@auto)`, {
        qid:  { type: t.Int, value: quizID },
        uid:  { type: t.Int, value: u.id },
        sc:   { type: t.Int, value: score },
        tq:   { type: t.Int, value: questions.length },
        auto: { type: t.Bit, value: autoSubmit ? 1 : 0 },
      });
      const subID = subRes.recordset[0].SubmissionID;

      // Insert details
      for (const d of details) {
        await query(`INSERT INTO dbo.QuizSubmissionDetails(SubmissionID,QuestionID,SelectedOption,IsCorrect)
                     VALUES(@sid,@qid,@sel,@cor)`, {
          sid:  { type: t.Int,     value: subID },
          qid:  { type: t.Int,     value: d.questionID },
          sel:  { type: t.TinyInt, value: d.selected },
          cor:  { type: t.Bit,     value: d.isCorrect ? 1 : 0 },
        });
      }
      res.json({ ok: true, submissionID: subID, score, total: questions.length });
    } catch (err) {
      console.error('[QUIZ SUBMIT]', err);
      res.json({ ok: false, msg: err.message });
    }
  },

  // ── RESULT (student view own) ──
  async result(req, res) {
    const u = req.session.user;
    const subID = parseInt(req.params.subID);
    try {
      const sRes = await query(`
        SELECT qs.*, q.Title, q.Subject, q.TimeLimit, u2.FullName AS TeacherName
        FROM dbo.QuizSubmissions qs
        JOIN dbo.Quizzes q ON q.QuizID=qs.QuizID
        JOIN dbo.Users u2 ON u2.UserID=q.TeacherID
        WHERE qs.SubmissionID=@sid AND (qs.StudentID=@uid OR @role='admin' OR @role='teacher')`,
        { sid: { type: t.Int, value: subID }, uid: { type: t.Int, value: u.id }, role: { type: t.NVarChar(20), value: u.role } });
      const sub = sRes.recordset[0];
      if (!sub) { req.flash('error', 'Không tìm thấy.'); return res.redirect('/quiz'); }

      const dRes = await query(`
        SELECT sd.*, qq.QuestionOrder, qq.QuestionText, qq.OptionA, qq.OptionB, qq.OptionC, qq.OptionD,
               qq.CorrectOption, qq.Explanation
        FROM dbo.QuizSubmissionDetails sd
        JOIN dbo.QuizQuestions qq ON qq.QuestionID=sd.QuestionID
        WHERE sd.SubmissionID=@sid ORDER BY qq.QuestionOrder`,
        { sid: { type: t.Int, value: subID } });
      res.render('quiz/result', { title: 'Kết Quả - ExamVN', sub, details: dRes.recordset });
    } catch (err) {
      console.error('[RESULT]', err); req.flash('error', 'Lỗi.'); res.redirect('/quiz');
    }
  },

  // ── RESULTS (teacher view all students for a quiz) ──
  async quizResults(req, res) {
    const u = req.session.user;
    const quizID = parseInt(req.params.id);
    try {
      const qRes = await query('SELECT * FROM dbo.Quizzes WHERE QuizID=@id', { id: { type: t.Int, value: quizID } });
      const quiz = qRes.recordset[0];
      if (!quiz || (quiz.TeacherID !== u.id && u.role !== 'admin')) {
        req.flash('error', 'Không có quyền.'); return res.redirect('/quiz');
      }
      const subs = await query(`
        SELECT qs.SubmissionID, qs.Score, qs.TotalQ, qs.SubmittedAt, qs.IsAutoSubmit,
               u2.FullName AS StudentName, u2.StudentCode, c.ClassName
        FROM dbo.QuizSubmissions qs
        JOIN dbo.Users u2 ON u2.UserID=qs.StudentID
        LEFT JOIN dbo.Classes c ON c.ClassID=u2.ClassID
        WHERE qs.QuizID=@qid ORDER BY qs.Score DESC, qs.SubmittedAt ASC`,
        { qid: { type: t.Int, value: quizID } });
      const targetCls = await query(`
        SELECT c.ClassName, COUNT(cs.StudentID) AS StudentCount
        FROM dbo.QuizTargetClasses tc
        JOIN dbo.Classes c ON c.ClassID=tc.ClassID
        LEFT JOIN dbo.ClassStudents cs ON cs.ClassID=c.ClassID
        WHERE tc.QuizID=@qid GROUP BY c.ClassName`,
        { qid: { type: t.Int, value: quizID } });
      res.render('quiz/results_teacher', {
        title: 'Kết Quả Học Sinh - ExamVN',
        quiz, submissions: subs.recordset, targetClasses: targetCls.recordset,
      });
    } catch (err) {
      console.error('[QUIZ RESULTS]', err); req.flash('error', 'Lỗi.'); res.redirect('/quiz');
    }
  },
};

module.exports = QuizController;
