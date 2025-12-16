const mysql = require('mysql2/promise');
require('dotenv').config();

async function addContentColumn() {
  let connection;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager'
    });

    console.log('正在添加 file_content 列...');
    
    await connection.query(`
      ALTER TABLE files 
      ADD COLUMN file_content LONGTEXT COMMENT '文件内容（用于全文搜索）' 
      AFTER file_path
    `);
    
    console.log('✅ file_content 列添加成功');
    
  } catch (error) {
    if (error.code === 'ER_DUP_FIELD_NAME') {
      console.log('✅ file_content 列已存在');
    } else {
      console.error('❌ 错误:', error.message);
      process.exit(1);
    }
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

addContentColumn();

