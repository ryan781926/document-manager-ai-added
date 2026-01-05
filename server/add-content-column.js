/**
 * 为files表添加file_content字段（如果不存在）
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

async function addContentColumn() {
  let connection;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager',
      charset: 'utf8mb4'
    });

    console.log('数据库连接成功');

    // 检查file_content字段是否存在
    const [columns] = await connection.query(
      `SELECT COLUMN_NAME 
       FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? 
         AND TABLE_NAME = 'files' 
         AND COLUMN_NAME = 'file_content'`,
      [process.env.DB_NAME || 'document_manager']
    );

    if (columns.length === 0) {
      // 添加file_content字段
      await connection.query(`
        ALTER TABLE files 
        ADD COLUMN file_content LONGTEXT COMMENT '文件内容（用于全文搜索）'
      `);
      console.log('✅ 已添加 file_content 字段');
    } else {
      console.log('✅ file_content 字段已存在');
    }

    console.log('数据库表结构检查完成');
  } catch (error) {
    console.error('错误:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

addContentColumn();
