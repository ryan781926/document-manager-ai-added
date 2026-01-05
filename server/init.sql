-- 创建数据库
CREATE DATABASE IF NOT EXISTS document_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 使用数据库
USE document_manager;

-- 创建用户表
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 创建文件表
CREATE TABLE IF NOT EXISTS files (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL COMMENT '存储的文件名',
  original_filename VARCHAR(255) NOT NULL COMMENT '原始文件名',
  profession ENUM('暖通', '电力', '测试', '网络') NOT NULL COMMENT '专业',
  description TEXT COMMENT '文件描述',
  file_size BIGINT NOT NULL COMMENT '文件大小（字节）',
  uploader VARCHAR(50) NOT NULL COMMENT '上传人',
  file_path VARCHAR(500) NOT NULL COMMENT '文件路径',
  file_content LONGTEXT COMMENT '文件内容（用于全文搜索）',
  upload_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 插入默认管理员用户
INSERT INTO users (username, password) VALUES ('admin', 'admin')
ON DUPLICATE KEY UPDATE username='admin';

