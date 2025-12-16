const mysql = require('mysql2/promise');
require('dotenv').config();

async function fixFilenameEncoding() {
  let connection;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager',
      charset: 'utf8mb4'
    });

    console.log('正在修复文件名编码...\n');
    
    // 获取所有文件记录
    const [files] = await connection.query('SELECT id, original_filename FROM files');
    
    console.log(`找到 ${files.length} 条文件记录\n`);
    
    let fixedCount = 0;
    
    for (const file of files) {
      if (file.original_filename) {
        try {
          // 尝试从 Latin1 转换回 UTF-8
          const fixed = Buffer.from(file.original_filename, 'latin1').toString('utf8');
          
          // 检查转换后的结果是否包含中文字符
          if (/[\u4e00-\u9fa5]/.test(fixed) && fixed !== file.original_filename) {
            // 更新数据库
            await connection.query(
              'UPDATE files SET original_filename = ? WHERE id = ?',
              [fixed, file.id]
            );
            console.log(`✅ 修复 ID ${file.id}: ${file.original_filename.substring(0, 30)}... -> ${fixed.substring(0, 30)}...`);
            fixedCount++;
          }
        } catch (e) {
          console.log(`⚠️  ID ${file.id} 转换失败: ${e.message}`);
        }
      }
    }
    
    console.log(`\n✅ 修复完成！共修复 ${fixedCount} 条记录`);
    
  } catch (error) {
    console.error('❌ 修复失败:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// 运行修复
fixFilenameEncoding();

