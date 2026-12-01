import React, { useMemo } from 'react';
import { computeOrderStats, ORDER_STATUSES } from '../utils/orderUtils';

/**
 * 收入统计与业务分析视图
 */
export default function AnalyticsView({ orders }) {
  const stats = useMemo(() => computeOrderStats(orders), [orders]);

  const maxPlatformRev = Math.max(
    1,
    ...Object.values(stats.platformMap).map((p) => p.revenue)
  );

  return (
    <div className="view-container">
      {/* 1. 核心经营指标 */}
      <div className="stats-grid">
        <div className="stat-card stat-success">
          <div className="stat-label">已入账总收入</div>
          <div className="stat-value">¥{stats.totalRevenue.toFixed(0)}</div>
          <div className="stat-sub">已完成/发货 {stats.completedCount} 单</div>
        </div>
        <div className="stat-card stat-primary">
          <div className="stat-label">平均客单价</div>
          <div className="stat-value">¥{stats.avgOrderValue.toFixed(0)}</div>
          <div className="stat-sub">基于已完成订单</div>
        </div>
        <div className="stat-card stat-warning">
          <div className="stat-label">待制作尾款池</div>
          <div className="stat-value">¥{stats.pendingRevenue.toFixed(0)}</div>
          <div className="stat-sub">活跃订单 {stats.activeCount} 单</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">完成率</div>
          <div className="stat-value">
            {stats.totalOrders > 0
              ? ((stats.completedCount / stats.totalOrders) * 100).toFixed(1)
              : '0.0'}
            %
          </div>
          <div className="stat-sub">总计 {stats.totalOrders} 单</div>
        </div>
      </div>

      {/* 2. 双栏分布分析 */}
      <div className="analytics-two-col">
        <div className="panel">
          <h3 className="panel-title">渠道收入与接单分布</h3>
          <div className="bar-list">
            {Object.entries(stats.platformMap).map(([platform, info]) => {
              const pct = Math.round((info.revenue / maxPlatformRev) * 100);
              return (
                <div key={platform} className="bar-item">
                  <div className="bar-meta">
                    <span>
                      <strong>{platform}</strong>（共 {info.count} 单 / 成单{' '}
                      {info.completedCount} 单）
                    </span>
                    <span>¥{info.revenue.toFixed(0)}</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <h3 className="panel-title">订单状态分布</h3>
          <div className="bar-list">
            {ORDER_STATUSES.map((st) => {
              const count = stats.statusMap[st] || 0;
              const pct =
                stats.totalOrders > 0
                  ? Math.round((count / stats.totalOrders) * 100)
                  : 0;
              return (
                <div key={st} className="bar-item">
                  <div className="bar-meta">
                    <span>
                      <strong>{st}</strong>
                    </span>
                    <span>
                      {count} 单 ({pct}%)
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill bar-fill-teal"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. 月度趋势表 */}
      <div className="panel">
        <h3 className="panel-title">月度收入趋势明细（按客户需求交期统计）</h3>
        {stats.monthlyRows.length === 0 ? (
          <div className="empty-box">暂无已完成订单数据</div>
        ) : (
          <div className="table-scroll">
            <table className="order-table">
              <thead>
                <tr>
                  <th>月份</th>
                  <th>成单量</th>
                  <th>月度收入</th>
                  <th>均单价</th>
                  <th>环比增长</th>
                </tr>
              </thead>
              <tbody>
                {stats.monthlyRows.map((row) => (
                  <tr key={row.monthKey}>
                    <td>
                      <strong>{row.label}</strong>
                    </td>
                    <td>{row.orders} 单</td>
                    <td>¥{row.revenue.toFixed(0)}</td>
                    <td>¥{row.avgValue.toFixed(0)}</td>
                    <td>
                      {row.growth === 0 ? (
                        '--'
                      ) : (
                        <span
                          style={{
                            color: row.growth > 0 ? '#16a34a' : '#dc2626',
                            fontWeight: 600,
                          }}
                        >
                          {row.growth > 0 ? '+' : ''}
                          {row.growth.toFixed(1)}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
