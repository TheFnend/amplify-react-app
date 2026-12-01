import React, { useState, useMemo } from 'react';
import {
  CAKE_BOX_OPTIONS,
  CONTACT_PLATFORMS,
  ORDER_STATUSES,
  computeOrderStats,
  getDaysLeft,
  getOrderUrgencyType,
} from '../utils/orderUtils';

const PLATFORM_ICON_MAP = {
  QQ: '/assets/qq.svg',
  微信: '/assets/wechat.svg',
  闲鱼: '/assets/xianyu.svg',
};

/**
 * 订单列表主视图（对应原 dashboard_index.html 核心功能）
 */
export default function OrdersView({
  orders,
  loading,
  onAddClick,
  onEditClick,
  onQuickUpdate,
  onDeleteOrder,
  onBatchDelete,
}) {
  const [searchText, setSearchText] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const [sortBy, setSortBy] = useState('neededDate');
  const [sortDir, setSortDir] = useState('asc');
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [updatingId, setUpdatingId] = useState(null);

  const stats = useMemo(() => computeOrderStats(orders), [orders]);

  // 过滤与排序订单
  const filteredOrders = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (!showCompleted && ['已完成', '已发货', '已取消'].includes(o.status)) {
        return false;
      }
      if (platformFilter && o.contact !== platformFilter) return false;
      if (statusFilter && o.status !== statusFilter) return false;
      if (
        kw &&
        !(o.cn || '').toLowerCase().includes(kw) &&
        !(o.character || '').toLowerCase().includes(kw)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'finalAmount') {
        cmp = Number(a.finalAmount || 0) - Number(b.finalAmount || 0);
      } else if (sortBy === 'orderDate') {
        cmp = (a.orderDate || '').localeCompare(b.orderDate || '');
      } else {
        cmp = (a.neededDate || '').localeCompare(b.neededDate || '');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [orders, searchText, platformFilter, statusFilter, showCompleted, sortBy, sortDir]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredOrders.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredOrders.map((o) => o.id));
    }
  };

  const handleFieldChange = async (id, field, value) => {
    setUpdatingId(id);
    try {
      await onQuickUpdate(id, { [field]: value });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`确定要批量删除选中的 ${selectedIds.length} 条订单吗？此操作不可撤销。`)) {
      return;
    }
    await onBatchDelete(selectedIds);
    setSelectedIds([]);
    setBatchMode(false);
  };

  return (
    <div className="view-container">
      {/* 1. 统计概览卡片 */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">总订单数</div>
          <div className="stat-value">{stats.totalOrders}</div>
          <div className="stat-sub">进行中 {stats.activeCount} 单</div>
        </div>
        <div className="stat-card stat-danger">
          <div className="stat-label">已逾期订单</div>
          <div className="stat-value">{stats.expiredCount}</div>
          <div className="stat-sub">需优先赶工</div>
        </div>
        <div className="stat-card stat-warning">
          <div className="stat-label">7天内加急</div>
          <div className="stat-value">{stats.veryUrgentCount + stats.urgentCount}</div>
          <div className="stat-sub">3天内 {stats.veryUrgentCount} 单</div>
        </div>
        <div className="stat-card stat-success">
          <div className="stat-label">已完成 / 已发货</div>
          <div className="stat-value">{stats.completedCount}</div>
          <div className="stat-sub">累计 ¥{stats.totalRevenue.toFixed(0)}</div>
        </div>
        <div className="stat-card stat-primary">
          <div className="stat-label">待收尾款总计</div>
          <div className="stat-value">¥{stats.pendingRevenue.toFixed(0)}</div>
          <div className="stat-sub">活跃订单尾款</div>
        </div>
      </div>

      {/* 2. 图例说明 */}
      <div className="legend-bar">
        <span className="legend-title">状态色阶图例：</span>
        <span className="legend-badge row-expired">已逾期</span>
        <span className="legend-badge row-very-urgent">3天内加急</span>
        <span className="legend-badge row-urgent">7天内提醒</span>
        <span className="legend-badge row-completed">已完成</span>
        <span className="legend-badge row-shipped">已发货</span>
      </div>

      {/* 3. 工具栏 */}
      <div className="panel toolbar-panel">
        <div className="toolbar-left">
          <input
            type="text"
            className="search-input"
            placeholder="搜索 Coser 姓名或角色..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />

          <select
            className="filter-select"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
          >
            <option value="">全部平台</option>
            {CONTACT_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">全部状态</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={`${sortBy}-${sortDir}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split('-');
              setSortBy(field);
              setSortDir(dir);
            }}
          >
            <option value="neededDate-asc">按交期升序 (最急优先)</option>
            <option value="neededDate-desc">按交期降序</option>
            <option value="orderDate-desc">按下单时间最新</option>
            <option value="orderDate-asc">按下单时间最早</option>
            <option value="finalAmount-desc">按尾款金额从高到低</option>
          </select>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
            />
            <span>显示已完成/发货/取消</span>
          </label>
        </div>

        <div className="toolbar-right">
          {batchMode ? (
            <>
              <button
                type="button"
                className="btn-danger"
                disabled={selectedIds.length === 0}
                onClick={handleConfirmBatchDelete}
              >
                确认删除 ({selectedIds.length})
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setBatchMode(false);
                  setSelectedIds([]);
                }}
              >
                取消批量
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setBatchMode(true)}
            >
              批量删除
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onAddClick}>
            + 添加订单
          </button>
        </div>
      </div>

      {/* 4. 订单表格 */}
      <div className="panel table-panel">
        {loading ? (
          <div className="empty-box">正在从 AWS 云端加载订单数据...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="empty-box">
            当前筛选条件下暂无订单记录，点击右上角「+ 添加订单」或去「系统设置」导入旧版备份。
          </div>
        ) : (
          <div className="table-scroll">
            <table className="order-table">
              <thead>
                <tr>
                  {batchMode && (
                    <th style={{ width: '40px' }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredOrders.length > 0 &&
                          selectedIds.length === filteredOrders.length
                        }
                        onChange={toggleSelectAll}
                      />
                    </th>
                  )}
                  <th>CN</th>
                  <th>角色名称</th>
                  <th>联系平台</th>
                  <th>需要时间</th>
                  <th>下单时间</th>
                  <th>定金</th>
                  <th>尾款金额</th>
                  <th>包邮</th>
                  <th>毛坯</th>
                  <th>蛋糕盒</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const urgency = getOrderUrgencyType(order);
                  const daysLeft = getDaysLeft(order.neededDate);
                  const isActive = !['已完成', '已发货', '已取消'].includes(order.status);

                  return (
                    <tr
                      key={order.id}
                      className={`row-${urgency} ${updatingId === order.id ? 'row-updating' : ''}`}
                    >
                      {batchMode && (
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(order.id)}
                            onChange={() => toggleSelect(order.id)}
                          />
                        </td>
                      )}
                      <td>
                        <strong>{order.cn}</strong>
                      </td>
                      <td>{order.character}</td>
                      <td>
                        <div className="platform-cell">
                          {PLATFORM_ICON_MAP[order.contact] && (
                            <img
                              src={PLATFORM_ICON_MAP[order.contact]}
                              alt={order.contact}
                              className="platform-icon"
                            />
                          )}
                          <select
                            className="inline-select"
                            value={order.contact}
                            onChange={(e) =>
                              handleFieldChange(order.id, 'contact', e.target.value)
                            }
                          >
                            {CONTACT_PLATFORMS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td>
                        <div>{order.neededDate}</div>
                        {isActive && daysLeft < 0 && (
                          <div className="days-tag-expired">
                            逾期 {Math.abs(daysLeft)} 天
                          </div>
                        )}
                        {isActive && daysLeft >= 0 && daysLeft <= 7 && (
                          <div className="days-tag-urgent">
                            {daysLeft === 0 ? '今天到期' : `还有 ${daysLeft} 天`}
                          </div>
                        )}
                      </td>
                      <td>{order.orderDate}</td>
                      <td>
                        <select
                          className={`inline-select ${
                            order.depositPaid ? 'select-ok' : 'select-warn'
                          }`}
                          value={String(Boolean(order.depositPaid))}
                          onChange={(e) =>
                            handleFieldChange(
                              order.id,
                              'depositPaid',
                              e.target.value === 'true'
                            )
                          }
                        >
                          <option value="false">未付</option>
                          <option value="true">已付</option>
                        </select>
                      </td>
                      <td>
                        <strong>¥{Number(order.finalAmount || 0).toFixed(2)}</strong>
                      </td>
                      <td>
                        <select
                          className="inline-select"
                          value={String(Boolean(order.shippingIncluded))}
                          onChange={(e) =>
                            handleFieldChange(
                              order.id,
                              'shippingIncluded',
                              e.target.value === 'true'
                            )
                          }
                        >
                          <option value="false">不含邮</option>
                          <option value="true">含邮</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className={`inline-select ${
                            order.blankPurchased ? 'select-ok' : 'select-warn'
                          }`}
                          value={String(Boolean(order.blankPurchased))}
                          onChange={(e) =>
                            handleFieldChange(
                              order.id,
                              'blankPurchased',
                              e.target.value === 'true'
                            )
                          }
                        >
                          <option value="false">未购</option>
                          <option value="true">已购</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="inline-select"
                          value={order.cakeBox || '不需要'}
                          onChange={(e) =>
                            handleFieldChange(order.id, 'cakeBox', e.target.value)
                          }
                        >
                          {CAKE_BOX_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className="inline-select"
                          value={order.status}
                          onChange={(e) =>
                            handleFieldChange(order.id, 'status', e.target.value)
                          }
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div className="action-btns">
                          <button
                            type="button"
                            className="btn-sm-edit"
                            onClick={() => onEditClick(order)}
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            className="btn-sm-del"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `确定要删除「${order.cn} - ${order.character}」的订单吗？`
                                )
                              ) {
                                onDeleteOrder(order.id);
                              }
                            }}
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
