import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import './MainLayout.css';

const MainLayout = ({ children, user, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');

  const professions = [
    { name: '主页', path: '/' },
    { name: '暖通', path: '/profession/暖通' },
    { name: '电力', path: '/profession/电力' },
    { name: '测试', path: '/profession/测试' },
    { name: '网络', path: '/profession/网络' }
  ];

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      // 将搜索查询保存到 sessionStorage，供子组件使用
      sessionStorage.setItem('searchQuery', searchQuery.trim());
      // 如果不在主页，导航到主页并触发搜索
      if (location.pathname !== '/') {
        navigate('/');
      } else {
        // 如果已在主页，触发页面刷新以执行搜索
        window.dispatchEvent(new Event('search'));
      }
    }
  };

  return (
    <div className="main-layout">
      <div className="sidebar">
        <div className="sidebar-header">
          <h2>文件管理系统</h2>
          <div className="user-info">
            <span>用户: {user?.username || 'admin'}</span>
            <button onClick={onLogout} className="logout-btn">退出</button>
          </div>
        </div>
        <nav className="sidebar-nav">
          {professions.map((profession) => (
            <button
              key={profession.name}
              className={`nav-item ${location.pathname === profession.path ? 'active' : ''}`}
              onClick={() => {
                navigate(profession.path);
                setSearchQuery('');
                sessionStorage.removeItem('searchQuery');
              }}
            >
              {profession.name}
            </button>
          ))}
        </nav>
      </div>
      <div className="main-content">
        <div className="top-bar">
          <form onSubmit={handleSearch} className="search-form">
            <input
              type="text"
              placeholder="搜索文件名..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            <button type="submit" className="search-button">搜索</button>
          </form>
        </div>
        <div className="content-area">
          {children}
        </div>
      </div>
    </div>
  );
};

export default MainLayout;

