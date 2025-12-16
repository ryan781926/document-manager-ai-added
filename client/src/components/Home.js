import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Home.css';

const Home = () => {
  const [stats, setStats] = useState({});
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadStats();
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
  }, []);

  const loadStats = async () => {
    try {
      const response = await axios.get('/api/files/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('加载统计信息失败:', error);
    }
  };

  const loadFiles = async (search = '') => {
    try {
      const params = search ? { search } : {};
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
    <div className="home">
      <h1>主页</h1>
      <div className="stats-container">
        <h2>各专业文件统计</h2>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">暖通</div>
            <div className="stat-value">{stats['暖通'] || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">电力</div>
            <div className="stat-value">{stats['电力'] || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">测试</div>
            <div className="stat-value">{stats['测试'] || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">网络</div>
            <div className="stat-value">{stats['网络'] || 0}</div>
          </div>
        </div>
      </div>

      {searchQuery && (
        <div className="search-results">
          <h2>搜索结果: "{searchQuery}"</h2>
          <p>找到 {files.length} 个文件</p>
        </div>
      )}

      {files.length > 0 && (
        <div className="files-section">
          <h2>{searchQuery ? '搜索结果' : '最近上传的文件'}</h2>
          <div className="files-table">
            <table>
              <thead>
                <tr>
                  <th>文件名</th>
                  <th>专业</th>
                  <th>描述</th>
                  <th>大小</th>
                  <th>上传时间</th>
                  <th>上传人</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => (
                  <tr key={file.id}>
                    <td>{file.original_filename}</td>
                    <td>{file.profession}</td>
                    <td>{file.description || '-'}</td>
                    <td>{formatFileSize(file.file_size)}</td>
                    <td>{formatDate(file.upload_time)}</td>
                    <td>{file.uploader}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!searchQuery && files.length === 0 && (
        <div className="empty-state">
          <p>暂无文件，请前往各专业页面上传文件</p>
        </div>
      )}
    </div>
  );
};

export default Home;

