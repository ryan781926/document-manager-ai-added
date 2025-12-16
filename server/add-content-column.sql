-- 为files表添加file_content字段用于存储文件内容
ALTER TABLE files 
ADD COLUMN file_content LONGTEXT COMMENT '文件内容（用于全文搜索）' 
AFTER file_path;

