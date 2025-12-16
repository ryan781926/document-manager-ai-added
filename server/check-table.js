const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkTable() {
  let connection;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager'
    });

    console.log('检查 files 表结构...\n');
    
    const [columns] = await connection.query('SHOW COLUMNS FROM files');
    
    console.log('当前表结构:');
    console.log('----------------------------------------');
    columns.forEach(col => {
      console.log(`${col.Field.padEnd(20)} ${col.Type.padEnd(30)} ${col.Null === 'NO' ? 'NOT NULL' : 'NULL'}`);
    });
    console.log('----------------------------------------\n');

    // 检查必需的列
    const requiredColumns = ['id', 'filename', 'original_filename', 'profession', 'description', 
                             'file_size', 'uploader', 'file_path', 'upload_time'];
    const existingColumns = columns.map(col => col.Field);
    
    const missing = requiredColumns.filter(col => !existingColumns.includes(col));
    const extra = existingColumns.filter(col => !requiredColumns.includes(col));
    
    if (missing.length === 0) {
      console.log('✅ 所有必需的列都存在');
    } else {
      console.log('❌ 缺失的列:', missing.join(', '));
    }
    
    if (extra.length > 0) {
      console.log('ℹ️  额外的列（不影响功能）:', extra.join(', '));
    }
    
  } catch (error) {
    console.error('错误:', error.message);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

checkTable();

