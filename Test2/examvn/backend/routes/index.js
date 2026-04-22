'use strict';
const express = require('express');
const router  = express.Router();
const { requireLogin, requireRole } = require('../middleware/auth');

const AuthCtrl      = require('../controllers/authController');
const DashCtrl      = require('../controllers/dashboardController');
const ExamCtrl      = require('../controllers/examController');
const QuizCtrl      = require('../controllers/quizController');
const { UserController: UserCtrl, ClassController: ClassCtrl } = require('../controllers/userController');

// ── AUTH ──────────────────────────────────────────────────────
router.get( '/auth/login',  AuthCtrl.showLogin);
router.post('/auth/login',  AuthCtrl.doLogin);
router.get( '/auth/logout', AuthCtrl.doLogout);
router.get( '/',            (req, res) => res.redirect(req.session?.user ? '/dashboard' : '/auth/login'));

// ── DASHBOARD ─────────────────────────────────────────────────
router.get('/dashboard', requireLogin, DashCtrl.show.bind(DashCtrl));

// ── EXAMS ─────────────────────────────────────────────────────
router.get( '/exam',              requireLogin, ExamCtrl.list.bind(ExamCtrl));
router.get( '/exam/upload',       requireLogin, requireRole('admin','teacher'), ExamCtrl.showUpload.bind(ExamCtrl));
router.post('/exam/upload',       requireLogin, requireRole('admin','teacher'), ExamCtrl.upload, ExamCtrl.doUpload.bind(ExamCtrl));
router.post('/exam/:id/approve',  requireLogin, requireRole('admin'), ExamCtrl.approve.bind(ExamCtrl));
router.post('/exam/:id/reject',   requireLogin, requireRole('admin'), ExamCtrl.reject.bind(ExamCtrl));
router.post('/exam/:id/download', requireLogin, ExamCtrl.download.bind(ExamCtrl));
router.post('/exam/:id/delete',   requireLogin, requireRole('admin','teacher'), ExamCtrl.deleteExam.bind(ExamCtrl));

// ── QUIZ ──────────────────────────────────────────────────────
router.get( '/quiz',             requireLogin, QuizCtrl.list.bind(QuizCtrl));
router.get( '/quiz/create',      requireLogin, requireRole('admin','teacher'), QuizCtrl.createForm.bind(QuizCtrl));
router.post('/quiz/save',        requireLogin, requireRole('admin','teacher'), QuizCtrl.save.bind(QuizCtrl));
router.get( '/quiz/:id/edit',    requireLogin, requireRole('admin','teacher'), QuizCtrl.editForm.bind(QuizCtrl));
router.post('/quiz/:id/delete',  requireLogin, requireRole('admin','teacher'), QuizCtrl.delete.bind(QuizCtrl));
router.get( '/quiz/:id/take',    requireLogin, requireRole('student'),         QuizCtrl.takeQuiz.bind(QuizCtrl));
router.post('/quiz/:id/submit',  requireLogin, requireRole('student'),         QuizCtrl.submit.bind(QuizCtrl));
router.get( '/quiz/:id/results', requireLogin, requireRole('admin','teacher'), QuizCtrl.quizResults.bind(QuizCtrl));
router.get( '/quiz/result/:subID', requireLogin, QuizCtrl.result.bind(QuizCtrl));

// ── USERS (admin only) ────────────────────────────────────────
router.get( '/users',              requireLogin, requireRole('admin'), UserCtrl.list.bind(UserCtrl));
router.get( '/users/create',       requireLogin, requireRole('admin'), UserCtrl.showCreate.bind(UserCtrl));
router.post('/users/create',       requireLogin, requireRole('admin'), UserCtrl.create.bind(UserCtrl));
router.post('/users/:id/toggle',   requireLogin, requireRole('admin'), UserCtrl.toggleActive.bind(UserCtrl));
router.post('/users/:id/resetpw',  requireLogin, requireRole('admin'), UserCtrl.resetPassword.bind(UserCtrl));

// ── CLASSES ───────────────────────────────────────────────────
router.get( '/classes',                          requireLogin, requireRole('admin'), ClassCtrl.list.bind(ClassCtrl));
router.get( '/classes/:id',                      requireLogin, requireRole('admin'), ClassCtrl.detail.bind(ClassCtrl));
router.post('/classes/create',                   requireLogin, requireRole('admin'), ClassCtrl.create.bind(ClassCtrl));
router.post('/classes/:id/assign-teacher',       requireLogin, requireRole('admin'), ClassCtrl.assignTeacher.bind(ClassCtrl));
router.post('/classes/:id/remove-teacher/:teacherID', requireLogin, requireRole('admin'), ClassCtrl.removeTeacher.bind(ClassCtrl));

module.exports = router;

// ── ANALYTICS ────────────────────────────────────────────────
const AnalyticsCtrl = require('../controllers/analyticsController');
router.get('/analytics', requireLogin, requireRole('admin','teacher'), AnalyticsCtrl.show.bind(AnalyticsCtrl));
