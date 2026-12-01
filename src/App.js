import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Amplify } from 'aws-amplify';
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';

import outputs from './amplify_outputs.json';
import './App.css';

import {
  batchDeleteOrders,
  clearBackgroundImage,
  createOrder,
  deleteOrder,
  fetchAllOrders,
  fetchUserSetting,
  saveUserSetting,
  updateOrder,
  uploadBackgroundImage,
} from './services/orderService';

import OrdersView from './components/OrdersView';
import CalendarView from './components/CalendarView';
import AnalyticsView from './components/AnalyticsView';
import SettingsView from './components/SettingsView';
import OrderModal from './components/OrderModal';

Amplify.configure(outputs);

const NAV_ITEMS = [
  { id: 'orders', label: '订单列表', icon: '📋' },
  { id: 'calendar', label: '订单日历', icon: '📅' },
  { id: 'analytics', label: '收入分析', icon: '📊' },
  { id: 'settings', label: '设置与迁移', icon: '⚙️' },
];

function DashboardShell({ signOut, user }) {
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // 弹窗状态
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);

  // 外观设置状态
  const [settingRecord, setSettingRecord] = useState(null);
  const [bgImageUrl, setBgImageUrl] = useState('');
  const [bgOpacity, setBgOpacity] = useState(0.15);
  const opacityTimerRef = useRef(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [ordersData, settingData] = await Promise.all([
        fetchAllOrders(),
        fetchUserSetting(),
      ]);
      setOrders(ordersData);
      if (settingData.record) {
        setSettingRecord(settingData.record);
        setBgOpacity(settingData.record.bgOpacity ?? 0.15);
        setBgImageUrl(settingData.bgImageUrl || '');
      }
    } catch (err) {
      console.error('初始化加载云端数据失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      if (opacityTimerRef.current) clearTimeout(opacityTimerRef.current);
    };
  }, [loadData]);

  // 订单操作回调
  const handleSaveOrder = async (formData) => {
    if (editingOrder) {
      const updated = await updateOrder(editingOrder.id, formData);
      setOrders((prev) =>
        prev.map((item) => (item.id === editingOrder.id ? updated : item))
      );
    } else {
      const created = await createOrder(formData);
      setOrders((prev) => [created, ...prev]);
    }
  };

  const handleQuickUpdate = async (id, fields) => {
    // 乐观更新 UI，提升交互响应速度
    const prevSnapshot = orders;
    setOrders((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...fields } : item))
    );
    try {
      const updated = await updateOrder(id, fields);
      setOrders((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
    } catch (err) {
      setOrders(prevSnapshot);
      alert(`更新失败：${err.message}`);
    }
  };

  const handleDeleteOrder = async (id) => {
    await deleteOrder(id);
    setOrders((prev) => prev.filter((item) => item.id !== id));
  };

  const handleBatchDelete = async (ids) => {
    await batchDeleteOrders(ids);
    const idSet = new Set(ids);
    setOrders((prev) => prev.filter((item) => !idSet.has(item.id)));
  };

  // 背景与设置回调
  const handleUploadBg = async (file) => {
    const { path, url } = await uploadBackgroundImage(
      file,
      settingRecord?.bgImagePath
    );
    const saved = await saveUserSetting(settingRecord?.id, {
      bgImagePath: path,
      bgOpacity,
    });
    setSettingRecord(saved);
    setBgImageUrl(url);
  };

  const handleClearBg = async () => {
    await clearBackgroundImage(settingRecord?.bgImagePath);
    const saved = await saveUserSetting(settingRecord?.id, {
      bgImagePath: null,
      bgOpacity,
    });
    setSettingRecord(saved);
    setBgImageUrl('');
  };

  const handleChangeOpacity = (nextVal) => {
    setBgOpacity(nextVal);
    if (opacityTimerRef.current) clearTimeout(opacityTimerRef.current);
    // 防抖保存，避免拖动滑块频繁写库
    opacityTimerRef.current = setTimeout(async () => {
      try {
        const saved = await saveUserSetting(settingRecord?.id, {
          bgImagePath: settingRecord?.bgImagePath || null,
          bgOpacity: nextVal,
        });
        setSettingRecord(saved);
      } catch (err) {
        console.error('保存透明度失败:', err);
      }
    }, 500);
  };

  const currentTitle =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label || '订单列表';

  return (
    <div className="app-shell">
      {/* 动态 S3 自定义背景层 */}
      {bgImageUrl && (
        <div
          className="custom-bg-layer"
          style={{
            backgroundImage: `url(${bgImageUrl})`,
            opacity: bgOpacity,
          }}
        />
      )}

      {/* 左侧导航栏 */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img
            src="/assets/头像_耀骑士临光.png"
            alt="07妙妙屋"
            className="brand-avatar"
          />
          <div>
            <div className="brand-name">07妙妙屋</div>
            <div className="brand-sub">订单管理系统</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge" title={user?.signInDetails?.loginId}>
            👤 {user?.signInDetails?.loginId || user?.username}
          </div>
          <button type="button" className="btn-logout" onClick={signOut}>
            退出登录
          </button>
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="main-area">
        <header className="top-header">
          <h1 className="page-title">{currentTitle}</h1>
          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={loadData}
              disabled={loading}
            >
              {loading ? '同步中...' : '↻ 刷新云端'}
            </button>
          </div>
        </header>

        {activeTab === 'orders' && (
          <OrdersView
            orders={orders}
            loading={loading}
            onAddClick={() => {
              setEditingOrder(null);
              setModalOpen(true);
            }}
            onEditClick={(order) => {
              setEditingOrder(order);
              setModalOpen(true);
            }}
            onQuickUpdate={handleQuickUpdate}
            onDeleteOrder={handleDeleteOrder}
            onBatchDelete={handleBatchDelete}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            orders={orders}
            onEditClick={(order) => {
              setEditingOrder(order);
              setModalOpen(true);
            }}
          />
        )}

        {activeTab === 'analytics' && <AnalyticsView orders={orders} />}

        {activeTab === 'settings' && (
          <SettingsView
            orders={orders}
            bgOpacity={bgOpacity}
            hasBgImage={Boolean(bgImageUrl)}
            onUploadBg={handleUploadBg}
            onClearBg={handleClearBg}
            onChangeOpacity={handleChangeOpacity}
            onOrdersImported={loadData}
          />
        )}
      </main>

      {/* 新增/编辑通用弹窗 */}
      <OrderModal
        isOpen={modalOpen}
        editingOrder={editingOrder}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveOrder}
      />
    </div>
  );
}

export default function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => <DashboardShell signOut={signOut} user={user} />}
    </Authenticator>
  );
}
