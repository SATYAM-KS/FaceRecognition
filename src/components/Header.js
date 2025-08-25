import React from 'react';
import './Header.css';

const Header = ({ onLogout }) => {
  return (
    <header className="header">
      <div className="header-content">
        <div className="header-left">
          <h1 className="header-title">
            RedZone Admin Panel
          </h1>
          <p className="header-subtitle">
            Advanced Face Recognition & GPS Monitoring System
          </p>
        </div>
        <div className="header-right">
          <button className="logout-btn" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
