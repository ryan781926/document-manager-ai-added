const mysql = require('mysql2/promise');
require('dotenv').config();

async function clearOldData() {
  let connection;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager',
      charset: 'utf8mb4'
    });

    console.log('已连接到数据库\n');

    // 查看当前文件记录
    const [files] = await connection.query('SELECT * FROM files');
    
    console.log(`当前数据库中有 ${files.length} 条文件记录\n`);
    
    if (files.length > 0) {
      console.log('文件列表:');
      console.log('----------------------------------------');
      files.forEach((file, index) => {
        console.log(`${index + 1}. ID: ${file.id}, 文件名: ${file.original_filename || file.original_name || 'N/A'}, 专业: ${file.profession || 'N/A'}`);
      });
      console.log('----------------------------------------\n');
      
      // 询问是否清除（这里直接清除，因为用户明确要求）
      console.log('正在清除所有旧文件记录...');
      
      // 删除数据库记录
      await connection.query('DELETE FROM files');
      console.log('✅ 已清除所有文件记录');
      
      // 可选：也清除物理文件（如果存在）
      const fs = require('fs');
      const path = require('path');
      const uploadDir = path.join(__dirname, 'uploads');
      
      if (fs.existsSync(uploadDir)) {
        const filesInDir = fs.readdirSync(uploadDir);
        if (filesInDir.length > 0) {
          console.log(`\n发现 ${filesInDir.length} 个物理文件，正在删除...`);
          filesInDir.forEach(file => {
            try {
              fs.unlinkSync(path.join(uploadDir, file));
            } catch (err) {
              console.log(`⚠️  无法删除文件: ${file}`);
            }
          });
          console.log('✅ 已清除所有物理文件');
        }
      }
      
      console.log('\n✅ 清理完成！');
    } else {
      console.log('数据库中没有文件记录，无需清理。');
    }
    
  } catch (error) {
    console.error('❌ 清理失败:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// 运行清理
clearOldData();

