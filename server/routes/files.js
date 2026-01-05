const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');
const db = require('../config/db');
const { extractTextFromFile } = require('../utils/fileExtractor');

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 配置 multer - 支持中文文件名
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // 保留原始文件名（支持中文），添加时间戳避免重名
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const nameWithoutExt = path.basename(file.originalname, ext);
    // 使用原始文件名（支持中文）+ 时间戳 + 扩展名
    const filename = `${nameWithoutExt}_${uniqueSuffix}${ext}`;
    cb(null, filename);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB
});

// 专业列表
const PROFESSIONS = ['暖通', '电力', '测试', '网络'];

// 获取文件列表
router.get('/list', async (req, res) => {
  try {
    const { profession, search } = req.query;
    
    let sql = 'SELECT * FROM files WHERE 1=1';
    const params = [];

    if (profession) {
      sql += ' AND profession = ?';
      params.push(profession);
    }

    if (search) {
      // 同时搜索原始文件名、存储文件名和文件内容（全文搜索）
      sql += ' AND (original_filename LIKE ? OR filename LIKE ? OR file_content LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY upload_time DESC';

    const [files] = await db.query(sql, params);
    
    // 修复中文文件名编码问题：如果文件名是 Latin1 编码的 UTF-8，需要转换
    const fixedFiles = files.map(file => {
      if (file.original_filename) {
        // 尝试检测并修复编码问题
        // 如果文件名包含乱码字符（Latin1 误读的 UTF-8），进行转换
        try {
          // 先尝试直接使用，如果已经是正确的 UTF-8，不会出错
          Buffer.from(file.original_filename, 'utf8');
          // 如果文件名看起来像是 Latin1 误读的 UTF-8，进行转换
          if (/[^\x00-\x7F]/.test(file.original_filename) && 
              /[\x80-\xFF]/.test(file.original_filename)) {
            // 尝试从 Latin1 转换回 UTF-8
            const fixed = Buffer.from(file.original_filename, 'latin1').toString('utf8');
            // 检查转换后的结果是否包含中文字符
            if (/[\u4e00-\u9fa5]/.test(fixed)) {
              file.original_filename = fixed;
            }
          }
        } catch (e) {
          // 如果出错，尝试从 Latin1 转换
          try {
            const fixed = Buffer.from(file.original_filename, 'latin1').toString('utf8');
            if (/[\u4e00-\u9fa5]/.test(fixed)) {
              file.original_filename = fixed;
            }
          } catch (e2) {
            // 转换失败，保持原样
          }
        }
      }
      return file;
    });
    
    res.json({
      success: true,
      data: fixedFiles
    });
  } catch (error) {
    console.error('获取文件列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 获取各专业文件总数
router.get('/stats', async (req, res) => {
  try {
    const stats = {};
    
    for (const profession of PROFESSIONS) {
      const [result] = await db.query(
        'SELECT COUNT(*) as count FROM files WHERE profession = ?',
        [profession]
      );
      stats[profession] = result[0].count;
    }

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('获取统计信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 上传文件
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择文件'
      });
    }

    const { profession, description, uploader } = req.body;

    if (!profession || !PROFESSIONS.includes(profession)) {
      return res.status(400).json({
        success: false,
        message: '请选择有效的专业'
      });
    }

    // 处理中文文件名 - 确保正确编码
    let originalFilename = req.file.originalname;
    
    // 提取文件内容用于全文搜索
    let fileContent = '';
    try {
      fileContent = await extractTextFromFile(req.file.path);
      // 限制内容长度，避免数据库字段过大
      if (fileContent.length > 50000) {
        fileContent = fileContent.substring(0, 50000);
      }
    } catch (error) {
      console.error('提取文件内容失败:', error.message);
    }
    
    const [result] = await db.query(
      `INSERT INTO files (filename, original_filename, profession, description, file_size, uploader, file_path, file_content)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.file.filename,
        originalFilename,
        profession,
        description || '',
        req.file.size,
        uploader || 'admin',
        req.file.path,
        fileContent
      ]
    );

    res.json({
      success: true,
      message: '上传成功',
      data: {
        id: result.insertId,
        filename: req.file.originalname,
        profession,
        description: description || ''
      }
    });
  } catch (error) {
    console.error('上传文件错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 删除文件
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // 获取文件信息
    const [files] = await db.query('SELECT * FROM files WHERE id = ?', [id]);
    
    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        message: '文件不存在'
      });
    }

    const file = files[0];

    // 删除数据库记录
    await db.query('DELETE FROM files WHERE id = ?', [id]);

    // 删除物理文件
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除文件错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 下载文件
router.get('/download/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const [files] = await db.query('SELECT * FROM files WHERE id = ?', [id]);
    
    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        message: '文件不存在'
      });
    }

    let file = files[0];

    // 修复中文文件名编码问题
    if (file.original_filename) {
      try {
        // 尝试检测并修复 Latin1 误读的 UTF-8
        const fixed = Buffer.from(file.original_filename, 'latin1').toString('utf8');
        if (/[\u4e00-\u9fa5]/.test(fixed)) {
          file.original_filename = fixed;
        }
      } catch (e) {
        // 转换失败，保持原样
      }
    }

    if (!fs.existsSync(file.file_path)) {
      return res.status(404).json({
        success: false,
        message: '文件不存在'
      });
    }

    // 处理中文文件名下载 - 使用 RFC 5987 标准
    // 同时提供 filename 和 filename* 以兼容不同浏览器
    const originalFilename = file.original_filename || 'download';
    const encodedFilename = encodeURIComponent(originalFilename);
    const safeFilename = Buffer.from(originalFilename, 'utf8').toString('latin1');
    
    // 设置 Content-Disposition 头
    res.setHeader('Content-Disposition', 
      `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`
    );
    
    // 设置正确的 Content-Type
    const mimeType = mime.lookup(file.file_path) || 'application/octet-stream';
    res.setHeader('Content-Type', mimeType);
    
    // 使用 sendFile 而不是 download，以便更好地控制响应头
    res.sendFile(path.resolve(file.file_path), (err) => {
      if (err) {
        console.error('下载文件错误:', err);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: '下载失败'
          });
        }
      }
    });
  } catch (error) {
    console.error('下载文件错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 预览文件（返回文件信息，前端通过 URL 访问）
router.get('/preview/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const [files] = await db.query('SELECT * FROM files WHERE id = ?', [id]);
    
    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        message: '文件不存在'
      });
    }

    let file = files[0];
    
    // 修复中文文件名编码问题
    if (file.original_filename) {
      try {
        const fixed = Buffer.from(file.original_filename, 'latin1').toString('utf8');
        if (/[\u4e00-\u9fa5]/.test(fixed)) {
          file.original_filename = fixed;
        }
      } catch (e) {
        // 转换失败，保持原样
      }
    }
    
    const ext = path.extname(file.original_filename || file.filename).toLowerCase();
    const filePath = file.file_path;
    
    // 根据文件类型返回不同的预览方式
    if (ext === '.pdf') {
      // PDF文件：返回文件ID，前端使用PDF.js通过ID访问
      const fileUrl = `/api/files/file/${file.id}`;
      res.json({
        success: true,
        data: {
          ...file,
          url: fileUrl,
          previewType: 'pdf'
        }
      });
    } else if (ext === '.docx' || ext === '.doc') {
      // DOCX文件：转换为HTML预览
      try {
        const mammoth = require('mammoth');
        const result = await mammoth.convertToHtml({ path: filePath });
        res.json({
          success: true,
          data: {
            ...file,
            htmlContent: result.value,
            previewType: 'html'
          }
        });
      } catch (error) {
        console.error('DOCX转换失败:', error);
        // 转换失败，返回文件URL
        const fileUrl = `/uploads/${file.filename}`;
        res.json({
          success: true,
          data: {
            ...file,
            url: fileUrl,
            previewType: 'download'
          }
        });
      }
    } else if (ext === '.txt') {
      // TXT文件：直接返回文本内容
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        res.json({
          success: true,
          data: {
            ...file,
            textContent: content,
            previewType: 'text'
          }
        });
      } catch (error) {
        console.error('TXT读取失败:', error);
        const fileUrl = `/uploads/${file.filename}`;
        res.json({
          success: true,
          data: {
            ...file,
            url: fileUrl,
            previewType: 'download'
          }
        });
      }
    } else {
      // 其他文件类型：返回下载URL
      const fileUrl = `/uploads/${file.filename}`;
      res.json({
        success: true,
        data: {
          ...file,
          url: fileUrl,
          previewType: 'download'
        }
      });
    }
  } catch (error) {
    console.error('预览文件错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 直接通过文件ID访问文件（用于PDF预览等）
router.get('/file/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [files] = await db.query('SELECT * FROM files WHERE id = ?', [id]);
    
    if (files.length === 0) {
      return res.status(404).json({ success: false, message: '文件不存在' });
    }
    
    const file = files[0];
    
    if (!fs.existsSync(file.file_path)) {
      return res.status(404).json({ success: false, message: '文件不存在' });
    }

    const originalFilename = file.original_filename || 'file';
    const mimeType = mime.lookup(file.file_path) || 'application/octet-stream';

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(originalFilename)}"`);
    res.sendFile(path.resolve(file.file_path));
  } catch (error) {
    console.error('直接访问文件错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

module.exports = router;

