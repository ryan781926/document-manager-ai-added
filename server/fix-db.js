const mysql = require('mysql2/promise');
const fs = require('fs');
require('dotenv').config();

async function fixDatabase() {
  let connection;
  
  try {
    // 连接到数据库
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'document_manager',
      multipleStatements: true
    });

    console.log('已连接到数据库');

    // 检查表是否存在
    const [tables] = await connection.query(
      "SHOW TABLES LIKE 'files'"
    );

    if (tables.length === 0) {
      console.log('files 表不存在，正在创建...');
      // 创建表
      await connection.query(`
        CREATE TABLE IF NOT EXISTS files (
          id INT AUTO_INCREMENT PRIMARY KEY,
          filename VARCHAR(255) NOT NULL COMMENT '存储的文件名',
          original_filename VARCHAR(255) NOT NULL COMMENT '原始文件名',
          profession ENUM('暖通', '电力', '测试', '网络') NOT NULL COMMENT '专业',
          description TEXT COMMENT '文件描述',
          file_size BIGINT NOT NULL COMMENT '文件大小（字节）',
          uploader VARCHAR(50) NOT NULL COMMENT '上传人',
          file_path VARCHAR(500) NOT NULL COMMENT '文件路径',
          upload_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间'
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log('✅ files 表创建成功');
    } else {
      console.log('files 表已存在，检查列结构...');
      
      // 检查列是否存在
      const [columns] = await connection.query(
        "SHOW COLUMNS FROM files LIKE 'profession'"
      );

      // 获取所有现有列
      const [allColumns] = await connection.query('SHOW COLUMNS FROM files');
      const existingColumns = allColumns.map(col => col.Field);
      console.log('现有列:', existingColumns.join(', '));

      // 定义所有必需的列及其配置
      const requiredColumns = {
        'id': { type: 'INT AUTO_INCREMENT PRIMARY KEY', position: 'FIRST' },
        'filename': { type: "VARCHAR(255) NOT NULL COMMENT '存储的文件名'", after: 'id' },
        'original_filename': { type: "VARCHAR(255) NOT NULL COMMENT '原始文件名'", after: 'filename' },
        'profession': { type: "ENUM('暖通', '电力', '测试', '网络') NOT NULL COMMENT '专业'", after: 'original_filename' },
        'description': { type: "TEXT COMMENT '文件描述'", after: 'profession' },
        'file_size': { type: "BIGINT NOT NULL COMMENT '文件大小（字节）'", after: 'description' },
        'uploader': { type: "VARCHAR(50) NOT NULL COMMENT '上传人'", after: 'file_size' },
        'file_path': { type: "VARCHAR(500) NOT NULL COMMENT '文件路径'", after: 'uploader' },
        'upload_time': { type: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间'", after: 'file_path' }
      };

      // 检查并添加缺失的列
      let hasChanges = false;
      for (const [colName, colConfig] of Object.entries(requiredColumns)) {
        if (colName === 'id') continue; // 跳过主键，它应该已存在
        
        if (!existingColumns.includes(colName)) {
          console.log(`添加缺失的列: ${colName}...`);
          const afterClause = colConfig.after && existingColumns.includes(colConfig.after) 
            ? `AFTER ${colConfig.after}` 
            : '';
          
          try {
            await connection.query(`
              ALTER TABLE files 
              ADD COLUMN ${colName} ${colConfig.type} ${afterClause}
            `);
            console.log(`✅ ${colName} 列添加成功`);
            hasChanges = true;
            // 更新现有列列表
            existingColumns.push(colName);
          } catch (error) {
            console.error(`❌ 添加 ${colName} 列失败:`, error.message);
          }
        } else {
          console.log(`✅ ${colName} 列已存在`);
        }
      }

      if (!hasChanges) {
        console.log('所有必需的列都已存在');
      }
    }

    // 检查 users 表
    const [userTables] = await connection.query(
      "SHOW TABLES LIKE 'users'"
    );

    if (userTables.length === 0) {
      console.log('users 表不存在，正在创建...');
      await connection.query(`
        CREATE TABLE IF NOT EXISTS users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(50) NOT NULL UNIQUE,
          password VARCHAR(255) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log('✅ users 表创建成功');
    }

    // 确保有默认管理员用户
    const [users] = await connection.query(
      "SELECT * FROM users WHERE username = 'admin'"
    );
    
    if (users.length === 0) {
      console.log('正在创建默认管理员用户...');
      await connection.query(
        "INSERT INTO users (username, password) VALUES ('admin', 'admin')"
      );
      console.log('✅ 默认管理员用户创建成功');
    }

    console.log('\n✅ 数据库修复完成！');
    console.log('现在可以重新启动服务器并尝试上传文件。');
    
  } catch (error) {
    console.error('❌ 数据库修复失败:', error.message);
    
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\n提示: 数据库用户名或密码错误，请检查 .env 文件中的配置');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error('\n提示: 数据库不存在，请先运行: npm run init-db');
    } else {
      console.error('\n错误详情:', error);
    }
    
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// 运行修复
fixDatabase();

