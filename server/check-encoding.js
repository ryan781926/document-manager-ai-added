const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkEncoding() {
  let connection;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager',
      charset: 'utf8mb4'
    });

    console.log('检查数据库和表的字符集...\n');
    
    // 检查数据库字符集
    const [dbCharset] = await connection.query(
      "SELECT DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?",
      [process.env.DB_NAME || 'document_manager']
    );
    console.log('数据库字符集:', dbCharset[0]?.DEFAULT_CHARACTER_SET_NAME || 'N/A');
    console.log('数据库排序规则:', dbCharset[0]?.DEFAULT_COLLATION_NAME || 'N/A');
    
    // 检查表字符集
    const [tableCharset] = await connection.query(
      "SELECT TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'files'",
      [process.env.DB_NAME || 'document_manager']
    );
    console.log('files 表排序规则:', tableCharset[0]?.TABLE_COLLATION || 'N/A');
    
    // 检查列字符集
    const [columns] = await connection.query(
      "SELECT COLUMN_NAME, CHARACTER_SET_NAME, COLLATION_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'files' AND COLUMN_NAME = 'original_filename'",
      [process.env.DB_NAME || 'document_manager']
    );
    if (columns.length > 0) {
      console.log('original_filename 列字符集:', columns[0].CHARACTER_SET_NAME || 'N/A');
      console.log('original_filename 列排序规则:', columns[0].COLLATION_NAME || 'N/A');
    }
    
    // 检查现有数据
    const [files] = await connection.query('SELECT id, original_filename FROM files LIMIT 1');
    if (files.length > 0) {
      console.log('\n示例文件名（原始）:', files[0].original_filename);
      console.log('文件名 Buffer:', Buffer.from(files[0].original_filename, 'latin1').toString('utf8'));
    }
    
  } catch (error) {
    console.error('错误:', error.message);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

checkEncoding();

