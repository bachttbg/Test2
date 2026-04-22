'use strict';

function requireLogin(req, res, next) {
  if (!req.session?.user) {
    req.flash?.('error', 'Vui lòng đăng nhập để tiếp tục.');
    return res.redirect('/auth/login');
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session?.user) return res.redirect('/auth/login');
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).render('error', {
        user: req.session.user,
        title: 'Không có quyền truy cập',
        message: 'Bạn không có quyền thực hiện thao tác này.',
        code: 403,
      });
    }
    next();
  };
}

function injectUser(req, res, next) {
  res.locals.user    = req.session?.user || null;
  res.locals.flash   = { success: req.flash?.('success') || [], error: req.flash?.('error') || [] };
  res.locals.moment  = require('moment');
  next();
}

module.exports = { requireLogin, requireRole, injectUser };
