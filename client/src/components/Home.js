import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Home.css';

const Home = () => {
  const [stats, setStats] = useState({});
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // AI问答相关状态
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSources, setAiSources] = useState([]);
  const [aiConfigured, setAiConfigured] = useState(false);

  useEffect(() => {
    loadStats();
    loadFiles();
    checkAIConfig();
    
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

  // 检查AI配置
  const checkAIConfig = async () => {
    try {
      const response = await axios.get('/api/ai/config');
      if (response.data.success && response.data.configured) {
        setAiConfigured(true);
      }
    } catch (error) {
      console.error('检查AI配置失败:', error);
      setAiConfigured(false);
    }
  };

  // 处理AI问答
  const handleAIAsk = async (e) => {
    e.preventDefault();
    
    if (!aiQuestion.trim() || aiLoading) {
      return;
    }

    setAiLoading(true);
    setAiAnswer('');
    setAiSources([]);

    try {
      const response = await axios.post('/api/ai/ask', {
        question: aiQuestion
      }, {
        timeout: 200000 // 200秒超时
      });

      if (response.data.success) {
        setAiAnswer(response.data.answer);
        setAiSources(response.data.sources || []);
      } else {
        setAiAnswer('错误：' + (response.data.message || '未知错误'));
      }
    } catch (error) {
      console.error('AI问答失败:', error);
      if (error.code === 'ECONNABORTED') {
        setAiAnswer('错误：AI服务响应超时，请稍后重试。如果问题持续，请检查AI服务是否正常运行。');
      } else {
        setAiAnswer('错误：' + (error.response?.data?.message || error.message || 'AI服务错误'));
      }
    } finally {
      setAiLoading(false);
    }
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

      {/* AI智能问答 */}
      <div className="ai-search-container">
        <h2>AI智能问答</h2>
        {!aiConfigured && (
          <div className="ai-warning">
            <p>⚠️ AI功能未配置，请在服务器端的 .env 文件中设置：</p>
            <code>AI_API_BASE_URL=http://localhost:11434</code><br/>
            <code>AI_MODEL=qwen2.5:7b</code>
          </div>
        )}
        <form onSubmit={handleAIAsk} className="ai-search-form">
          <div className="ai-input-group">
            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="输入问题，AI将基于已上传的文件内容回答..."
              className="ai-input"
              disabled={!aiConfigured || aiLoading}
            />
            <button
              type="submit"
              disabled={!aiConfigured || aiLoading || !aiQuestion.trim()}
              className="ai-submit-button"
            >
              {aiLoading ? '思考中...' : '提问'}
            </button>
          </div>
        </form>

        {aiAnswer && (
          <div className="ai-answer-container">
            <div className="ai-answer">
              <h3>回答：</h3>
              <div className="ai-answer-text">{aiAnswer}</div>
            </div>
            {aiSources.length > 0 && (
              <div className="ai-sources">
                <h4>参考文档：</h4>
                <ul>
                  {aiSources.map((source, index) => (
                    <li key={index}>
                      <div className="source-item">
                        <div className="source-header">
                          <span className="source-number">文档{source.docNumber || (index + 1)}：</span>
                          <span className="source-name">{source.filename}</span>
                          <span className="source-profession">({source.profession})</span>
                        </div>
                        {source.content && (
                          <details className="source-content">
                            <summary>查看引用段落</summary>
                            <div className="source-text">{source.content}</div>
                          </details>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;

