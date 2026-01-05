import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import './ProfessionPage.css';

const ProfessionPage = () => {
  const { name } = useParams();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadFiles();
    
    // 监听搜索事件
    const handleSearch = () => {
      const query = sessionStorage.getItem('searchQuery');
      if (query) {
        setSearchQuery(query);
        loadFiles(query);
      } else {
        setSearchQuery('');
        loadFiles('');
      }
    };

    window.addEventListener('search', handleSearch);
    
    // 检查是否有保存的搜索查询
    const savedQuery = sessionStorage.getItem('searchQuery');
    if (savedQuery) {
      setSearchQuery(savedQuery);
      loadFiles(savedQuery);
    }

    return () => {
      window.removeEventListener('search', handleSearch);
    };
  }, [name]);

  const loadFiles = async (search = '') => {
    try {
      const params = { profession: name };
      if (search) {
        params.search = search;
      }
      const response = await axios.get('/api/files/list', { params });
      if (response.data.success) {
        setFiles(response.data.data);
      }
    } catch (error) {
      console.error('加载文件列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    setUploadFile(e.target.files[0]);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('请选择文件');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('profession', name);
    formData.append('description', description);
    formData.append('uploader', localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')).username : 'admin');

    try {
      const response = await axios.post('/api/files/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data.success) {
        alert('上传成功');
        setUploadFile(null);
        setDescription('');
        setShowUpload(false);
        loadFiles(searchQuery);
      } else {
        alert(response.data.message || '上传失败');
      }
    } catch (error) {
      console.error('上传失败:', error);
      alert(error.response?.data?.message || '上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('确定要删除这个文件吗？')) {
      return;
    }

    try {
      const response = await axios.delete(`/api/files/${id}`);
      if (response.data.success) {
        alert('删除成功');
        loadFiles(searchQuery);
      } else {
        alert(response.data.message || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  const handleDownload = async (id) => {
    try {
      // 先获取文件信息以获取原始文件名
      const fileInfo = files.find(f => f.id === id);
      let filename = fileInfo ? fileInfo.original_filename : 'download';
      
      // 使用 axios 下载文件，支持中文文件名
      const response = await axios.get(`/api/files/download/${id}`, {
        responseType: 'blob'
      });
      
      // 尝试从响应头获取文件名（优先使用）
      const contentDisposition = response.headers['content-disposition'];
      if (contentDisposition) {
        // 优先使用 UTF-8 编码的文件名（RFC 5987）
        const utf8Match = contentDisposition.match(/filename\*=UTF-8''(.+?)(?:;|$)/);
        if (utf8Match) {
          try {
            filename = decodeURIComponent(utf8Match[1]);
          } catch (e) {
            // 如果解码失败，使用备选方案
            const fallbackMatch = contentDisposition.match(/filename="(.+?)"/);
            if (fallbackMatch) {
              filename = fallbackMatch[1];
            }
          }
        } else {
          // 如果没有 UTF-8 编码，尝试普通 filename
          const fallbackMatch = contentDisposition.match(/filename="(.+?)"/);
          if (fallbackMatch) {
            filename = fallbackMatch[1];
          }
        }
      }
      
      // 创建 blob URL 并触发下载
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('下载失败:', error);
      alert('下载失败，请重试');
    }
  };

  const handlePreview = async (id) => {
    try {
      const response = await axios.get(`/api/files/preview/${id}`);
      if (response.data.success) {
        const file = response.data.data;
        const previewType = file.previewType;
        
        if (previewType === 'pdf') {
          // PDF预览：在新窗口中使用PDF.js，通过文件ID访问
          const fileUrl = `http://localhost:5000${file.url}`;
          window.open(`/pdf-viewer.html?file=${encodeURIComponent(fileUrl)}`, '_blank');
        } else if (previewType === 'html') {
          // DOCX预览：显示HTML内容
          showHtmlPreview(file);
        } else if (previewType === 'text') {
          // TXT预览：显示文本内容
          showTextPreview(file);
        } else {
          // 其他类型：直接下载
          handleDownload(id);
        }
      }
    } catch (error) {
      console.error('预览失败:', error);
      alert('预览失败');
    }
  };

  const showHtmlPreview = (file) => {
    const newWindow = window.open('', '_blank');
    newWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <title>${file.original_filename}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; max-width: 1200px; margin: 0 auto; }
            h1 { color: #333; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
          </style>
        </head>
        <body>
          <h1>${file.original_filename}</h1>
          <div>${file.htmlContent}</div>
        </body>
      </html>
    `);
    newWindow.document.close();
  };

  const showTextPreview = (file) => {
    const newWindow = window.open('', '_blank');
    newWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <title>${file.original_filename}</title>
          <style>
            body { font-family: 'Courier New', monospace; padding: 20px; max-width: 1200px; margin: 0 auto; white-space: pre-wrap; }
            h1 { color: #333; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
          </style>
        </head>
        <body>
          <h1>${file.original_filename}</h1>
          <pre>${file.textContent}</pre>
        </body>
      </html>
    `);
    newWindow.document.close();
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN');
  };

  if (loading) {
    return <div className="loading">加载中...</div>;
  }

  return (
    <div className="profession-page">
      <div className="page-header">
        <h1>{name}专业文件管理</h1>
        <button 
          className="upload-button"
          onClick={() => setShowUpload(!showUpload)}
        >
          {showUpload ? '取消上传' : '上传文件'}
        </button>
      </div>

      {showUpload && (
        <div className="upload-form-container">
          <form onSubmit={handleUpload} className="upload-form">
            <div className="form-group">
              <label>选择文件</label>
              <input
                type="file"
                onChange={handleFileChange}
                required
              />
            </div>
            <div className="form-group">
              <label>文件描述</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="请输入文件描述（可选）"
                rows="3"
              />
            </div>
            <button type="submit" disabled={uploading} className="submit-button">
              {uploading ? '上传中...' : '上传'}
            </button>
          </form>
        </div>
      )}

      {searchQuery && (
        <div className="search-results">
          <h2>搜索结果: "{searchQuery}"</h2>
          <p>找到 {files.length} 个文件</p>
        </div>
      )}

      {files.length > 0 ? (
        <div className="files-table-container">
          <table className="files-table">
            <thead>
              <tr>
                <th>文件名</th>
                <th>描述</th>
                <th>大小</th>
                <th>上传时间</th>
                <th>上传人</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.id}>
                  <td>{file.original_filename}</td>
                  <td>{file.description || '-'}</td>
                  <td>{formatFileSize(file.file_size)}</td>
                  <td>{formatDate(file.upload_time)}</td>
                  <td>{file.uploader}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        onClick={() => handlePreview(file.id)}
                        className="btn-preview"
                      >
                        预览
                      </button>
                      <button
                        onClick={() => handleDownload(file.id)}
                        className="btn-download"
                      >
                        下载
                      </button>
                      <button
                        onClick={() => handleDelete(file.id)}
                        className="btn-delete"
                      >
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <p>暂无文件，点击"上传文件"按钮开始上传</p>
        </div>
      )}
    </div>
  );
};

export default ProfessionPage;

