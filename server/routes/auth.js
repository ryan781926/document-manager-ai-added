const express = require('express');
const router = express.Router();
const db = require('../config/db');

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // 简单的登录验证（暂时只支持 admin/admin）
    if (username === 'admin' && password === 'admin') {
      // 检查用户是否存在，不存在则创建
      const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
      
      let userId;
      if (users.length === 0) {
        // 创建用户
        const [result] = await db.query(
          'INSERT INTO users (username, password) VALUES (?, ?)',
          [username, password]
        );
        userId = result.insertId;
      } else {
        userId = users[0].id;
      }

      res.json({
        success: true,
        message: '登录成功',
        user: {
          id: userId,
          username: username
        }
      });
    } else {
      res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

module.exports = router;

